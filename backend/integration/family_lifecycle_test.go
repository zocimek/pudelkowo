//go:build integration

package integration_test

import (
	"context"
	"encoding/json"
	"io/fs"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/labstack/echo/v5"

	"github.com/zocimek/pudelkowo/backend/db"
	"github.com/zocimek/pudelkowo/backend/internal/accesssession"
	family "github.com/zocimek/pudelkowo/backend/internal/familyaccess/generated"
	"github.com/zocimek/pudelkowo/backend/internal/identity"
	individual "github.com/zocimek/pudelkowo/backend/internal/individualaccess/generated"
	"github.com/zocimek/pudelkowo/backend/internal/migration"
	"github.com/zocimek/pudelkowo/backend/internal/passwordcredential"
)

const familyAPI = "/api/v1/family-access"
const individualAPI = "/api/v1/access"
const managerPassword = "Fictional manager passphrase 01!"

type fixtureIdentity = identity.Handler
type fixtureSessions = accesssession.Handler

type familyHTTP struct {
	*fixtureIdentity
	*fixtureSessions
}

type familyFixture struct {
	*accessSessionFixture
	*identityMailbox
}

func newFamilyFixture(t *testing.T) familyFixture {
	t.Helper()
	f := newAccessSessionFixture(t)
	dsn := migrationURL(t, f.admin.Config().ConnString(), rehearsalMigrator, rehearsalPassword, "family-lifecycle-migrator")
	migrator, err := pgx.ParseConfig(dsn)
	requireOK(t, "parse migrator", err)
	files, err := fs.Sub(db.Files, "migrations")
	requireOK(t, "load migrations", err)
	requireOK(t, "apply family migrations", migration.Up(f.ctx, *migrator, files, migration.Revision(20261209000200)))
	fixture := familyFixture{f, &identityMailbox{box: map[string][]identity.MailMessage{}}}
	fixture.mount(t, false)
	return fixture
}

func (f familyFixture) mount(t *testing.T, enrollmentClosed bool) {
	t.Helper()
	identities, err := identity.NewHandler(f.pool, identity.Config{
		QAEnabled: true, SyntheticFamilies: true, FamilyEnrollmentClosed: enrollmentClosed, PublicBaseURL: identityOrigin + "/app/",
	}, f.deliver)
	requireOK(t, "construct checkout identity", err)
	dummy, err := passwordcredential.Hash("Synthetic timing control only")
	requireOK(t, "hash fixture timing control", err)
	sessions, err := accesssession.New(f.pool, accesssession.Config{
		Origin: identityOrigin, SyntheticFamilies: true, Clock: f.clock, DummyPasswordDigest: dummy,
		TrustedIdle: time.Hour, TrustedLifetime: 24 * time.Hour,
	}, passwordcredential.Matches)
	requireOK(t, "construct checkout sessions", err)
	f.router = echo.New()
	f.router.Use(accesssession.PrivateResponses)
	routes := familyHTTP{identities, sessions}
	family.RegisterHandlers(f.router, routes)
	individual.RegisterHandlers(f.router, routes)
}

type pickerAccess struct {
	family.PickerAccess
	cookie *http.Cookie
}

func (p pickerAccess) selectedVersion(session family.FamilySession) pickerAccess {
	p.Session = family.UnselectedSession{
		SessionInstanceId: session.SessionInstanceId, AccountId: session.AccountId,
		ContextVersion: session.ContextVersion, CsrfToken: session.CsrfToken, TrustedDevice: session.TrustedDevice,
	}
	return p
}

func (f familyFixture) call(method, path, client string, data any, p pickerAccess, headers map[string]string) *httptest.ResponseRecorder {
	raw, err := json.Marshal(data)
	if err != nil {
		panic(err)
	}
	if data == nil {
		raw = nil
	}
	req := httptest.NewRequestWithContext(f.ctx, method, identityOrigin+path, strings.NewReader(string(raw)))
	req.RemoteAddr = client + ":1234"
	req.Header.Set("Origin", identityOrigin)
	req.Header.Set("X-Access-Request", "same-origin")
	if data != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if p.cookie != nil {
		req.AddCookie(p.cookie)
		req.Header.Set("X-Session-Instance", p.Session.SessionInstanceId.String())
		req.Header.Set("X-Context-Version", p.Session.ContextVersion)
		req.Header.Set("X-CSRF-Token", p.Session.CsrfToken)
		if p.ManagementProof.Proof != "" {
			req.Header.Set("X-Management-Proof", p.ManagementProof.Proof)
		}
	}
	for name, value := range headers {
		req.Header.Set(name, value)
	}
	reply := httptest.NewRecorder()
	f.router.ServeHTTP(reply, req)
	return reply
}

func (f familyFixture) provision(t *testing.T, email string) {
	t.Helper()
	requireOK(t, "provision a pending synthetic fixture", pgx.BeginFunc(f.ctx, f.admin, func(tx pgx.Tx) error {
		if _, err := tx.Exec(f.ctx, "SET LOCAL ROLE pudelkowo_owner"); err != nil {
			return err
		}
		var account uuid.UUID
		if err := tx.QueryRow(f.ctx, `
SELECT id FROM pudelkowo.accounts WHERE normalized_email = $1 AND verified_at IS NULL FOR UPDATE`, email).Scan(&account); err != nil {
			return err
		}
		_, err := tx.Exec(f.ctx, `INSERT INTO pudelkowo.synthetic_family_authorizations (account_id) VALUES ($1)`, account)
		return err
	}))
}

func (f familyFixture) revokeGrant(t *testing.T, email string) {
	t.Helper()
	requireOK(t, "withdraw family fixture grant", pgx.BeginFunc(f.ctx, f.admin, func(tx pgx.Tx) error {
		if _, err := tx.Exec(f.ctx, "SET LOCAL ROLE pudelkowo_owner"); err != nil {
			return err
		}
		var account uuid.UUID
		if err := tx.QueryRow(f.ctx, "SELECT id FROM pudelkowo.accounts WHERE normalized_email = $1 FOR UPDATE", email).Scan(&account); err != nil {
			return err
		}
		if _, err := tx.Exec(f.ctx, `UPDATE pudelkowo.synthetic_family_authorizations SET revoked_at=now() WHERE account_id=$1`, account); err != nil {
			return err
		}
		_, err := tx.Exec(f.ctx, `UPDATE pudelkowo.sessions SET revoked_at=GREATEST(now(),last_activity_at),
management_proof_digest=NULL, management_scope=NULL, management_expires_at=NULL, management_context_version=NULL
WHERE account_id=$1 AND revoked_at IS NULL`, account)
		return err
	}))
}

func familyJSON[T any](t *testing.T, reply *httptest.ResponseRecorder) T {
	t.Helper()
	accessSessionStatus(t, reply, 200, "")
	var result T
	requireOK(t, "decode response", json.Unmarshal(reply.Body.Bytes(), &result))
	return result
}

func familyParallel(requests ...func() *httptest.ResponseRecorder) []*httptest.ResponseRecorder {
	start := make(chan struct{})
	result := make([]*httptest.ResponseRecorder, len(requests))
	ready := make(chan int, len(requests))
	for i, request := range requests {
		go func() {
			<-start
			result[i] = request()
			ready <- i
		}()
	}
	close(start)
	for range requests {
		<-ready
	}
	return result
}

func (f familyFixture) loginFamily(t *testing.T, email, client, password string, previous pickerAccess) pickerAccess {
	t.Helper()
	reply := f.call("POST", familyAPI+"/login", client, map[string]any{"email": email, "password": password, "trustDevice": true}, previous, nil)
	access := familyJSON[family.FamilySignInResult](t, reply)
	cookies := reply.Result().Cookies()
	if access.AccountKind != family.FamilySignInResultKind || len(cookies) != 1 || cookies[0].Name != "__Host-session" || cookies[0].MaxAge != 86400 ||
		!cookies[0].Secure || !cookies[0].HttpOnly || cookies[0].Path != "/" || cookies[0].SameSite != http.SameSiteLaxMode ||
		access.Session.ContextVersion != "1" || access.ManagementProof.Scope != family.ProfilePicker {
		t.Fatal("login did not issue a trusted host-only picker session")
	}
	return pickerAccess{family.PickerAccess{Session: access.Session, ManagementProof: access.ManagementProof}, cookies[0]}
}

func TestFamilyLifecyclePostgres(t *testing.T) {
	f := newFamilyFixture(t)
	const emailA = "alpha@family-fixture.test"
	const emailB = "beta@family-fixture.test"
	const client = "192.0.2.40"
	empty := pickerAccess{}
	credentials := map[string]string{"newPassword": managerPassword, "accountKind": "family"}
	for _, email := range []string{emailA, emailB} {
		accessSessionStatus(t, f.call("POST", individualAPI+"/enrollment", client, map[string]string{"email": email}, empty, nil), 202, "")
		credentials["challengeProof"] = f.proof(t, email, 0, "activate")
		activate := func() *httptest.ResponseRecorder {
			return f.call("POST", familyAPI+"/enrollment/activate", client, credentials, empty, nil)
		}
		accessSessionStatus(t, activate(), 403, "family_not_authorized")
		f.provision(t, email)
		replies := familyParallel(activate, activate)
		if replies[0].Code == 400 {
			replies[0], replies[1] = replies[1], replies[0]
		}
		accessSessionStatus(t, replies[0], 204, "")
		accessSessionStatus(t, replies[1], 400, "invalid_challenge")
	}

	a := f.loginFamily(t, emailA, client, managerPassword, empty)
	b := f.loginFamily(t, emailB, client, managerPassword, empty)
	twin := f.loginFamily(t, emailA, "192.0.2.45", managerPassword, empty)
	closeTo := func(reply *httptest.ResponseRecorder, status int, code string) {
		t.Helper()
		accessSessionStatus(t, reply, status, code)
	}
	closeTo(f.call("GET", individualAPI+"/session", client, nil, a, nil), 401, "session_required")
	closeTo(f.call("POST", individualAPI+"/login", client, map[string]string{"email": emailA, "password": managerPassword}, empty, nil), 401, "invalid_credentials")
	discover := func(p pickerAccess) family.FamilySession {
		t.Helper()
		return familyJSON[family.FamilySession](t, f.call("GET", familyAPI+"/session", client, nil, p, nil))
	}
	if discover(a).ActiveProfile != nil {
		t.Fatal("new family has an active profile")
	}
	roster := f.call("GET", familyAPI+"/profiles", client, nil, a, nil)
	closeTo(roster, 200, "")
	if strings.TrimSpace(roster.Body.String()) != `{"profiles":[]}` {
		t.Fatal("empty roster has incorrect shape")
	}
	closeTo(f.call("POST", individualAPI+"/session/activity", client, nil, a, nil), 401, "session_required")
	key := uuid.NewString()
	create := func(p pickerAccess, key, alias string) *httptest.ResponseRecorder {
		return f.call("POST", familyAPI+"/profiles", client, map[string]string{"alias": alias}, p,
			map[string]string{"Idempotency-Key": key, "Learner-Activity": "interactive"})
	}
	createA := func() *httptest.ResponseRecorder { return create(a, key, " Żółw ") }
	creates := familyParallel(createA, func() *httptest.ResponseRecorder { return create(twin, key, "Żółw") })
	aliasA := familyJSON[family.AliasProfile](t, creates[0])
	if aliasA.Alias != "Żółw" || familyJSON[family.AliasProfile](t, creates[1]) != aliasA {
		t.Fatal("concurrent retry returned a different alias row")
	}
	f.advance(time.Minute)
	closeTo(create(a, key, "Inny"), 409, "idempotency_conflict")
	aliasB := familyJSON[family.AliasProfile](t, create(b, key, "Żółw"))
	if aliasB.ProfileId == aliasA.ProfileId {
		t.Fatal("key was shared across accounts")
	}
	sibling := familyJSON[family.AliasProfile](t, create(a, uuid.NewString(), "Bóbr"))
	beforeReplay := func() time.Time {
		var last time.Time
		requireOK(t, "read idle activity", f.admin.QueryRow(f.ctx, "SELECT last_activity_at FROM pudelkowo.sessions WHERE id=$1", a.Session.SessionInstanceId).Scan(&last))
		return last
	}
	lastActive := beforeReplay()
	f.advance(time.Minute)
	if familyJSON[family.AliasProfile](t, createA()) != aliasA || !beforeReplay().Equal(lastActive) {
		t.Fatal("replay changed activity")
	}
	aliases := familyJSON[family.ProfileList](t, f.call("GET", familyAPI+"/profiles", client, nil, a, nil))
	if len(aliases.Profiles) != 2 || aliases.Profiles[0] != sibling || aliases.Profiles[1] != aliasA {
		t.Fatal("roster leaked a foreign alias or returned wrong order")
	}
	selectProfile := func(p pickerAccess, profile uuid.UUID) *httptest.ResponseRecorder {
		return f.call("POST", familyAPI+"/session/profile", client, map[string]uuid.UUID{"profileId": profile}, p, nil)
	}
	foreign := selectProfile(a, aliasB.ProfileId)
	absent := selectProfile(a, uuid.New())
	closeTo(foreign, 403, "profile_denied")
	closeTo(absent, 403, "profile_denied")
	if foreign.Body.String() != absent.Body.String() {
		t.Fatal("profile denial disclosed ownership")
	}
	selections := familyParallel(
		func() *httptest.ResponseRecorder { return selectProfile(a, aliasA.ProfileId) },
		func() *httptest.ResponseRecorder { return selectProfile(a, sibling.ProfileId) },
	)
	if selections[0].Code == 409 {
		selections[0], selections[1] = selections[1], selections[0]
	}
	selected := familyJSON[family.FamilySession](t, selections[0])
	closeTo(selections[1], 409, "context_changed")
	closeTo(selectProfile(a, aliasA.ProfileId), 409, "context_changed")
	rediscovered := discover(a)
	if selected.ContextVersion != "2" || selected.ActiveProfile == nil || rediscovered.ActiveProfile == nil ||
		*selected.ActiveProfile != *rediscovered.ActiveProfile {
		t.Fatal("two tabs disagreed on the selected learner")
	}
	locked := a.selectedVersion(selected)
	otherSibling := sibling.ProfileId
	if selected.ActiveProfile.ProfileId == otherSibling {
		otherSibling = aliasA.ProfileId
	}
	closeTo(selectProfile(locked, otherSibling), 403, "proof_required")
	closeTo(create(locked, key, "Żółw"), 403, "proof_required")
	closeTo(f.call("GET", familyAPI+"/profiles", client, nil, locked, nil), 403, "proof_required")
	closeTo(f.call("POST", individualAPI+"/session/activity", client, nil, locked, nil), 204, "")
	closeTo(f.call("GET", individualAPI+"/session", client, nil, locked, nil), 401, "session_required")
	confirm := func(p pickerAccess, password string, route string) *httptest.ResponseRecorder {
		return f.call("POST", route, client, map[string]string{"currentPassword": password}, p, nil)
	}
	for range 5 {
		closeTo(confirm(locked, "incorrect password", familyAPI+"/session/picker-proof"), 401, "invalid_credentials")
	}
	throttled := confirm(locked, managerPassword, familyAPI+"/session/picker-proof")
	closeTo(throttled, 429, "throttled")
	if throttled.Header().Get("Retry-After") != "60" || *discover(locked).ActiveProfile != *selected.ActiveProfile {
		t.Fatal("backoff did not preserve the learner")
	}
	f.advance(time.Minute)
	recovered := familyJSON[family.PickerAccess](t, confirm(locked, managerPassword, familyAPI+"/session/picker-proof"))
	if recovered.Session.ContextVersion != "3" || discover(locked).ActiveProfile != nil {
		t.Fatal("confirmation did not leave the learner atomically")
	}
	p := pickerAccess{recovered, a.cookie}
	replacement := familyJSON[family.PickerAccess](t, confirm(p, managerPassword, familyAPI+"/session/picker-proof"))
	if replacement.Session.ContextVersion != "3" || replacement.ManagementProof.Proof == p.ManagementProof.Proof {
		t.Fatal("unselected reconfirmation did not replace proof")
	}
	closeTo(f.call("GET", familyAPI+"/profiles", client, nil, p, nil), 403, "proof_required")
	p.PickerAccess = replacement
	f.advance(5 * time.Minute)
	closeTo(f.call("GET", familyAPI+"/profiles", client, nil, p, nil), 403, "proof_required")
	closeTo(f.call("POST", individualAPI+"/session/logout", client, nil, p, nil), 204, "")
	closeTo(f.call("POST", individualAPI+"/session/logout", client, nil, p, nil), 204, "")
	closeTo(f.call("GET", familyAPI+"/session", client, nil, p, nil), 401, "session_required")

	// Legacy discovery is still usable in both directions once family rows exist.
	account := map[string]string{"email": "individual@family-fixture.test"}
	closeTo(f.call("POST", individualAPI+"/enrollment", client, account, empty, nil), 202, "")
	closeTo(f.call("POST", familyAPI+"/enrollment/activate", client, map[string]string{
		"challengeProof": f.proof(t, account["email"], 0, "activate"), "newPassword": managerPassword, "accountKind": "individual",
	}, empty, nil), 204, "")
	account["password"] = managerPassword
	individualLogin := f.call("POST", individualAPI+"/login", client, account, empty, nil)
	individualContext := familyJSON[individual.LoginResult](t, individualLogin)
	individualCookie := pickerAccess{cookie: individualLogin.Result().Cookies()[0]}
	if individualContext.Session.ProfileId == nil {
		t.Fatal("individual lost the sole learner")
	}
	closeTo(f.call("GET", familyAPI+"/session", client, nil, individualCookie, nil), 401, "session_required")
	closeTo(f.call("GET", individualAPI+"/session", client, nil, individualCookie, nil), 200, "")

	f.revokeGrant(t, emailB)
	closeTo(f.call("GET", familyAPI+"/session", client, nil, b, nil), 401, "session_required")
	closeTo(f.call("POST", familyAPI+"/login", client, map[string]string{"email": emailB, "password": managerPassword}, empty, nil), 401, "invalid_credentials")
}

func TestFamilyOwnAccountSecurityPostgres(t *testing.T) {
	f := newFamilyFixture(t)
	const email = "manager@security-fixture.test"
	const client = "192.0.2.41"
	const otherClient = "192.0.2.42"
	empty := pickerAccess{}
	closeTo := func(reply *httptest.ResponseRecorder, status int, code string) {
		t.Helper()
		accessSessionStatus(t, reply, status, code)
	}
	closeTo(f.call("POST", individualAPI+"/enrollment", client, map[string]string{"email": email}, empty, nil), 202, "")
	f.provision(t, email)
	closeTo(f.call("POST", familyAPI+"/enrollment/activate", client, map[string]string{
		"challengeProof": f.proof(t, email, 0, "activate"), "newPassword": managerPassword, "accountKind": "family",
	}, empty, nil), 204, "")
	current := f.loginFamily(t, email, client, managerPassword, empty)
	other := f.loginFamily(t, email, otherClient, managerPassword, empty)
	rotate := f.loginFamily(t, email, otherClient, managerPassword, other)
	closeTo(f.call("GET", familyAPI+"/session", client, nil, other, nil), 401, "session_required")
	// A late logout for the retired cookie's instance cannot revoke the replacement.
	closeTo(f.call("POST", individualAPI+"/session/logout", client, nil, rotate, map[string]string{
		"X-Session-Instance": other.Session.SessionInstanceId.String(),
	}), 409, "context_changed")
	password := map[string]string{"currentPassword": managerPassword}
	closeTo(f.call("POST", individualAPI+"/session/revoke-others", client, password, current, nil), 403, "proof_required")
	alias := familyJSON[family.AliasProfile](t, f.call("POST", familyAPI+"/profiles", client, map[string]string{"alias": "Foka"}, current, map[string]string{"Idempotency-Key": uuid.NewString()}))
	selected := familyJSON[family.FamilySession](t, f.call("POST", familyAPI+"/session/profile", client, map[string]uuid.UUID{"profileId": alias.ProfileId}, current, nil))
	current = current.selectedVersion(selected)
	proof := familyJSON[individual.ManagementProof](t, f.call("POST", individualAPI+"/session/management-proof", client, password, current, nil))
	rediscovered := familyJSON[family.FamilySession](t, f.call("GET", familyAPI+"/session", client, nil, current, nil))
	if rediscovered.ContextVersion != "3" || rediscovered.ActiveProfile != nil || proof.Scope != individual.AccountSecurity {
		t.Fatal("security confirmation did not retire the learner")
	}
	current = current.selectedVersion(rediscovered)
	current.ManagementProof.Proof = proof.Proof
	closeTo(f.call("GET", familyAPI+"/profiles", client, nil, current, nil), 403, "proof_required")
	closeTo(f.call("POST", individualAPI+"/session/revoke-others", client, map[string]string{"currentPassword": "incorrect password"}, current, nil), 401, "invalid_credentials")
	closeTo(f.call("POST", individualAPI+"/session/revoke-others", client, password, current, nil), 204, "")
	closeTo(f.call("GET", familyAPI+"/session", client, nil, rotate, nil), 401, "session_required")
	closeTo(f.call("GET", familyAPI+"/session", client, nil, current, nil), 200, "")

	closeTo(f.call("POST", individualAPI+"/password-reset", client, map[string]string{"email": email}, empty, nil), 202, "")
	const replacement = "Synthetic replacement passphrase"
	complete := map[string]string{"challengeProof": f.proof(t, email, 1, "reset"), "newPassword": replacement}
	closeTo(f.call("POST", individualAPI+"/password-reset/complete", client, complete, empty, nil), 204, "")
	closeTo(f.call("GET", familyAPI+"/session", client, nil, current, nil), 401, "session_required")
	closeTo(f.call("POST", familyAPI+"/login", otherClient, map[string]string{"email": email, "password": managerPassword}, empty, nil), 401, "invalid_credentials")
	fresh := f.loginFamily(t, email, otherClient, replacement, empty)
	closeTo(f.call("POST", individualAPI+"/password-reset", client, map[string]string{"email": email}, empty, nil), 202, "")
	complete["challengeProof"] = f.proof(t, email, 2, "reset")
	f.revokeGrant(t, email)
	closeTo(f.call("POST", individualAPI+"/password-reset/complete", client, complete, empty, nil), 400, "invalid_challenge")
	closeTo(f.call("POST", individualAPI+"/password-reset", client, map[string]string{"email": email}, empty, nil), 202, "")
	if len(f.messages(email)) != 3 {
		t.Fatal("revoked grant issued reset mail")
	}
	closeTo(f.call("GET", familyAPI+"/session", client, nil, fresh, nil), 401, "session_required")
}

// This stalled caller can only see the grant state after the owner transaction
// releases its account row lock.
func TestFamilyGrantRevocationLinearizesBeforePicker(t *testing.T) {
	f := newFamilyFixture(t)
	const email = "manager@grant-race.test"
	const client = "192.0.2.43"
	empty := pickerAccess{}
	accessSessionStatus(t, f.call("POST", individualAPI+"/enrollment", client, map[string]string{"email": email}, empty, nil), 202, "")
	f.provision(t, email)
	accessSessionStatus(t, f.call("POST", familyAPI+"/enrollment/activate", client, map[string]string{
		"challengeProof": f.proof(t, email, 0, "activate"), "newPassword": managerPassword, "accountKind": "family",
	}, empty, nil), 204, "")
	login := f.loginFamily(t, email, client, managerPassword, empty)
	tx, err := f.admin.Begin(f.ctx)
	requireOK(t, "begin fixture revocation", err)
	defer func() { _ = tx.Rollback(context.Background()) }()
	_, err = tx.Exec(f.ctx, "SELECT id FROM pudelkowo.accounts WHERE id=$1 FOR UPDATE", login.Session.AccountId)
	requireOK(t, "lock fixture account", err)
	_, err = tx.Exec(f.ctx, "UPDATE pudelkowo.synthetic_family_authorizations SET revoked_at=now() WHERE account_id=$1", login.Session.AccountId)
	requireOK(t, "withdraw live grant", err)
	reply := make(chan *httptest.ResponseRecorder, 1)
	go func() {
		reply <- f.call("POST", familyAPI+"/profiles", client, map[string]string{"alias": "Bóbr"}, login, map[string]string{"Idempotency-Key": uuid.NewString()})
	}()
	monitor, err := pgx.Connect(f.ctx, f.admin.Config().ConnString())
	requireOK(t, "observe runtime lock", err)
	defer func() { _ = monitor.Close(context.Background()) }()
	deadline := time.Now().Add(2 * time.Second)
	for {
		var waiting bool
		requireOK(t, "check account wait", monitor.QueryRow(f.ctx, `
SELECT EXISTS(SELECT FROM pg_stat_activity WHERE usename=$1 AND wait_event_type='Lock' AND query LIKE '%FOR UPDATE OF a%')`, runtimeUser).Scan(&waiting))
		if waiting {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("picker did not serialize on the account lock")
		}
		time.Sleep(10 * time.Millisecond)
	}
	requireOK(t, "commit fixture grant withdrawal", tx.Commit(f.ctx))
	accessSessionStatus(t, <-reply, 401, "session_required")
	var count int
	requireOK(t, "check no profile was inserted", f.admin.QueryRow(f.ctx, "SELECT count(*) FROM pudelkowo.profiles WHERE account_id=$1", login.Session.AccountId).Scan(&count))
	if count != 0 {
		t.Fatal("revoked fixture wrote a profile")
	}
}

func TestSharedSignInWhenFamilyEnrollmentIsClosed(t *testing.T) {
	f := newFamilyFixture(t)
	const client = "192.0.2.44"
	const familyEmail = "active@closed-enrollment.test"
	const pendingEmail = "pending@closed-enrollment.test"
	const individualEmail = "individual@closed-enrollment.test"
	empty := pickerAccess{}
	enrollment := func(email string, kind string) map[string]string {
		t.Helper()
		accessSessionStatus(t, f.call("POST", individualAPI+"/enrollment", client, map[string]string{"email": email}, empty, nil), 202, "")
		return map[string]string{
			"challengeProof": f.proof(t, email, 0, "activate"), "newPassword": managerPassword, "accountKind": kind,
		}
	}
	activate := func(data map[string]string) *httptest.ResponseRecorder {
		return f.call("POST", familyAPI+"/enrollment/activate", client, data, empty, nil)
	}
	active := enrollment(familyEmail, "family")
	f.provision(t, familyEmail)
	accessSessionStatus(t, activate(active), 204, "")
	existing := f.loginFamily(t, familyEmail, client, managerPassword, empty)
	pending := enrollment(pendingEmail, "family")
	f.provision(t, pendingEmail)
	f.mount(t, true)
	invalid := map[string]string{"challengeProof": strings.Repeat("A", 43), "newPassword": managerPassword, "accountKind": "family"}
	accessSessionStatus(t, activate(invalid), 400, "invalid_challenge")
	accessSessionStatus(t, activate(pending), 404, "enrollment_closed")
	individualActivation := enrollment(individualEmail, "individual")
	accessSessionStatus(t, activate(individualActivation), 204, "")
	sharedLogin := func(prefix, email, password string) *httptest.ResponseRecorder {
		return f.call("POST", prefix+"/login", client, map[string]string{"email": email, "password": password}, empty, nil)
	}
	for i := range 5 {
		prefix := familyAPI
		if i%2 == 0 {
			prefix = individualAPI
		}
		accessSessionStatus(t, sharedLogin(prefix, individualEmail, "incorrect password"), 401, "invalid_credentials")
	}
	throttled := sharedLogin(familyAPI, individualEmail, managerPassword)
	accessSessionStatus(t, throttled, 429, "throttled")
	if throttled.Header().Get("Retry-After") != "60" {
		t.Fatal("login did not share the bounded backoff")
	}
	f.advance(time.Minute)

	loggedIn := sharedLogin(familyAPI, individualEmail, managerPassword)
	profile := familyJSON[family.IndividualSignInResult](t, loggedIn)
	if profile.AccountKind != family.IndividualSignInResultKind || profile.Session.ProfileId == uuid.Nil {
		t.Fatal("shared sign-in did not return the individual outcome")
	}
	individual := pickerAccess{cookie: loggedIn.Result().Cookies()[0]}
	accessSessionStatus(t, f.call("GET", familyAPI+"/session", client, nil, individual, nil), 401, "session_required")
	accessSessionStatus(t, f.call("GET", individualAPI+"/session", client, nil, individual, nil), 200, "")
	accessSessionStatus(t, f.call("GET", familyAPI+"/session", client, nil, existing, nil), 200, "")
	accessSessionStatus(t, sharedLogin(familyAPI, familyEmail, managerPassword), 200, "")

	f.mount(t, false)
	accessSessionStatus(t, activate(pending), 204, "")
}
