//go:build integration

package integration_test

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"io/fs"
	"net/http"
	"net/http/httptest"
	"os"
	"reflect"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/labstack/echo/v5"
	"github.com/testcontainers/testcontainers-go"
	"github.com/testcontainers/testcontainers-go/modules/postgres"

	"github.com/zocimek/pudelkowo/backend/db"
	"github.com/zocimek/pudelkowo/backend/internal/accesssession"
	api "github.com/zocimek/pudelkowo/backend/internal/individualaccess/generated"
	"github.com/zocimek/pudelkowo/backend/internal/migration"
)

const (
	sessionQAOrigin   = "https://qa.example.test"
	sessionQAPassword = "A synthetic password 💡"
	sessionQAStart    = "2026-12-09T12:00:00Z"
)

type accessSessionUnusedIdentity struct{ api.ServerInterface }
type accessSessionServer struct {
	accessSessionUnusedIdentity
	*accesssession.Handler
}

type accessSessionFixture struct {
	ctx    context.Context
	admin  *pgx.Conn
	pool   *pgxpool.Pool
	now    atomic.Int64
	checks atomic.Int64
	router *echo.Echo
}

type accessSessionLogin struct {
	api.LoginResult
	cookie *http.Cookie
}

func sessionFixtureDigest(password string) string {
	sum := sha256.Sum256([]byte(password))
	return hex.EncodeToString(sum[:])
}

func newAccessSessionFixture(t *testing.T) *accessSessionFixture {
	t.Helper()
	ctx, cancel := context.WithTimeout(t.Context(), 2*time.Minute)
	t.Cleanup(cancel)
	container, err := postgres.Run(ctx, postgresImage, postgres.WithDatabase(fixtureDB),
		postgres.WithUsername(fixtureUser), postgres.WithPassword(fixturePassword), postgres.BasicWaitStrategies())
	testcontainers.CleanupContainer(t, container)
	requireOK(t, "start disposable PostgreSQL", err)
	dsn, err := container.ConnectionString(ctx, "sslmode=disable")
	requireOK(t, "resolve isolated database", err)
	admin, err := pgx.Connect(ctx, dsn)
	requireOK(t, "open bootstrap connection", err)
	t.Cleanup(func() { requireOK(t, "close bootstrap connection", admin.Close(context.Background())) })
	bootstrap, err := os.ReadFile("../db/bootstrap/schema.sql")
	requireOK(t, "read production bootstrap", err)
	_, err = admin.Exec(ctx, string(bootstrap))
	requireOK(t, "bootstrap role and schema", err)
	provisionRehearsalLogins(t, ctx, admin)
	operator, err := pgx.ParseConfig(migrationURL(t, dsn, rehearsalMigrator, rehearsalPassword, "session-fixture-migrator"))
	requireOK(t, "resolve migration connection", err)
	migrations, err := fs.Sub(db.Files, "migrations")
	requireOK(t, "load production migrations", err)
	requireOK(t, "apply production migrations", migration.Up(ctx, *operator, migrations, migration.Revision(individualAccess)))
	pool, err := pgxpool.New(ctx, migrationURL(t, dsn, runtimeUser, runtimePassword, "session-fixture-runtime"))
	requireOK(t, "open runtime pool", err)
	t.Cleanup(pool.Close)
	f := &accessSessionFixture{ctx: ctx, admin: admin, pool: pool, router: echo.New()}
	start, err := time.Parse(time.RFC3339, sessionQAStart)
	requireOK(t, "parse fixture clock", err)
	f.now.Store(start.UnixMicro())
	limit := func(attempts int) accesssession.Backoff {
		return accesssession.Backoff{Attempts: attempts, Window: 5 * time.Minute, Cooldown: time.Minute}
	}
	handler, err := accesssession.New(pool, accesssession.Config{
		Origin: sessionQAOrigin, Clock: f.clock, DummyPasswordDigest: sessionFixtureDigest("fixture-only dummy"),
		TrustedIdle: 2 * time.Hour, TrustedLifetime: 24 * time.Hour,
		LoginAccountBackoff: limit(3), LoginClientBackoff: limit(7),
		ConfirmationAccountBackoff: limit(3), ConfirmationSessionBackoff: limit(2),
	}, func(digest, password string) bool {
		f.checks.Add(1)
		return subtle.ConstantTimeCompare([]byte(digest), []byte(sessionFixtureDigest(password))) == 1
	})
	requireOK(t, "create session handler", err)
	f.router.Use(accesssession.PrivateResponses)
	api.RegisterHandlers(f.router, accessSessionServer{Handler: handler})
	return f
}

func (f *accessSessionFixture) clock() time.Time {
	return time.UnixMicro(f.now.Load()).UTC()
}

func (f *accessSessionFixture) advance(duration time.Duration) {
	f.now.Add(duration.Microseconds())
}

func (f *accessSessionFixture) account(t *testing.T, email string) (uuid.UUID, uuid.UUID) {
	t.Helper()
	account, profile := uuid.New(), uuid.New()
	tx, err := f.pool.Begin(f.ctx)
	requireOK(t, "begin synthetic identity fixture", err)
	defer func() { _ = tx.Rollback(f.ctx) }()
	_, err = tx.Exec(f.ctx, "INSERT INTO pudelkowo.accounts (id, normalized_email, verified_at) VALUES ($1, $2, $3)", account, email, f.clock())
	requireOK(t, "seed verified synthetic account", err)
	_, err = tx.Exec(f.ctx, "INSERT INTO pudelkowo.profiles (id, account_id) VALUES ($1, $2)", profile, account)
	requireOK(t, "seed sole synthetic profile", err)
	_, err = tx.Exec(f.ctx, "INSERT INTO pudelkowo.password_credentials VALUES ($1, $2)", account, sessionFixtureDigest(sessionQAPassword))
	requireOK(t, "seed synthetic digest", err)
	requireOK(t, "commit synthetic identity", tx.Commit(f.ctx))
	return account, profile
}

func (f *accessSessionFixture) request(path, body, client string, login *accessSessionLogin, headers map[string]string) *httptest.ResponseRecorder {
	method := http.MethodPost
	if path == "/session" {
		method = http.MethodGet
	}
	req := httptest.NewRequestWithContext(f.ctx, method, sessionQAOrigin+"/api/v1/access"+path, strings.NewReader(body))
	req.RemoteAddr = client + ":1234"
	req.Header.Set("Origin", sessionQAOrigin)
	req.Header.Set("X-Access-Request", "same-origin")
	if body != "" {
		req.Header.Set("Content-Type", "application/json")
	}
	if login != nil {
		req.AddCookie(login.cookie)
		req.Header.Set("X-Session-Instance", login.Session.SessionInstanceId.String())
		req.Header.Set("X-Context-Version", login.Session.ContextVersion)
		req.Header.Set("X-CSRF-Token", login.Session.CsrfToken)
		if login.ManagementProof != nil {
			req.Header.Set("X-Management-Proof", login.ManagementProof.Proof)
		}
	}
	for name, value := range headers {
		req.Header.Set(name, value)
	}
	reply := httptest.NewRecorder()
	f.router.ServeHTTP(reply, req)
	return reply
}

func accessSessionStatus(t *testing.T, reply *httptest.ResponseRecorder, want int, code string) {
	t.Helper()
	if reply.Code != want || reply.Header().Get("Cache-Control") != "private, no-store" {
		t.Fatalf("unexpected response %d %v %s, expected %d and private, no-store", reply.Code, reply.Header(), reply.Body, want)
	}
	if code != "" {
		var problem api.Problem
		requireOK(t, "decode problem", json.Unmarshal(reply.Body.Bytes(), &problem))
		if string(problem.Code) != code || !strings.HasPrefix(reply.Header().Get("Content-Type"), "application/problem+json") {
			t.Fatalf("unexpected problem %s, expected %s", reply.Body, code)
		}
	}
}

func accessSessionBody(t *testing.T, value any) string {
	t.Helper()
	data, err := json.Marshal(value)
	requireOK(t, "encode synthetic fixture request", err)
	return string(data)
}

func (f *accessSessionFixture) login(t *testing.T, client, email string, trusted, management bool, previous *accessSessionLogin) *accessSessionLogin {
	t.Helper()
	body := accessSessionBody(t, map[string]any{"email": email, "password": sessionQAPassword, "trustDevice": trusted, "requestManagementProof": management})
	reply := f.request("/login", body, client, previous, nil)
	accessSessionStatus(t, reply, 200, "")
	var login accessSessionLogin
	requireOK(t, "decode login result", json.Unmarshal(reply.Body.Bytes(), &login.LoginResult))
	cookies := reply.Result().Cookies()
	if len(cookies) != 1 || cookies[0].Name != "__Host-session" || !cookies[0].Secure || !cookies[0].HttpOnly ||
		cookies[0].SameSite != http.SameSiteLaxMode || cookies[0].Path != "/" || cookies[0].Domain != "" {
		t.Fatalf("wrong session cookie: %v", reply.Header())
	}
	login.cookie = cookies[0]
	if login.Session.TrustedDevice != trusted || (login.ManagementProof != nil) != management {
		t.Fatalf("wrong trust/proof option in login response: %s", reply.Body)
	}
	return &login
}

type accessSessionTimes struct {
	issued, expires, last         time.Time
	signal, revoked, proofExpires *time.Time
}

func (f *accessSessionFixture) times(t *testing.T, login *accessSessionLogin) accessSessionTimes {
	t.Helper()
	var got accessSessionTimes
	requireOK(t, "read session timestamps", f.pool.QueryRow(f.ctx, `
SELECT issued_at, expires_at, last_activity_at, last_signal_at, revoked_at, management_expires_at
FROM pudelkowo.sessions WHERE id = $1`, login.Session.SessionInstanceId).
		Scan(&got.issued, &got.expires, &got.last, &got.signal, &got.revoked, &got.proofExpires))
	return got
}

func TestAccessSessionPostgreSQL(t *testing.T) {
	f := newAccessSessionFixture(t)
	t.Run("discovery and activity deadlines", f.activity)
	t.Run("advertised session deadline", f.deadline)
	t.Run("account security and logout", f.security)
	t.Run("concurrent revocations keep one session", f.concurrentRevoke)
	t.Run("bounded password attempts", f.backoff)
	t.Run("rotation rolls back on issuance failure", f.rollback)
	t.Run("login rechecks credentials after reset", f.resetRace)
}

func (f *accessSessionFixture) activity(t *testing.T) {
	const client = "192.0.2.1"
	account, profile := f.account(t, "study@example.test")
	passive := f.login(t, client, " STUDY@EXAMPLE.TEST ", false, false, nil)
	active := f.login(t, client, "study@example.test", false, true, nil)
	absolute := f.login(t, client, "study@example.test", false, false, nil)
	trusted := f.login(t, client, "study@example.test", true, false, nil)
	trustedAbsolute := f.login(t, client, "study@example.test", true, false, nil)
	if passive.Session.AccountId != account || (passive.Session.ProfileId == nil || *passive.Session.ProfileId != profile) || passive.cookie.MaxAge != 0 ||
		!passive.cookie.Expires.IsZero() || trusted.cookie.MaxAge != 86400 || !trusted.cookie.Expires.Equal(f.clock().Add(24*time.Hour)) {
		t.Fatal("login did not return the sole profile and correct persistence")
	}

	f.advance(29*time.Minute + 59*time.Second)
	interactive := map[string]string{"Learner-Activity": "interactive"}
	for _, headers := range []map[string]string{nil, interactive, {"Learner-Activity": "automatic"}} {
		reply := f.request("/session", "", client, passive, headers)
		accessSessionStatus(t, reply, 200, "")
		var own api.OwnSession
		requireOK(t, "decode passive discovery", json.Unmarshal(reply.Body.Bytes(), &own))
		if !reflect.DeepEqual(own, passive.Session) || strings.Contains(reply.Body.String(), "managementProof") {
			t.Fatal("passive session discovery returned unexpected private data")
		}
		if got := f.times(t, passive); !got.last.Equal(got.issued) {
			t.Fatal("session discovery advanced idle activity")
		}
	}
	password := accessSessionBody(t, map[string]string{"currentPassword": sessionQAPassword})
	accessSessionStatus(t, f.request("/session/management-proof", password, client, absolute, interactive), 200, "")
	if !f.times(t, absolute).last.Equal(f.clock()) {
		t.Fatal("interactive password confirmation did not advance idle activity")
	}
	accessSessionStatus(t, f.request("/session/activity", "", client, active, map[string]string{"X-CSRF-Token": "incorrect"}), 403, "csrf_rejected")
	accessSessionStatus(t, f.request("/session/activity", "", client, active, map[string]string{"X-Context-Version": "2"}), 409, "context_changed")
	accessSessionStatus(t, f.request("/session/activity", "", client, active, map[string]string{"X-Session-Instance": passive.Session.SessionInstanceId.String()}), 409, "context_changed")
	if f.times(t, active).signal != nil {
		t.Fatal("a denied signal updated state")
	}
	_, err := f.admin.Exec(f.ctx, `
CREATE TABLE public.session_signal_writes (id uuid);
CREATE FUNCTION public.count_session_signal_write() RETURNS trigger LANGUAGE plpgsql
SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
    INSERT INTO public.session_signal_writes VALUES (NEW.id);
    RETURN NEW;
END
$$;
CREATE TRIGGER count_session_signal_write AFTER UPDATE OF last_signal_at ON pudelkowo.sessions
    FOR EACH ROW EXECUTE FUNCTION public.count_session_signal_write();`)
	requireOK(t, "observe actual writes from competing signals", err)
	signaled := f.clock()
	answers := make(chan *httptest.ResponseRecorder, 2)
	for range 2 {
		go func() { answers <- f.request("/session/activity", "", client, active, nil) }()
	}
	for range 2 {
		accessSessionStatus(t, <-answers, 204, "")
	}
	var writes int
	requireOK(t, "count session signal writes", f.admin.QueryRow(f.ctx,
		"SELECT count(*) FROM public.session_signal_writes WHERE id = $1", active.Session.SessionInstanceId).Scan(&writes))
	if writes != 1 {
		t.Fatalf("concurrent activity made %d writes, expected exactly one", writes)
	}
	_, err = f.admin.Exec(f.ctx, "DROP TRIGGER count_session_signal_write ON pudelkowo.sessions")
	requireOK(t, "remove signal test observer", err)
	got := f.times(t, active)
	if got.signal == nil || !got.signal.Equal(signaled) || !got.last.Equal(signaled) || got.proofExpires == nil ||
		!got.proofExpires.Equal(got.issued.Add(5*time.Minute)) || !got.expires.Equal(got.issued.Add(8*time.Hour)) {
		t.Fatalf("unexpected activity and deadline state: %+v", got)
	}
	f.advance(time.Second)
	accessSessionStatus(t, f.request("/session", "", client, passive, interactive), 401, "session_required")
	accessSessionStatus(t, f.request("/session", "", client, absolute, nil), 200, "")
	accessSessionStatus(t, f.request("/session/activity", "", client, passive, nil), 401, "session_required")
	f.advance(4*time.Minute + 58*time.Second)
	accessSessionStatus(t, f.request("/session/activity", "", client, active, nil), 204, "")
	if !f.times(t, active).last.Equal(signaled) {
		t.Fatal("signal before five minutes extended idle")
	}
	f.advance(time.Second)
	accessSessionStatus(t, f.request("/session/activity", "", client, active, nil), 204, "")
	signaled = f.clock()
	if !f.times(t, active).last.Equal(signaled) {
		t.Fatal("signal at five minutes did not advance idle")
	}
	f.advance(-time.Second)
	accessSessionStatus(t, f.request("/session/management-proof", password, client, active, interactive), 200, "")
	if !f.times(t, active).last.Equal(signaled) {
		t.Fatal("activity moved backwards with the service clock")
	}

	origin := f.times(t, absolute).issued
	f.now.Store(origin.Add(2*time.Hour - time.Second).UnixMicro())
	accessSessionStatus(t, f.request("/session", "", client, trusted, nil), 200, "")
	accessSessionStatus(t, f.request("/session/activity", "", client, trustedAbsolute, nil), 204, "")
	f.advance(time.Second)
	accessSessionStatus(t, f.request("/session", "", client, trusted, nil), 401, "session_required")
	_, err = f.pool.Exec(f.ctx, "UPDATE pudelkowo.sessions SET last_activity_at = expires_at - interval '1 minute' WHERE id = ANY($1)",
		[]uuid.UUID{absolute.Session.SessionInstanceId, trustedAbsolute.Session.SessionInstanceId})
	requireOK(t, "place legitimately issued active sessions near their absolute bounds", err)
	for _, test := range []struct {
		login    *accessSessionLogin
		lifetime time.Duration
	}{{absolute, 8 * time.Hour}, {trustedAbsolute, 24 * time.Hour}} {
		f.now.Store(origin.Add(test.lifetime - time.Second).UnixMicro())
		accessSessionStatus(t, f.request("/session/activity", "", client, test.login, nil), 204, "")
		f.advance(time.Second)
		accessSessionStatus(t, f.request("/session/activity", "", client, test.login, nil), 401, "session_required")
	}
}

func (f *accessSessionFixture) deadline(t *testing.T) {
	const client = "192.0.2.7"
	f.account(t, "deadline@example.test")
	header := func(reply *httptest.ResponseRecorder) time.Time {
		t.Helper()
		got, err := time.Parse(time.RFC3339, reply.Header().Get("Session-Expires-At"))
		requireOK(t, "parse Session-Expires-At", err)
		return got
	}
	start := f.clock()
	untrusted := f.login(t, client, "deadline@example.test", false, false, nil)
	trusted := f.login(t, client, "deadline@example.test", true, false, nil)
	loginReply := f.request("/login", accessSessionBody(t, map[string]any{"email": "deadline@example.test", "password": sessionQAPassword, "trustDevice": false, "requestManagementProof": false}), client, nil, nil)
	if got := header(loginReply); !got.Equal(start.Add(30 * time.Minute)) {
		t.Fatalf("login deadline %v, expected idle deadline %v", got, start.Add(30*time.Minute))
	}
	first := f.request("/session", "", client, untrusted, nil)
	accessSessionStatus(t, first, 200, "")
	if got := header(first); !got.Equal(start.Add(30 * time.Minute)) {
		t.Fatalf("untrusted discovery deadline %v", got)
	}
	trustedReply := f.request("/session", "", client, trusted, nil)
	if got := header(trustedReply); !got.Equal(start.Add(2 * time.Hour)) {
		t.Fatalf("trusted discovery deadline %v, expected the trusted idle deadline", got)
	}

	f.advance(10 * time.Minute)
	if got := header(f.request("/session", "", client, untrusted, nil)); !got.Equal(start.Add(30 * time.Minute)) {
		t.Fatalf("discovery moved the deadline to %v", got)
	}
	accessSessionStatus(t, f.request("/session/activity", "", client, untrusted, nil), 204, "")
	if got := header(f.request("/session", "", client, untrusted, nil)); !got.Equal(start.Add(40 * time.Minute)) {
		t.Fatalf("an accepted signal left the deadline at %v", got)
	}
	f.advance(10 * time.Minute)
	password := accessSessionBody(t, map[string]string{"currentPassword": sessionQAPassword})
	accessSessionStatus(t, f.request("/session/management-proof", password, client, untrusted, map[string]string{"Learner-Activity": "interactive"}), 200, "")
	if got := header(f.request("/session", "", client, untrusted, nil)); !got.Equal(start.Add(50 * time.Minute)) {
		t.Fatalf("an interactive operation left the deadline at %v", got)
	}

	f.now.Store(f.times(t, untrusted).issued.Add(8*time.Hour - 5*time.Minute).UnixMicro())
	_, err := f.pool.Exec(f.ctx, "UPDATE pudelkowo.sessions SET last_activity_at = $2 WHERE id = $1", untrusted.Session.SessionInstanceId, f.clock())
	requireOK(t, "place the session near its absolute bound", err)
	capped := f.request("/session", "", client, untrusted, nil)
	if got, limit := header(capped), f.times(t, untrusted).expires; !got.Equal(limit) {
		t.Fatalf("deadline %v passed the absolute expiry %v", got, limit)
	}
	f.advance(5 * time.Minute)
	expired := f.request("/session", "", client, untrusted, nil)
	accessSessionStatus(t, expired, 401, "session_required")
	if expired.Header().Get("Session-Expires-At") != "" {
		t.Fatal("a rejected discovery advertised a deadline")
	}
}

func (f *accessSessionFixture) security(t *testing.T) {
	const client = "192.0.2.2"
	f.account(t, "security@example.test")
	f.account(t, "different@example.test")
	first := f.login(t, client, "security@example.test", true, true, nil)
	other := f.login(t, client, "security@example.test", true, true, nil)
	foreign := f.login(t, client, "different@example.test", false, false, nil)
	body := accessSessionBody(t, map[string]string{"currentPassword": sessionQAPassword})

	f.advance(4*time.Minute + 59*time.Second)
	reply := f.request("/session/management-proof", body, client, first, nil)
	accessSessionStatus(t, reply, 200, "")
	var proof api.ManagementProof
	requireOK(t, "decode confirmed proof", json.Unmarshal(reply.Body.Bytes(), &proof))
	if proof.Proof == first.ManagementProof.Proof || proof.Scope != "account-security" || !proof.ExpiresAt.Equal(f.clock().Add(5*time.Minute)) {
		t.Fatal("incorrect proof replacement or scope")
	}
	if !f.times(t, first).last.Equal(f.times(t, first).issued) {
		t.Fatal("passive confirmation extended activity")
	}
	accessSessionStatus(t, f.request("/session/revoke-others", body, client, first, nil), 403, "proof_required")
	accessSessionStatus(t, f.request("/session/revoke-others", body, client, first, map[string]string{"X-Management-Proof": other.ManagementProof.Proof}), 403, "proof_required")
	first.ManagementProof = &proof
	incorrect := `{"currentPassword":"incorrect"}`
	accessSessionStatus(t, f.request("/session/revoke-others", incorrect, client, first, map[string]string{"Learner-Activity": "interactive"}), 401, "invalid_credentials")
	if !f.times(t, first).last.Equal(f.times(t, first).issued) || f.times(t, other).revoked != nil {
		t.Fatal("wrong password advanced activity or revoked another session")
	}
	f.advance(time.Second)
	accessSessionStatus(t, f.request("/session/revoke-others", body, client, other, nil), 403, "proof_required")
	accessSessionStatus(t, f.request("/session/revoke-others", body, client, first, map[string]string{"Learner-Activity": "interactive"}), 204, "")
	accessSessionStatus(t, f.request("/session", "", client, first, nil), 200, "")
	accessSessionStatus(t, f.request("/session", "", client, foreign, nil), 200, "")
	accessSessionStatus(t, f.request("/session", "", client, other, nil), 401, "session_required")
	accessSessionStatus(t, f.request("/session/activity", "", client, other, nil), 401, "session_required")
	if got := f.times(t, other); got.revoked == nil || got.proofExpires != nil {
		t.Fatal("other session was not atomically revoked and stripped of proof")
	}
	if got := f.times(t, first); !got.last.Equal(f.clock()) || !got.proofExpires.Equal(proof.ExpiresAt) {
		t.Fatal("revoke did not preserve current scope or advance interactive activity")
	}
	delayed := f.request("/session/logout", "", client, first, map[string]string{"X-CSRF-Token": ""})
	newer := f.login(t, client, "security@example.test", false, false, first)
	for _, test := range []struct {
		reply *httptest.ResponseRecorder
		want  int
		code  string
	}{
		{delayed, 204, ""},
		{f.request("/session/logout", "", client, newer, map[string]string{"X-Session-Instance": first.Session.SessionInstanceId.String()}), 409, "context_changed"},
		{f.request("/session/logout", "", client, first, nil), 204, ""},
		{f.request("/session/logout", "", client, nil, map[string]string{"X-Session-Instance": first.Session.SessionInstanceId.String()}), 204, ""},
		{f.request("/session/logout", "", client, newer, map[string]string{"Origin": "https://other.example.test"}), 403, "csrf_rejected"},
	} {
		accessSessionStatus(t, test.reply, test.want, test.code)
		if test.reply.Header().Get("Set-Cookie") != "" {
			t.Fatal("logout attempted to overwrite a replacement cookie")
		}
	}
	accessSessionStatus(t, f.request("/session", "", client, newer, nil), 200, "")
	accessSessionStatus(t, f.request("/session", "", client, first, nil), 401, "session_required")
}

func (f *accessSessionFixture) backoff(t *testing.T) {
	const client = "192.0.2.3"
	f.account(t, "backoff@example.test")
	f.account(t, "confirmation@example.test")

	startChecks := f.checks.Load()
	for i := range 3 {
		for _, email := range []string{"BACKOFF@EXAMPLE.TEST", " MISSING@EXAMPLE.TEST "} {
			body := accessSessionBody(t, map[string]string{"email": email, "password": "incorrect"})
			accessSessionStatus(t, f.request("/login", body, client, nil, nil), 401, "invalid_credentials")
		}
		if f.checks.Load()-startChecks != int64(2*(i+1)) {
			t.Fatal("known and unknown addresses did not both receive credential checks")
		}
	}
	retry := func(reply *httptest.ResponseRecorder, seconds string) {
		t.Helper()
		accessSessionStatus(t, reply, 429, "throttled")
		if reply.Header().Get("Retry-After") != seconds {
			t.Fatalf("unexpected cooldown: %s", reply.Header().Get("Retry-After"))
		}
	}
	requestLogin := func(client, email string) *httptest.ResponseRecorder {
		return f.request("/login", accessSessionBody(t, map[string]string{"email": email, "password": sessionQAPassword}), client, nil, nil)
	}
	for _, email := range []string{"backoff@example.test", "missing@example.test"} {
		retry(requestLogin("192.0.2.4", email), "60")
	}
	accessSessionStatus(t, requestLogin(client, "unknown-new@example.test"), 401, "invalid_credentials")
	retry(requestLogin(client, "client-limited@example.test"), "60")
	if f.checks.Load()-startChecks != 7 {
		t.Fatal("throttled requests invoked credential checking")
	}
	f.advance(59 * time.Second)
	retry(requestLogin("192.0.2.4", "backoff@example.test"), "1")
	retry(requestLogin(client, "client-limited@example.test"), "1")
	f.advance(time.Second)
	f.login(t, client, "backoff@example.test", false, false, nil)

	one := f.login(t, client, "confirmation@example.test", false, false, nil)
	two := f.login(t, client, "confirmation@example.test", false, false, nil)
	correct := accessSessionBody(t, map[string]string{"currentPassword": sessionQAPassword})
	wrong := `{"currentPassword":"incorrect"}`
	for range 2 {
		accessSessionStatus(t, f.request("/session/management-proof", wrong, client, one, nil), 401, "invalid_credentials")
	}
	retry(f.request("/session/management-proof", correct, client, one, nil), "60")
	accessSessionStatus(t, f.request("/session/management-proof", wrong, client, two, nil), 401, "invalid_credentials")
	retry(f.request("/session/management-proof", correct, client, two, nil), "60")
	accessSessionStatus(t, f.request("/session", "", client, one, nil), 200, "")
	f.advance(59 * time.Second)
	retry(f.request("/session/management-proof", correct, client, one, nil), "1")
	f.advance(time.Second)
	accessSessionStatus(t, f.request("/session/management-proof", correct, client, one, nil), 200, "")
}

func (f *accessSessionFixture) rollback(t *testing.T) {
	const client = "192.0.2.5"
	f.account(t, "rollback@example.test")
	original := f.login(t, client, "rollback@example.test", false, true, nil)
	_, err := f.admin.Exec(f.ctx, `
CREATE FUNCTION public.reject_session_insert() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'synthetic issuance failure';
END
$$;
CREATE TRIGGER reject_session_insert BEFORE INSERT ON pudelkowo.sessions
    FOR EACH ROW EXECUTE FUNCTION public.reject_session_insert();`)
	requireOK(t, "inject transactional session creation failure", err)
	body := accessSessionBody(t, map[string]string{"email": "rollback@example.test", "password": sessionQAPassword})
	reply := f.request("/login", body, client, original, nil)
	accessSessionStatus(t, reply, 503, "unavailable")
	if reply.Header().Get("Set-Cookie") != "" || strings.Contains(reply.Body.String(), "synthetic issuance failure") {
		t.Fatal("failed commit exposed a session or PostgreSQL error")
	}
	accessSessionStatus(t, f.request("/session", "", client, original, nil), 200, "")
	if got := f.times(t, original); got.revoked != nil || got.proofExpires == nil {
		t.Fatal("failed rotation did not roll back old-session revocation")
	}
	_, err = f.admin.Exec(f.ctx, "DROP TRIGGER reject_session_insert ON pudelkowo.sessions")
	requireOK(t, "remove synthetic issuance failure", err)
	replacement := f.login(t, client, "rollback@example.test", false, false, original)
	if replacement.Session.SessionInstanceId == original.Session.SessionInstanceId || replacement.cookie.Value == original.cookie.Value {
		t.Fatal("replacement authentication did not rotate both identifiers")
	}
	accessSessionStatus(t, f.request("/session", "", client, original, nil), 401, "session_required")
	accessSessionStatus(t, f.request("/session", "", client, replacement, nil), 200, "")
}

func (f *accessSessionFixture) resetRace(t *testing.T) {
	const client = "192.0.2.6"
	account, _ := f.account(t, "reset-race@example.test")
	original := f.login(t, client, "reset-race@example.test", false, true, nil)
	reset, err := f.pool.Begin(f.ctx)
	requireOK(t, "begin synthetic password reset transaction", err)
	defer func() { _ = reset.Rollback(f.ctx) }()
	var locked uuid.UUID
	requireOK(t, "lock same account as password reset", reset.QueryRow(f.ctx,
		"SELECT id FROM pudelkowo.accounts WHERE id = $1 FOR UPDATE", account).Scan(&locked))
	body := accessSessionBody(t, map[string]string{"email": "reset-race@example.test", "password": sessionQAPassword})
	answer := make(chan *httptest.ResponseRecorder, 1)
	go func() { answer <- f.request("/login", body, client, nil, nil) }()
	deadline := time.Now().Add(3 * time.Second)
	for {
		var waiting bool
		err := f.admin.QueryRow(f.ctx, `
SELECT EXISTS (
    SELECT FROM pg_stat_activity WHERE application_name = 'session-fixture-runtime'
    AND wait_event_type = 'Lock' AND query LIKE '%normalized_email = $1%'
)`).Scan(&waiting)
		requireOK(t, "observe login waiting on reset lock", err)
		if waiting {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("login did not wait for reset serialization")
		}
		time.Sleep(10 * time.Millisecond)
	}

	const replacement = "replacement synthetic password"
	_, err = reset.Exec(f.ctx, "UPDATE pudelkowo.password_credentials SET password_digest = $2 WHERE account_id = $1",
		account, sessionFixtureDigest(replacement))
	requireOK(t, "replace synthetic credential", err)
	_, err = reset.Exec(f.ctx, `
UPDATE pudelkowo.sessions SET revoked_at = $2,
    management_proof_digest = NULL, management_scope = NULL, management_context_version = NULL, management_expires_at = NULL
WHERE account_id = $1`, account, f.clock())
	requireOK(t, "simulate reset revocation under the account lock", err)
	requireOK(t, "commit synthetic reset", reset.Commit(f.ctx))
	reply := <-answer
	accessSessionStatus(t, reply, 401, "invalid_credentials")
	if reply.Header().Get("Set-Cookie") != "" {
		t.Fatal("racing old password was allowed to issue a session")
	}
	accessSessionStatus(t, f.request("/session", "", client, original, nil), 401, "session_required")
	newBody := accessSessionBody(t, map[string]string{"email": "reset-race@example.test", "password": replacement})
	accessSessionStatus(t, f.request("/login", newBody, client, nil, nil), 200, "")
}

func (f *accessSessionFixture) concurrentRevoke(t *testing.T) {
	const client = "192.0.2.7"
	f.account(t, "concurrent-revoke@example.test")
	one := f.login(t, client, "concurrent-revoke@example.test", false, true, nil)
	two := f.login(t, client, "concurrent-revoke@example.test", false, true, nil)
	body := accessSessionBody(t, map[string]string{"currentPassword": sessionQAPassword})
	type result struct {
		session *accessSessionLogin
		reply   *httptest.ResponseRecorder
	}
	start := make(chan struct{})
	answers := make(chan result, 2)
	for _, session := range []*accessSessionLogin{one, two} {
		go func() {
			<-start
			answers <- result{session: session, reply: f.request("/session/revoke-others", body, client, session, nil)}
		}()
	}
	close(start)
	succeeded := 0
	for range 2 {
		answer := <-answers
		status, code := 401, "session_required"
		if answer.reply.Code == 204 {
			succeeded++
			status, code = 200, ""
			accessSessionStatus(t, answer.reply, 204, "")
		} else {
			accessSessionStatus(t, answer.reply, 401, "session_required")
		}
		accessSessionStatus(t, f.request("/session", "", client, answer.session, nil), status, code)
	}
	if succeeded != 1 {
		t.Fatalf("concurrent revoke-others committed %d times, expected one", succeeded)
	}
}
