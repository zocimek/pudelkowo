//go:build integration

package integration_test

import (
	"encoding/hex"
	"encoding/json"
	"errors"
	"io/fs"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/zocimek/pudelkowo/backend/db"
	"github.com/zocimek/pudelkowo/backend/internal/dbmeta"
	"github.com/zocimek/pudelkowo/backend/internal/identity"
	access "github.com/zocimek/pudelkowo/backend/internal/individualaccess/generated"
	"github.com/zocimek/pudelkowo/backend/internal/migration"
	"github.com/zocimek/pudelkowo/backend/internal/passwordcredential"
)

const (
	familyAccess          = 20261209000100
	familyAccountSecurity = 20261209000200
)

func TestFamilyAccessUpgrade(t *testing.T) {
	f := newAccessSessionFixture(t)
	const email = "individual@upgrade.test"
	const client = "192.0.2.21"
	account, profile := f.account(t, email)
	login := f.login(t, client, email, false, true, nil)
	prior := f.request("/session", "", client, login, nil)
	accessSessionStatus(t, prior, 200, "")
	priorTimes := f.times(t, login)

	mailbox := &identityMailbox{box: map[string][]identity.MailMessage{}}
	config := identity.Config{QAEnabled: true, PublicBaseURL: identityOrigin + "/app/"}
	app, _ := identityApps(t, f.pool, config, mailbox)
	const pending = "pending@upgrade.test"
	requireIdentityReply(t, identityPOST(app, "enrollment", client+":1234", map[string]string{"email": pending}), 202, "")
	proof := mailbox.proof(t, pending, 0, "activate")

	migratorDSN := migrationURL(t, f.admin.Config().ConnString(), rehearsalMigrator, rehearsalPassword, "family-migrator")
	migrator, err := pgx.ParseConfig(migratorDSN)
	requireOK(t, "parse migrator settings", err)
	files, err := fs.Sub(db.Files, "migrations")
	requireOK(t, "read production migrations", err)
	requireOK(t, "upgrade populated generation 1", migration.Up(f.ctx, *migrator, files, migration.Revision(familyAccess)))
	requireOK(t, "apply family account-security expansion", migration.Up(f.ctx, *migrator, files, migration.Revision(familyAccountSecurity)))
	requireOK(t, "repeat migration", migration.Up(f.ctx, *migrator, files, migration.Revision(familyAccountSecurity)))
	generation, revision, err := dbmeta.ReadCompatibility(f.ctx, f.pool)
	requireOK(t, "read through original compatibility query", err)
	if generation != 1 || revision == nil || *revision != familyAccountSecurity {
		t.Fatalf("unexpected generation %d or revision %v", generation, revision)
	}

	after := f.request("/session", "", client, login, nil)
	accessSessionStatus(t, after, 200, "")
	if prior.Body.String() != after.Body.String() || after.Header().Get("Set-Cookie") != "" {
		t.Fatalf("existing cookie context changed: %s", after.Body)
	}
	afterTimes := f.times(t, login)
	if priorTimes.issued != afterTimes.issued || priorTimes.expires != afterTimes.expires || priorTimes.last != afterTimes.last ||
		priorTimes.proofExpires == nil || afterTimes.proofExpires == nil || *priorTimes.proofExpires != *afterTimes.proofExpires {
		t.Fatalf("upgrade changed the individual session's deadlines: %v vs %v", priorTimes, afterTimes)
	}

	requireIdentityReply(t, identityPOST(app, "enrollment/activate", client+":1234", map[string]string{
		"challengeProof": proof, "newPassword": "Individual post-upgrade passphrase",
	}), 204, "")
	var oldActivationWorks bool
	err = f.pool.QueryRow(f.ctx, `
SELECT a.kind = 'individual' AND p.account_kind = 'individual' AND p.alias IS NULL
FROM pudelkowo.accounts a JOIN pudelkowo.profiles p ON a.id = p.account_id
JOIN pudelkowo.password_credentials c ON c.account_id = a.id
WHERE a.normalized_email = $1 AND a.verified_at IS NOT NULL`, pending).Scan(&oldActivationWorks)
	requireOK(t, "inspect activated individual", err)
	if !oldActivationWorks {
		t.Fatal("original activation did not create an individual with its own profile")
	}

	accessSessionStatus(t, f.request("/session/activity", "", client, login, nil), 204, "")
	fresh := f.login(t, client, email, false, false, login)
	if fresh.Session.AccountId != account || fresh.Session.ProfileId == nil || *fresh.Session.ProfileId != profile ||
		fresh.Session.SessionInstanceId == login.Session.SessionInstanceId {
		t.Fatalf("original login failed to rotate while retaining the individual profile: %+v", fresh.Session)
	}
	accessSessionStatus(t, f.request("/session", "", client, login, nil), 401, "session_required")

	checkFamilyConstraints(t, f, account, profile)
	t.Run("original account security and reset", func(t *testing.T) {
		const otherEmail = "other@upgrade.test"
		f.account(t, otherEmail)
		foreign := f.login(t, client, otherEmail, false, false, nil)
		other := f.login(t, client, email, true, true, nil)

		password := accessSessionBody(t, map[string]string{"currentPassword": sessionQAPassword})
		confirmed := f.request("/session/management-proof", password, client, fresh, nil)
		accessSessionStatus(t, confirmed, 200, "")
		var security access.ManagementProof
		requireOK(t, "decode original confirmation proof", json.Unmarshal(confirmed.Body.Bytes(), &security))
		if security.Scope != access.AccountSecurity || security.Proof == "" || !security.ExpiresAt.Equal(f.clock().Add(5*time.Minute)) {
			t.Fatalf("unexpected original account confirmation result: %+v", security)
		}
		fresh.ManagementProof = &security
		revoked := f.request("/session/revoke-others", password, client, fresh, nil)
		accessSessionStatus(t, revoked, 204, "")
		if revoked.Header().Get("Set-Cookie") != "" {
			t.Fatal("original revoke-others replaced the current cookie")
		}
		accessSessionStatus(t, f.request("/session", "", client, fresh, nil), 200, "")
		accessSessionStatus(t, f.request("/session", "", client, other, nil), 401, "session_required")
		if times := f.times(t, other); times.revoked == nil || times.proofExpires != nil {
			t.Fatal("original revoke-others did not clear the other device proof")
		}
		accessSessionStatus(t, f.request("/session", "", client, foreign, nil), 200, "")

		const newPassword = "Post-upgrade reset passphrase"
		requireIdentityReply(t, identityPOST(app, "password-reset", client+":1234", map[string]string{"email": email}), 202, "")
		resetProof := mailbox.proof(t, email, 0, "reset")
		currentPeer := f.login(t, client, email, false, true, nil)
		payload := map[string]string{"challengeProof": resetProof, "newPassword": newPassword}
		requireIdentityReply(t, identityPOST(app, "password-reset/complete", client+":1234", payload), 204, "")
		requireIdentityReply(t, identityPOST(app, "password-reset/complete", client+":1234", payload), 400, "invalid_challenge")
		for _, session := range []*accessSessionLogin{fresh, currentPeer} {
			accessSessionStatus(t, f.request("/session", "", client, session, nil), 401, "session_required")
			if times := f.times(t, session); times.revoked == nil || times.proofExpires != nil {
				t.Fatal("original reset did not revoke the session and clear its proof")
			}
		}
		var digest string
		requireOK(t, "read the reset individual credential", f.pool.QueryRow(f.ctx,
			"SELECT password_digest FROM pudelkowo.password_credentials WHERE account_id = $1", account).Scan(&digest))
		if !passwordcredential.Matches(digest, newPassword) || passwordcredential.Matches(digest, sessionQAPassword) {
			t.Fatal("original reset did not replace the password")
		}
		accessSessionStatus(t, f.request("/session", "", client, foreign, nil), 200, "")
	})
}

func checkFamilyConstraints(t *testing.T, f *accessSessionFixture, individual, individualProfile uuid.UUID) {
	t.Helper()
	exec := func(statement string, args ...any) {
		t.Helper()
		_, err := f.pool.Exec(f.ctx, statement, args...)
		requireOK(t, "write as runtime", err)
	}
	reject := func(code, statement string, args ...any) {
		t.Helper()
		_, err := f.pool.Exec(f.ctx, statement, args...)
		var failure *pgconn.PgError
		if !errors.As(err, &failure) || failure.Code != code {
			t.Fatalf("%s returned %v, want SQLSTATE %s", statement, err, code)
		}
	}

	accountA, accountB, nonFixture := uuid.New(), uuid.New(), uuid.New()
	exec(`INSERT INTO pudelkowo.accounts (id, normalized_email)
VALUES ($1, 'manager@alpha.test'), ($2, 'manager@beta.test'), ($3, 'manager@example.invalid')`, accountA, accountB, nonFixture)
	const grant = "INSERT INTO pudelkowo.synthetic_family_authorizations (account_id) VALUES ($1), ($2)"
	const activate = "UPDATE pudelkowo.accounts SET kind = 'family', verified_at = now() WHERE id = $1"
	reject("23503", activate, accountA)
	reject("42501", grant, accountA, accountB)
	_, err := f.admin.Exec(f.ctx, grant, accountA, accountB)
	requireOK(t, "provision grants as fixture operator", err)
	_, err = f.admin.Exec(f.ctx, "INSERT INTO pudelkowo.synthetic_family_authorizations (account_id) VALUES ($1)", nonFixture)
	requireOK(t, "seed invalid mailbox control", err)
	reject("23514", activate, nonFixture)
	reject("23514", activate, individual)
	reject("42501", "UPDATE pudelkowo.synthetic_family_authorizations SET revoked_at = now() WHERE account_id = $1", accountA)
	reject("42501", "DELETE FROM pudelkowo.synthetic_family_authorizations WHERE account_id = $1", accountA)
	reject("23514", "UPDATE pudelkowo.accounts SET kind = 'family' WHERE id = $1", accountA)
	exec(activate, accountA)
	exec(activate, accountB)
	reject("23514", "UPDATE pudelkowo.accounts SET kind = 'individual' WHERE id = $1", accountA)

	var count int
	requireOK(t, "inspect initial empty family", f.pool.QueryRow(f.ctx,
		"SELECT count(*) FROM pudelkowo.profiles WHERE account_id = $1", accountA).Scan(&count))
	if count != 0 {
		t.Fatal("initial family picker has a profile")
	}

	const addProfile = "INSERT INTO pudelkowo.profiles (id, account_id, account_kind, alias, creation_key) VALUES ($1, $2, 'family', $3, $4)"
	createKey, profileA, siblingA, profileB := uuid.New(), uuid.New(), uuid.New(), uuid.New()
	reject("23503", addProfile, profileA, individual, "Alias", createKey)
	reject("23514", addProfile, profileA, accountA, "Alias", nil)
	reject("23514", addProfile, profileA, accountA, " ", createKey)
	reject("23514", addProfile, profileA, accountA, " Alias", createKey)
	reject("23514", addProfile, profileA, accountA, strings.Repeat("😀", 41), createKey)
	reject("23514", addProfile, profileA, accountA, "new\nline", createKey)
	reject("23505", "INSERT INTO pudelkowo.profiles (id, account_id) VALUES ($1, $2)", profileA, individual)
	reject("23503", "INSERT INTO pudelkowo.profiles (id, account_id) VALUES ($1, $2)", profileA, accountA)
	exec(addProfile, profileA, accountA, "Wiewiórka", createKey)
	reject("23505", addProfile, siblingA, accountA, "Different", createKey)
	exec(addProfile, siblingA, accountA, "Żółw", uuid.New())
	exec(addProfile, profileB, accountB, "Żółw", createKey)

	const addSession = `
INSERT INTO pudelkowo.sessions (id, cookie_digest, account_id, account_kind, profile_id, issued_at, expires_at, last_activity_at)
VALUES ($1, decode($2, 'hex'), $3, $4, $5, now(), now() + interval '8 hours', now())`
	session := uuid.New()
	digest := sessionFixtureDigest("family-fixture-cookie")
	reject("23514", addSession, session, digest, individual, "individual", nil)
	reject("23503", addSession, session, digest, accountA, "individual", profileA)
	reject("23503", addSession, session, digest, accountA, "family", individualProfile)
	reject("23503", addSession, session, digest, accountA, "family", profileB)
	exec(addSession, session, digest, accountA, "family", nil)

	const issueProof = `
UPDATE pudelkowo.sessions SET management_proof_digest = decode($2, 'hex'),
    management_scope = $3, management_context_version = context_version,
    management_expires_at = now() + interval '5 minutes'
WHERE id = $1`
	proofDigest := hex.EncodeToString(make([]byte, 32))
	exec(issueProof, session, proofDigest, "account-security")
	reject("23514", "UPDATE pudelkowo.sessions SET profile_id = $2 WHERE id = $1", session, profileA)
	exec(issueProof, session, proofDigest, "profile-picker")
	reject("23514", "UPDATE pudelkowo.sessions SET context_version = 2 WHERE id = $1", session)
	reject("23514", "UPDATE pudelkowo.sessions SET profile_id = $2 WHERE id = $1", session, profileA)
	const selectProfile = `
UPDATE pudelkowo.sessions SET profile_id = $2, context_version = context_version + 1,
    management_proof_digest = NULL, management_scope = NULL, management_context_version = NULL,
    management_expires_at = NULL
WHERE id = $1`
	reject("23503", selectProfile, session, profileB)
	var selected, retainedProof bool
	var version int64
	requireOK(t, "inspect state after rejected transition", f.pool.QueryRow(f.ctx, `
SELECT profile_id IS NOT NULL, context_version, management_proof_digest IS NOT NULL
FROM pudelkowo.sessions WHERE id = $1`, session).Scan(&selected, &version, &retainedProof))
	if selected || version != 1 || !retainedProof {
		t.Fatal("failed selection mutated the picker")
	}
	exec(selectProfile, session, profileA)
	reject("23514", issueProof, session, proofDigest, "profile-picker")
	reject("23514", issueProof, session, proofDigest, "account-security")
	requireOK(t, "inspect selected context", f.pool.QueryRow(f.ctx, `
SELECT profile_id = $2, context_version, management_proof_digest IS NOT NULL
FROM pudelkowo.sessions WHERE id = $1`, session, profileA).Scan(&selected, &version, &retainedProof))
	if !selected || version != 2 || retainedProof {
		t.Fatal("selection did not store learner and increment version while clearing proof")
	}
	reject("42501", "UPDATE pudelkowo.profiles SET alias = 'Changed' WHERE id = $1", profileA)
	reject("42501", "UPDATE pudelkowo.sessions SET account_kind = 'individual' WHERE id = $1", session)

	familyCookie := f.request("/session", "", "192.0.2.22", nil, map[string]string{"Cookie": "__Host-session=family-fixture-cookie"})
	accessSessionStatus(t, familyCookie, 401, "session_required")
	var problem map[string]string
	requireOK(t, "decode old client's family denial", json.Unmarshal(familyCookie.Body.Bytes(), &problem))
	if len(problem) != 1 {
		t.Fatal("original discovery revealed family metadata")
	}
	exec(`
UPDATE pudelkowo.sessions SET profile_id = NULL, context_version = context_version + 1,
    management_proof_digest = decode($2, 'hex'), management_scope = 'account-security',
    management_context_version = context_version + 1, management_expires_at = now() + interval '5 minutes'
WHERE id = $1`, session, proofDigest)
	var scope string
	requireOK(t, "verify family account-security transition", f.pool.QueryRow(f.ctx, `
SELECT profile_id IS NOT NULL, context_version, management_scope
FROM pudelkowo.sessions WHERE id = $1`, session).Scan(&selected, &version, &scope))
	if selected || version != 3 || scope != "account-security" {
		t.Fatal("family account-security confirmation did not leave the learner and rebind proof")
	}
}
