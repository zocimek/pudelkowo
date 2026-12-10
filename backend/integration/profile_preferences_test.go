//go:build integration

package integration_test

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/zocimek/pudelkowo/backend/internal/accesssession"
	familyapi "github.com/zocimek/pudelkowo/backend/internal/familyaccess/generated"
	sessionapi "github.com/zocimek/pudelkowo/backend/internal/individualaccess/generated"
	"github.com/zocimek/pudelkowo/backend/internal/migration"
	"github.com/zocimek/pudelkowo/backend/internal/profilepreferences"
	api "github.com/zocimek/pudelkowo/backend/internal/profilepreferences/generated"
)

const preferencePath = "/api/v1/access/profile/preferences"

type preferenceSessionFixture struct {
	*accessSessionFixture
}

type preferenceFamilyEnrollment struct{ familyapi.ServerInterface }
type preferenceFamilyAccess struct {
	preferenceFamilyEnrollment
	*accesssession.Handler
}

func TestProfilePreferencesPostgreSQL(t *testing.T) {
	f := preferenceSessionFixture{newAccessSessionFixture(t)}
	migratePreferenceFixture(t, f.accessSessionFixture, migration.Revision(profilePreferencesRevision))
	sessions, err := accesssession.New(f.pool, accesssession.Config{
		Origin: sessionQAOrigin, Clock: f.clock, DummyPasswordDigest: sessionFixtureDigest("preferences dummy"),
		TrustedIdle: 2 * time.Hour, TrustedLifetime: 24 * time.Hour, SyntheticFamilies: true,
	}, func(digest, password string) bool { return digest == sessionFixtureDigest(password) })
	requireOK(t, "configure the learner transaction", err)
	api.RegisterHandlers(f.router, profilepreferences.Handler(sessions.WithLearner))
	familyapi.RegisterHandlers(f.router, preferenceFamilyAccess{Handler: sessions})
	t.Run("individual activity and rollback", f.individualPreferences)
	t.Run("family isolation and context race", f.familyPreferences)
}

func (f preferenceSessionFixture) preferenceRequest(method, body, query string, login *accessSessionLogin, headers map[string]string) *httptest.ResponseRecorder {
	req := httptest.NewRequestWithContext(f.ctx, method, sessionQAOrigin+preferencePath+query, strings.NewReader(body))
	if method == http.MethodPost {
		req.Header.Set("Origin", sessionQAOrigin)
		req.Header.Set("Content-Type", "application/json")
	}
	if login != nil {
		req.AddCookie(login.cookie)
		req.Header.Set("X-Session-Instance", login.Session.SessionInstanceId.String())
		req.Header.Set("X-Context-Version", login.Session.ContextVersion)
		req.Header.Set("X-CSRF-Token", login.Session.CsrfToken)
	}
	for name, value := range headers {
		req.Header.Set(name, value)
	}
	reply := httptest.NewRecorder()
	f.router.ServeHTTP(reply, req)
	return reply
}

func expectLocale(t *testing.T, reply *httptest.ResponseRecorder, want string) {
	t.Helper()
	accessSessionStatus(t, reply, 200, "")
	var data map[string]string
	requireOK(t, "decode saved preference", json.Unmarshal(reply.Body.Bytes(), &data))
	if (want == "" && len(data) != 0) || (want != "" && (len(data) != 1 || data["locale"] != want)) ||
		reply.Header().Get("Set-Cookie") != "" {
		t.Fatalf("unexpected preference response %s or headers %v, want %q", reply.Body, reply.Header(), want)
	}
}

func (f preferenceSessionFixture) expectActivity(t *testing.T, login *accessSessionLogin, want time.Time) {
	t.Helper()
	if got := f.times(t, login).last; !got.Equal(want) {
		t.Fatalf("last activity %v, want %v", got, want)
	}
}

func (f preferenceSessionFixture) individualPreferences(t *testing.T) {
	const client = "192.0.2.34"
	const email = "individual@preferences.test"
	f.account(t, email)
	login := f.login(t, client, email, false, false, nil)
	original := f.times(t, login)
	expectLocale(t, f.preferenceRequest("GET", "", "", login, nil), "")
	f.advance(time.Minute)
	expectLocale(t, f.preferenceRequest("GET", "", "", login, nil), "")
	f.expectActivity(t, login, original.last)

	interactive := map[string]string{"Learner-Activity": "interactive"}
	expectLocale(t, f.preferenceRequest("GET", "", "", login, interactive), "")
	f.expectActivity(t, login, f.clock())

	f.advance(time.Minute)
	expectLocale(t, f.preferenceRequest("POST", `{"locale":"en"}`, "", login, interactive), "en")
	saved := f.clock()
	f.expectActivity(t, login, saved)
	f.advance(time.Minute)
	expectLocale(t, f.preferenceRequest("POST", `{"locale":"en"}`, "", login, nil), "en")
	f.expectActivity(t, login, saved)

	// A deferred trigger fails the commit after the locale and activity updates.
	_, err := f.admin.Exec(f.ctx, `
CREATE FUNCTION public.reject_preference_commit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'synthetic commit failure';
END
$$;
CREATE CONSTRAINT TRIGGER reject_preference_commit
AFTER INSERT OR UPDATE ON pudelkowo.profile_preferences
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.reject_preference_commit()`)
	requireOK(t, "install the disposable failure control", err)
	failed := f.preferenceRequest("POST", `{"locale":"pl"}`, "", login, interactive)
	accessSessionStatus(t, failed, 503, "unavailable")
	expectLocale(t, f.preferenceRequest("GET", "", "", login, nil), "en")
	f.expectActivity(t, login, saved)

	_, err = f.admin.Exec(f.ctx, "DROP TRIGGER reject_preference_commit ON pudelkowo.profile_preferences")
	requireOK(t, "release the failure control", err)
	expectLocale(t, f.preferenceRequest("POST", `{"locale":"pl"}`, "", login, nil), "pl")
	f.expectActivity(t, login, saved)
	after := f.times(t, login)
	if !after.expires.Equal(original.expires) || after.signal != nil || after.proofExpires != nil {
		t.Fatal("preference activity updated the absolute deadline, signal, or proof")
	}

	f.advance(saved.Add(30 * time.Minute).Sub(f.clock()))
	accessSessionStatus(t, f.preferenceRequest("GET", "", "", login, interactive), 401, "session_required")
	f.expectActivity(t, login, saved)
}

func (f preferenceSessionFixture) familyAccount(t *testing.T, email string) (uuid.UUID, uuid.UUID, uuid.UUID) {
	t.Helper()
	account, first, second := uuid.New(), uuid.New(), uuid.New()
	_, err := f.pool.Exec(f.ctx, "INSERT INTO pudelkowo.accounts (id, normalized_email) VALUES ($1, $2)", account, email)
	requireOK(t, "seed pending fixture account", err)
	_, err = f.admin.Exec(f.ctx, "INSERT INTO pudelkowo.synthetic_family_authorizations (account_id) VALUES ($1)", account)
	requireOK(t, "grant synthetic family authority as operator", err)
	_, err = f.pool.Exec(f.ctx, "UPDATE pudelkowo.accounts SET kind = 'family', verified_at = $2 WHERE id = $1", account, f.clock())
	requireOK(t, "activate explicitly authorized fixture account", err)
	_, err = f.pool.Exec(f.ctx, `
INSERT INTO pudelkowo.profiles (account_id, id, account_kind, alias, creation_key)
VALUES ($1, $2, 'family', 'Fixture one', $4), ($1, $3, 'family', 'Fixture two', $5)`,
		account, first, second, uuid.New(), uuid.New())
	requireOK(t, "seed synthetic siblings", err)
	return account, first, second
}

func (f preferenceSessionFixture) familySession(t *testing.T, account uuid.UUID, profile *uuid.UUID) *accessSessionLogin {
	t.Helper()
	id := uuid.New()
	var value [32]byte
	rand.Read(value[:])
	cookie := base64.RawURLEncoding.EncodeToString(value[:])
	digest := sha256.Sum256([]byte(cookie))
	_, err := f.pool.Exec(f.ctx, `
INSERT INTO pudelkowo.sessions (id, account_id, profile_id, account_kind, cookie_digest, issued_at, expires_at, last_activity_at)
VALUES ($1, $2, $3, 'family', $4, $5, $6, $5)`, id, account, profile, digest[:], f.clock(), f.clock().Add(8*time.Hour))
	requireOK(t, "seed synthetic family session", err)
	return f.discoverFamilyPreferenceContext(t, &http.Cookie{Name: "__Host-session", Value: cookie})
}

func (f preferenceSessionFixture) discoverFamilyPreferenceContext(t *testing.T, cookie *http.Cookie) *accessSessionLogin {
	t.Helper()
	req := httptest.NewRequestWithContext(f.ctx, "GET", sessionQAOrigin+"/api/v1/family-access/session", nil)
	req.AddCookie(cookie)
	reply := httptest.NewRecorder()
	f.router.ServeHTTP(reply, req)
	accessSessionStatus(t, reply, 200, "")
	var session familyapi.FamilySession
	requireOK(t, "decode authoritative family context", json.Unmarshal(reply.Body.Bytes(), &session))
	login := &accessSessionLogin{cookie: cookie}
	login.Session = sessionapi.OwnSession{
		SessionInstanceId: session.SessionInstanceId, AccountId: session.AccountId,
		ContextVersion: session.ContextVersion, CsrfToken: session.CsrfToken,
	}
	return login
}

func (f preferenceSessionFixture) familyPreferences(t *testing.T) {
	account, activeID, siblingID := f.familyAccount(t, "manager@preferences.test")
	foreignAccount, foreignID, _ := f.familyAccount(t, "another@preferences.test")
	active := f.familySession(t, account, &activeID)
	foreign := f.familySession(t, foreignAccount, &foreignID)
	unselected := f.familySession(t, account, nil)
	lastActive := f.clock()
	f.advance(time.Minute)

	expectLocale(t, f.preferenceRequest("POST", `{"locale":"pl"}`, "", active, nil), "pl")
	expectLocale(t, f.preferenceRequest("POST", `{"locale":"en"}`, "", foreign, nil), "en")
	expectLocale(t, f.preferenceRequest("GET", "", "?profileId="+foreignID.String()+"&accountId="+foreignAccount.String(), active, nil), "pl")
	expectLocale(t, f.preferenceRequest("GET", "", "?profileId="+siblingID.String(), active, nil), "pl")

	interactive := map[string]string{"Learner-Activity": "interactive"}
	accessSessionStatus(t, f.preferenceRequest("GET", "", "", unselected, interactive), 401, "session_required")
	f.expectActivity(t, unselected, lastActive)
	accessSessionStatus(t, f.preferenceRequest("GET", "", "", nil, map[string]string{
		"X-Session-Instance": active.Session.SessionInstanceId.String(), "X-Context-Version": active.Session.ContextVersion,
		"X-CSRF-Token": active.Session.CsrfToken, "Learner-Activity": "interactive",
	}), 401, "session_required")
	accessSessionStatus(t, f.preferenceRequest("POST", `{"locale":"en"}`, "", active, map[string]string{
		"X-Session-Instance": foreign.Session.SessionInstanceId.String(), "Learner-Activity": "interactive",
	}), 409, "context_changed")
	accessSessionStatus(t, f.preferenceRequest("POST", `{"locale":"en","profileId":"`+siblingID.String()+`"}`, "", active, interactive), 400, "invalid_request")
	accessSessionStatus(t, f.preferenceRequest("POST", `{"locale":"en"}`, "", active, map[string]string{
		"X-CSRF-Token": "incorrect", "Learner-Activity": "interactive",
	}), 403, "csrf_rejected")
	accessSessionStatus(t, f.preferenceRequest("POST", `{"locale":"en"}`, "", active, map[string]string{
		"Origin": "https://foreign.example.test", "Learner-Activity": "interactive",
	}), 403, "csrf_rejected")

	f.assertSwitchWins(t, active, siblingID)
	f.expectActivity(t, active, lastActive)
	accessSessionStatus(t, f.preferenceRequest("GET", "", "", active, interactive), 409, "context_changed")
	active = f.discoverFamilyPreferenceContext(t, active.cookie)
	expectLocale(t, f.preferenceRequest("GET", "", "", active, nil), "")
	expectLocale(t, f.preferenceRequest("POST", `{"locale":"en"}`, "", active, interactive), "en")
	f.expectActivity(t, active, f.clock())
	previousLearner := f.familySession(t, account, &activeID)
	expectLocale(t, f.preferenceRequest("GET", "", "", previousLearner, nil), "pl")
	expectLocale(t, f.preferenceRequest("GET", "", "", foreign, nil), "en")

	// Remove only the grant to prove that a live cookie and owned profile are insufficient.
	_, err := f.admin.Exec(f.ctx,
		"UPDATE pudelkowo.synthetic_family_authorizations SET revoked_at = $2 WHERE account_id = $1", account, f.clock())
	requireOK(t, "revoke fixture grant without altering the session row", err)
	f.advance(time.Minute)
	accessSessionStatus(t, f.preferenceRequest("POST", `{"locale":"pl"}`, "", active, interactive), 401, "session_required")
	f.expectActivity(t, active, f.clock().Add(-time.Minute))
	var stored string
	requireOK(t, "inspect preference after revoked grant", f.pool.QueryRow(f.ctx,
		"SELECT locale FROM pudelkowo.profile_preferences WHERE account_id = $1 AND profile_id = $2", account, siblingID).Scan(&stored))
	if stored != "en" {
		t.Fatalf("revoked session changed the stored locale to %q", stored)
	}
}

func (f preferenceSessionFixture) assertSwitchWins(t *testing.T, old *accessSessionLogin, next uuid.UUID) {
	t.Helper()
	// Hold the same account-before-session lock order as the profile transition.
	switcher, err := pgx.Connect(f.ctx, f.admin.Config().ConnString())
	requireOK(t, "connect the competing transaction", err)
	defer func() { _ = switcher.Close(context.Background()) }()
	tx, err := switcher.Begin(f.ctx)
	requireOK(t, "begin context switch", err)
	defer func() { _ = tx.Rollback(context.Background()) }()
	_, err = tx.Exec(f.ctx, "SELECT id FROM pudelkowo.accounts WHERE id = $1 FOR UPDATE", old.Session.AccountId)
	requireOK(t, "lock the owning account", err)
	_, err = tx.Exec(f.ctx,
		"UPDATE pudelkowo.sessions SET profile_id = $2, context_version = context_version + 1 WHERE id = $1",
		old.Session.SessionInstanceId, next)
	requireOK(t, "stage the new context", err)

	attempt := make(chan *httptest.ResponseRecorder, 1)
	go func() {
		attempt <- f.preferenceRequest("POST", `{"locale":"en"}`, "", old, map[string]string{"Learner-Activity": "interactive"})
	}()
	waitCtx, cancel := context.WithTimeout(f.ctx, 3*time.Second)
	defer cancel()
	for {
		var blocked bool
		err := f.admin.QueryRow(waitCtx, `
SELECT EXISTS (
    SELECT 1 FROM pg_stat_activity
    WHERE application_name = 'session-fixture-runtime' AND wait_event_type = 'Lock'
      AND $1 = ANY(pg_blocking_pids(pid))
)`, switcher.PgConn().PID()).Scan(&blocked)
		requireOK(t, "observe the preference request waiting for the context lock", err)
		if blocked {
			break
		}
		select {
		case reply := <-attempt:
			t.Fatalf("the old-context request escaped the lock: %d %s", reply.Code, reply.Body)
		case <-waitCtx.Done():
			t.Fatal("the old-context request never acquired a lock wait")
		case <-time.After(10 * time.Millisecond):
		}
	}
	requireOK(t, "commit the competing profile context", tx.Commit(f.ctx))
	select {
	case reply := <-attempt:
		accessSessionStatus(t, reply, 409, "context_changed")
	case <-waitCtx.Done():
		t.Fatal("timed out waiting for stale-write denial")
	}
}
