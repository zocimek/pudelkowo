//go:build integration

package integration_test

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"io/fs"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/labstack/echo/v5"
	"github.com/testcontainers/testcontainers-go"
	"github.com/testcontainers/testcontainers-go/modules/postgres"
	"github.com/zocimek/pudelkowo/backend/db"
	"github.com/zocimek/pudelkowo/backend/internal/identity"
	access "github.com/zocimek/pudelkowo/backend/internal/individualaccess/generated"
	"github.com/zocimek/pudelkowo/backend/internal/migration"
	"github.com/zocimek/pudelkowo/backend/internal/passwordcredential"
)

const identityOrigin = "https://qa.example.test"

type otherAccessRoutes struct{ access.ServerInterface }

type identityRoutes struct {
	otherAccessRoutes
	*identity.Handler
}

type identityMailbox struct {
	mu   sync.Mutex
	box  map[string][]identity.MailMessage
	fail bool
}

func (m *identityMailbox) deliver(_ string, message identity.MailMessage) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.fail {
		m.fail = false
		return fs.ErrPermission
	}
	m.box[message.To] = append(m.box[message.To], message)
	return nil
}

func (m *identityMailbox) messages(email string) []identity.MailMessage {
	m.mu.Lock()
	defer m.mu.Unlock()
	return append([]identity.MailMessage(nil), m.box[email]...)
}

func (m *identityMailbox) proof(t *testing.T, email string, index int, route string) string {
	t.Helper()
	messages := m.messages(email)
	if len(messages) <= index {
		t.Fatal("expected a challenge delivery to the synthetic mailbox")
	}
	proof, ok := strings.CutPrefix(messages[index].Body, identityOrigin+"/app/#/access/"+route+"?token=")
	if !ok || len(proof) != 43 {
		t.Fatal("expected an absolute, subpath-preserving hash link")
	}
	return proof
}

type identityReply struct {
	status  int
	body    string
	headers http.Header
}

func identityPOST(app *echo.Echo, route, ip string, data map[string]string) identityReply {
	body, err := json.Marshal(data)
	if err != nil {
		panic(err)
	}
	request := httptest.NewRequest(http.MethodPost, "/api/v1/access/"+route, strings.NewReader(string(body)))
	request.RemoteAddr = ip
	request.Header.Set("X-Access-Request", "same-origin")
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("Origin", identityOrigin)
	recorder := httptest.NewRecorder()
	app.ServeHTTP(recorder, request)
	return identityReply{recorder.Code, strings.TrimSpace(recorder.Body.String()), recorder.Header()}
}

func requireIdentityReply(t *testing.T, reply identityReply, expected int, code string) {
	t.Helper()
	if reply.status != expected || reply.headers.Get("Cache-Control") != "private, no-store" ||
		reply.headers.Get("Set-Cookie") != "" {
		t.Fatalf("status = %d, want %d with no-store and no cookie. Problem: %s", reply.status, expected, reply.body)
	}
	body := ""
	if code != "" {
		body = `{"code":"` + code + `"}`
	}
	if reply.body != body {
		t.Fatalf("unexpected identity response body for status %d", reply.status)
	}
}

func identityApps(t *testing.T, pool *pgxpool.Pool, config identity.Config, mailbox *identityMailbox) (*echo.Echo, *echo.Echo) {
	t.Helper()
	build := func() *echo.Echo {
		t.Helper()
		h, err := identity.NewHandler(pool, config, mailbox.deliver)
		requireOK(t, "construct identity handler", err)
		app := echo.New()
		access.RegisterHandlers(app, identityRoutes{Handler: h})
		return app
	}
	return build(), build()
}

func TestIdentityHTTPPostgres(t *testing.T) {
	ctx, cancel := context.WithTimeout(t.Context(), 2*time.Minute)
	defer cancel()
	container, err := postgres.Run(ctx, postgresImage, postgres.WithDatabase(fixtureDB),
		postgres.WithUsername(fixtureUser), postgres.WithPassword(fixturePassword), postgres.BasicWaitStrategies())
	testcontainers.CleanupContainer(t, container)
	requireOK(t, "start PostgreSQL", err)
	dsn, err := container.ConnectionString(ctx, "sslmode=disable")
	requireOK(t, "resolve database", err)
	admin, err := pgx.Connect(ctx, dsn)
	requireOK(t, "connect for bootstrap", err)
	t.Cleanup(func() { requireOK(t, "close bootstrap connection", admin.Close(context.Background())) })
	bootstrap, err := os.ReadFile("../db/bootstrap/schema.sql")
	requireOK(t, "read production bootstrap", err)
	_, err = admin.Exec(ctx, string(bootstrap))
	requireOK(t, "bootstrap role and schema", err)
	provisionRehearsalLogins(t, ctx, admin)
	migrator, err := pgx.ParseConfig(migrationURL(t, dsn, rehearsalMigrator, rehearsalPassword, "identity-migrator"))
	requireOK(t, "parse migration connection", err)
	files, err := fs.Sub(db.Files, "migrations")
	requireOK(t, "read production migrations", err)
	requireOK(t, "run production migrations", migration.Up(ctx, *migrator, files, migration.Revision(individualAccess)))
	pool, err := pgxpool.New(ctx, migrationURL(t, dsn, runtimeUser, runtimePassword, "identity-runtime"))
	requireOK(t, "connect as runtime", err)
	t.Cleanup(pool.Close)

	t.Run("activation and password reset serialize across handlers", func(t *testing.T) {
		testIdentityLifecycle(t, ctx, admin, pool)
	})
	t.Run("mail limits and unavailable delivery recover", func(t *testing.T) {
		testIdentityLimits(t, ctx, admin, pool)
	})
	t.Run("parallel mail and independent completion limits", func(t *testing.T) {
		testIdentityConcurrentLimits(t, pool)
	})
	t.Run("reset requires an activated account with a credential", func(t *testing.T) {
		const email = "credential-missing@class.test"
		const ip = "192.0.2.64:12345"
		box := &identityMailbox{box: map[string][]identity.MailMessage{}}
		config := identity.Config{QAEnabled: true, PublicBaseURL: identityOrigin + "/app/"}
		app, _ := identityApps(t, pool, config, box)
		raw := [32]byte{1, 2, 3}
		digest := sha256.Sum256(raw[:])
		_, err := pool.Exec(ctx, `
WITH account AS (
    INSERT INTO pudelkowo.accounts (id, normalized_email, verified_at)
    VALUES (gen_random_uuid(), $1, statement_timestamp()) RETURNING id
)
INSERT INTO pudelkowo.email_challenges (token_digest, purpose, account_id, issued_at, expires_at)
SELECT $2, 'password_reset', id, statement_timestamp(), statement_timestamp() + interval '15 minutes'
FROM account`, email, digest[:])
		requireOK(t, "seed synthetic activated account missing a credential", err)
		requireIdentityReply(t, identityPOST(app, "password-reset", ip, map[string]string{"email": email}), 202, "")
		if len(box.messages(email)) != 0 {
			t.Fatal("account missing a credential received reset mail")
		}
		requireIdentityReply(t, identityPOST(app, "password-reset/complete", ip, map[string]string{
			"challengeProof": base64.RawURLEncoding.EncodeToString(raw[:]),
			"newPassword":    "synthetic reset password",
		}), 400, "invalid_challenge")
		var unchanged bool
		err = pool.QueryRow(ctx, `
SELECT consumed_at IS NULL FROM pudelkowo.email_challenges WHERE token_digest = $1`, digest[:]).Scan(&unchanged)
		requireOK(t, "check recovery state", err)
		if !unchanged {
			t.Fatal("rejected reset consumed its proof")
		}
	})

}

func testIdentityLifecycle(t *testing.T, ctx context.Context, admin *pgx.Conn, pool *pgxpool.Pool) {
	const (
		email       = "learner@class.test"
		ip          = "192.0.2.11:12345"
		secondIP    = "192.0.2.12:54321"
		oldPassword = "synthetic initial passphrase"
		newPassword = "synthetic reset passphrase"
	)
	config := identity.Config{QAEnabled: true, PublicBaseURL: identityOrigin + "/app/", AddressLimit: 6}
	mailbox := &identityMailbox{box: map[string][]identity.MailMessage{}}
	app, peer := identityApps(t, pool, config, mailbox)
	request := func(app *echo.Echo, route, address string) identityReply {
		return identityPOST(app, route, ip, map[string]string{"email": address})
	}
	complete := func(app *echo.Echo, route, proof, password, client string) identityReply {
		return identityPOST(app, route, client, map[string]string{"challengeProof": proof, "newPassword": password})
	}
	requireIdentityReply(t, request(app, "enrollment", "LEARNER@CLASS.TEST"), 202, "")
	requireIdentityReply(t, request(peer, "enrollment/resend", email), 202, "")
	first := mailbox.proof(t, email, 0, "activate")
	second := mailbox.proof(t, email, 1, "activate")
	if first == second {
		t.Fatal("resend reused the original proof")
	}
	checkDigest := func(proof, purpose string, minutes int) {
		t.Helper()
		raw, err := base64.RawURLEncoding.DecodeString(proof)
		requireOK(t, "decode challenge proof", err)
		digest := sha256.Sum256(raw)
		var present bool
		err = pool.QueryRow(ctx, `
SELECT EXISTS (
    SELECT FROM pudelkowo.email_challenges WHERE token_digest = $1 AND purpose = $2
      AND expires_at - issued_at = $3::integer * interval '1 minute'
)`, digest[:], purpose, minutes).Scan(&present)
		requireOK(t, "read challenge digest and expiry", err)
		if !present {
			t.Fatal("database did not record the expected purpose-bound digest")
		}
	}
	checkDigest(first, "enrollment", 30)
	var untouched bool
	requireOK(t, "check pending enrollment", pool.QueryRow(ctx, `
SELECT EXISTS (SELECT FROM pudelkowo.accounts WHERE normalized_email = $1 AND verified_at IS NULL)
   AND NOT EXISTS (SELECT FROM pudelkowo.password_credentials)
   AND NOT EXISTS (SELECT FROM pudelkowo.profiles)
   AND NOT EXISTS (SELECT FROM pudelkowo.sessions)`, email).Scan(&untouched))
	if !untouched {
		t.Fatal("requesting a challenge created private context")
	}
	requireIdentityReply(t, request(app, "password-reset", email), 202, "")
	if len(mailbox.messages(email)) != 2 {
		t.Fatal("pending enrollment received reset mail")
	}
	requireIdentityReply(t, complete(app, "password-reset/complete", first, oldPassword, ip), 400, "invalid_challenge")
	requireIdentityReply(t, complete(app, "enrollment/activate", first, "short", ip), 400, "password_rejected")
	runRace := func(route, firstProof, secondProof, passwordA, passwordB string) string {
		t.Helper()
		start := make(chan struct{})
		out := make(chan identityReply, 2)
		go func() { <-start; out <- complete(app, route, firstProof, passwordA, ip) }()
		other := make(chan identityReply, 1)
		go func() { <-start; other <- complete(peer, route, secondProof, passwordB, secondIP) }()
		close(start)
		a, b := <-out, <-other
		if a.status == 204 {
			requireIdentityReply(t, a, 204, "")
			requireIdentityReply(t, b, 400, "invalid_challenge")
			return passwordA
		}
		requireIdentityReply(t, b, 204, "")
		requireIdentityReply(t, a, 400, "invalid_challenge")
		return passwordB
	}
	// Inject a transient profile write failure. Activation must roll back
	// verification, proof consumption and the credential together.
	_, err := admin.Exec(ctx, `ALTER TABLE pudelkowo.profiles ADD CONSTRAINT identity_test_reject_profile CHECK (false) NOT VALID`)
	requireOK(t, "inject profile write failure", err)
	requireIdentityReply(t, complete(app, "enrollment/activate", first, oldPassword, ip), 503, "unavailable")
	_, err = admin.Exec(ctx, `ALTER TABLE pudelkowo.profiles DROP CONSTRAINT identity_test_reject_profile`)
	requireOK(t, "restore profile writes", err)
	old := runRace("enrollment/activate", first, second, oldPassword, "competing synthetic password")
	requireIdentityReply(t, complete(app, "enrollment/activate", first, "synthetic overwrite attempt", ip), 400, "invalid_challenge")
	requireIdentityReply(t, request(peer, "enrollment/resend", email), 202, "")
	if len(mailbox.messages(email)) != 2 {
		t.Fatal("activated account received enrollment mail")
	}
	var accountID, profileID, digest string
	readIdentity := func() {
		t.Helper()
		requireOK(t, "read verified account, credential and sole profile", pool.QueryRow(ctx, `
SELECT a.id::text, p.id::text, c.password_digest FROM pudelkowo.accounts AS a
JOIN pudelkowo.profiles AS p ON a.id = p.account_id
JOIN pudelkowo.password_credentials AS c ON a.id = c.account_id
WHERE a.normalized_email = $1 AND a.verified_at IS NOT NULL`, email).Scan(&accountID, &profileID, &digest))
	}
	readIdentity()
	if !passwordcredential.Matches(digest, old) || passwordcredential.Matches(digest, "synthetic overwrite attempt") {
		t.Fatal("activation did not preserve the winning credential")
	}
	initialAccount, initialProfile := accountID, profileID
	otherEmail := "unrelated@class.test"
	requireIdentityReply(t, request(app, "enrollment", otherEmail), 202, "")
	otherProof := mailbox.proof(t, otherEmail, 0, "activate")
	requireIdentityReply(t, complete(app, "enrollment/activate", otherProof, "unrelated synthetic password", ip), 204, "")
	_, err = pool.Exec(ctx, `
INSERT INTO pudelkowo.sessions (
  id, cookie_digest, account_id, profile_id, issued_at, expires_at, last_activity_at
)
SELECT gen_random_uuid(), sha256(convert_to('unrelated synthetic cookie', 'UTF8')),
  a.id, p.id, statement_timestamp(), statement_timestamp() + interval '30 minutes', statement_timestamp()
FROM pudelkowo.accounts AS a JOIN pudelkowo.profiles AS p ON a.id = p.account_id
WHERE a.normalized_email = $1`, otherEmail)
	requireOK(t, "seed unrelated synthetic session", err)
	_, err = pool.Exec(ctx, `
INSERT INTO pudelkowo.sessions (
  id, cookie_digest, account_id, profile_id, issued_at, expires_at, last_activity_at,
  management_proof_digest, management_scope, management_context_version, management_expires_at
)
SELECT gen_random_uuid(), sha256(convert_to('cookie-' || n, 'UTF8')), $1::uuid, $2::uuid,
  statement_timestamp(), statement_timestamp() + interval '30 minutes', statement_timestamp(),
  sha256(convert_to('proof-' || n, 'UTF8')), 'account-security', 1, statement_timestamp() + interval '5 minutes'
FROM generate_series(1, 2) AS n`, accountID, profileID)
	requireOK(t, "seed synthetic live sessions with proof", err)
	// Use a different normalized address for the reset-miss control.
	requireIdentityReply(t, request(app, "password-reset", "missing@class.test"), 202, "")
	if len(mailbox.messages("missing@class.test")) != 0 {
		t.Fatal("unknown address received reset mail")
	}
	requireIdentityReply(t, request(app, "password-reset", email), 202, "")
	requireIdentityReply(t, request(peer, "password-reset", email), 202, "")
	first = mailbox.proof(t, email, 2, "reset")
	second = mailbox.proof(t, email, 3, "reset")
	checkDigest(first, "password_reset", 15)
	raw, err := base64.RawURLEncoding.DecodeString(second)
	requireOK(t, "decode proof for expiry fixture", err)
	secondDigest := sha256.Sum256(raw)
	_, err = admin.Exec(ctx, `
UPDATE pudelkowo.email_challenges SET issued_at = statement_timestamp() - interval '16 minutes',
    expires_at = statement_timestamp() - interval '1 minute' WHERE token_digest = $1`, secondDigest[:])
	requireOK(t, "expire a distinct proof", err)
	requireIdentityReply(t, complete(app, "password-reset/complete", second, newPassword, ip), 400, "invalid_challenge")
	_, err = admin.Exec(ctx, `ALTER TABLE pudelkowo.sessions ADD CONSTRAINT identity_test_reject_revocation CHECK (revoked_at IS NULL) NOT VALID`)
	requireOK(t, "inject reset revocation failure", err)
	requireIdentityReply(t, complete(app, "password-reset/complete", first, newPassword, ip), 503, "unavailable")
	readIdentity()
	if !passwordcredential.Matches(digest, old) {
		t.Fatal("failed reset committed a credential")
	}
	_, err = admin.Exec(ctx, `ALTER TABLE pudelkowo.sessions DROP CONSTRAINT identity_test_reject_revocation`)
	requireOK(t, "restore session revocation", err)
	freshClient := "192.0.2.13:12345"
	reply := identityPOST(app, "password-reset", freshClient, map[string]string{"email": email})
	requireIdentityReply(t, reply, 202, "")
	outstanding := mailbox.proof(t, email, 4, "reset")
	winner := runRace("password-reset/complete", first, first, newPassword, "competing synthetic reset")
	requireIdentityReply(t, complete(peer, "password-reset/complete", outstanding, "old sibling attempt", secondIP), 400, "invalid_challenge")
	readIdentity()
	if accountID != initialAccount || profileID != initialProfile || !passwordcredential.Matches(digest, winner) || passwordcredential.Matches(digest, old) {
		t.Fatal("reset failed to replace the password for the same account and profile")
	}
	var revoked, pending int
	var unrelatedSessionLive bool
	requireOK(t, "count session revocations and outstanding challenges", pool.QueryRow(ctx, `
SELECT (SELECT count(*) FROM pudelkowo.sessions
    WHERE account_id = $1::uuid AND revoked_at IS NOT NULL AND management_proof_digest IS NULL
      AND management_scope IS NULL AND management_context_version IS NULL AND management_expires_at IS NULL),
    (SELECT count(*) FROM pudelkowo.email_challenges WHERE account_id = $1::uuid AND consumed_at IS NULL),
    EXISTS (SELECT FROM pudelkowo.sessions AS s JOIN pudelkowo.accounts AS a ON a.id = s.account_id
            WHERE a.normalized_email = $2 AND s.revoked_at IS NULL)`, accountID, otherEmail).Scan(&revoked, &pending, &unrelatedSessionLive))
	if revoked != 2 || pending != 0 || !unrelatedSessionLive {
		t.Fatalf("revoked %d sessions, left %d challenges outstanding, unrelated session live = %t", revoked, pending, unrelatedSessionLive)
	}
}

func testIdentityLimits(t *testing.T, ctx context.Context, admin *pgx.Conn, pool *pgxpool.Pool) {
	mailbox := &identityMailbox{box: map[string][]identity.MailMessage{}, fail: true}
	config := identity.Config{QAEnabled: true, PublicBaseURL: identityOrigin + "/app/", AddressLimit: 2, ClientLimit: 3}
	app, peer := identityApps(t, pool, config, mailbox)
	const (
		firstIP  = "192.0.2.41:12345"
		secondIP = "192.0.2.42:12345"
		first    = "rate-one@class.test"
		second   = "rate-two@class.test"
		third    = "rate-three@class.test"
	)
	send := func(app *echo.Echo, route, ip, email string) {
		t.Helper()
		requireIdentityReply(t, identityPOST(app, route, ip, map[string]string{"email": email}), 202, "")
	}
	send(app, "enrollment", firstIP, first)
	if len(mailbox.messages(first)) != 0 {
		t.Fatal("injected delivery failure produced mail")
	}
	send(peer, "enrollment/resend", secondIP, "RATE-ONE@CLASS.TEST")
	mailbox.proof(t, first, 0, "activate")
	send(app, "enrollment", firstIP, first)
	send(peer, "enrollment/resend", secondIP, first)
	if len(mailbox.messages(first)) != 1 {
		t.Fatal("shared address limit allowed an excess delivery")
	}
	send(app, "enrollment", secondIP, second)
	send(peer, "enrollment/resend", secondIP, third)
	if len(mailbox.messages(second)) != 1 || len(mailbox.messages(third)) != 0 {
		t.Fatal("shared client limit failed across unrelated addresses")
	}
	_, err := admin.Exec(ctx, `
UPDATE pudelkowo.access_attempts SET window_started_at = statement_timestamp() - interval '15 minutes'
WHERE purpose = 'enrollment' AND key_digest IN (
    sha256(convert_to('mail:192.0.2.42', 'UTF8')), sha256(convert_to('rate-one@class.test', 'UTF8'))
)`)
	requireOK(t, "advance QA attempt windows", err)
	send(app, "enrollment/resend", secondIP, first)
	mailbox.proof(t, first, 1, "activate")
	send(peer, "enrollment", secondIP, third)
	mailbox.proof(t, third, 0, "activate")
}

func testIdentityConcurrentLimits(t *testing.T, pool *pgxpool.Pool) {
	const recipient = "concurrent@class.test"
	box := &identityMailbox{box: map[string][]identity.MailMessage{}}
	config := identity.Config{
		QAEnabled: true, PublicBaseURL: identityOrigin + "/app/", AddressLimit: 2, ClientLimit: 3,
	}
	app, peer := identityApps(t, pool, config, box)
	start := make(chan struct{})
	out := make(chan identityReply, 8)
	for i := range 8 {
		route, endpoint := "enrollment", app
		if i%2 == 1 {
			route, endpoint = "enrollment/resend", peer
		}
		go func() {
			<-start
			out <- identityPOST(endpoint, route, "192.0.2.61:12345", map[string]string{"email": recipient})
		}()
	}
	close(start)
	for range 8 {
		requireIdentityReply(t, <-out, 202, "")
	}
	if len(box.messages(recipient)) != 2 {
		t.Fatal("parallel requests must issue only the permitted number of messages")
	}

	complete := func(ip, proof string) identityReply {
		return identityPOST(app, "enrollment/activate", ip, map[string]string{
			"challengeProof": proof, "newPassword": "synthetic activation password",
		})
	}
	const client = "192.0.2.62:12345"
	unissued := strings.Repeat("A", 43)
	for range 3 {
		requireIdentityReply(t, complete(client, unissued), 400, "invalid_challenge")
	}
	proof := box.proof(t, recipient, 0, "activate")
	requireIdentityReply(t, complete(client, proof), 429, "throttled")
	requireIdentityReply(t, complete("192.0.2.63:12345", proof), 204, "")
}
