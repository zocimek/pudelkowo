//go:build integration

package integration_test

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"os/exec"
	"strings"
	"testing"
	"testing/fstest"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/testcontainers/testcontainers-go"
	"github.com/testcontainers/testcontainers-go/modules/postgres"

	"github.com/zocimek/pudelkowo/backend/db"
	"github.com/zocimek/pudelkowo/backend/internal/dbmeta"
	"github.com/zocimek/pudelkowo/backend/internal/migration"
)

const individualAccess int64 = 20261209000000

func TestIndividualAccessMigration(t *testing.T) {
	ctx, cancel := context.WithTimeout(t.Context(), 2*time.Minute)
	defer cancel()
	binary := t.TempDir() + "/migrate"
	build := exec.CommandContext(ctx, "go", "build", "-o", binary, "../cmd/migrate")
	if output, err := build.CombinedOutput(); err != nil {
		t.Fatalf("build release operator: %v\n%s", err, output)
	}
	for _, start := range []string{"fresh", "upgrade"} {
		t.Run(start, func(t *testing.T) {
			container, err := postgres.Run(ctx, postgresImage, postgres.WithDatabase(fixtureDB),
				postgres.WithUsername(fixtureUser), postgres.WithPassword(fixturePassword), postgres.BasicWaitStrategies())
			testcontainers.CleanupContainer(t, container)
			requireOK(t, "start PostgreSQL", err)
			dsn, err := container.ConnectionString(ctx, "sslmode=disable")
			requireOK(t, "resolve database", err)
			admin, err := pgx.Connect(ctx, dsn)
			requireOK(t, "connect for bootstrap", err)
			defer func() { requireOK(t, "close bootstrap connection", admin.Close(context.Background())) }()
			bootstrap, err := os.ReadFile("../db/bootstrap/schema.sql")
			requireOK(t, "read production bootstrap", err)
			_, err = admin.Exec(ctx, string(bootstrap))
			requireOK(t, "bootstrap role and schema", err)
			provisionRehearsalLogins(t, ctx, admin)
			migratorDSN := migrationURL(t, dsn, rehearsalMigrator, rehearsalPassword, "access-migrator")
			reader, err := pgx.Connect(ctx, migrationURL(t, dsn, runtimeUser, runtimePassword, "access-runtime"))
			requireOK(t, "connect as runtime", err)
			defer func() { requireOK(t, "close runtime connection", reader.Close(context.Background())) }()
			if start == "upgrade" {
				assertProcess(t, runRehearsalOperator(ctx, binary, migratorDSN, initial), "")
				assertStateAt(t, ctx, admin, []int64{0, initial}, false, false)
				checkIndividualAccessMigrationFailure(t, ctx, admin, binary, migratorDSN)
			}
			assertProcess(t, runRehearsalOperator(ctx, binary, migratorDSN, individualAccess), "")
			assertProcess(t, runRehearsalOperator(ctx, binary, migratorDSN, individualAccess), "")

			checkCompatibility := func() {
				t.Helper()
				generation, revision, err := dbmeta.ReadCompatibility(ctx, reader)
				requireOK(t, "read through the unchanged runtime compatibility query", err)
				if generation != 1 || revision == nil || *revision != individualAccess {
					t.Fatalf("expanded compatibility = generation %d, revision %v", generation, revision)
				}
				var exactHistory, owned bool
				requireOK(t, "check production migration history and ownership", admin.QueryRow(ctx, `
SELECT (SELECT array_agg(version_id ORDER BY id) = ARRAY[0, $1, $2]::bigint[]
          AND bool_and(is_applied) FROM pudelkowo.goose_db_version),
       (SELECT count(*) = 6 AND bool_and(pg_get_userbyid(c.relowner) = 'pudelkowo_owner')
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'pudelkowo' AND c.relname IN
          ('accounts', 'profiles', 'password_credentials', 'email_challenges', 'sessions', 'access_attempts'))`,
					initial, individualAccess).Scan(&exactHistory, &owned))
				if !exactHistory || !owned {
					t.Fatalf("history matches = %t, individual-access tables owned by migrator role = %t", exactHistory, owned)
				}
			}
			checkCompatibility()
			if start == "upgrade" {
				checkIndividualAccessConstraints(t, ctx, reader)
				files, err := fs.Sub(db.Files, "migrations")
				requireOK(t, "read embedded migrations", err)
				config, err := pgx.ParseConfig(migratorDSN)
				requireOK(t, "parse migrator settings", err)
				err = migration.RehearseDown(ctx, *config, files, migration.Revision(initial))
				if err == nil || !strings.Contains(err.Error(), "PostgreSQL SQLSTATE P0001") {
					t.Fatalf("Down returned %v, want explicit irreversible SQLSTATE P0001", err)
				}
				checkCompatibility()
				const firstMigration = "20261208000000_schema_compatibility.sql"
				first, err := fs.ReadFile(files, firstMigration)
				requireOK(t, "read the immutable previous migration", err)
				previousBundle := fstest.MapFS{firstMigration: {Data: first}}
				err = migration.Up(ctx, *config, previousBundle, migration.Revision(initial))
				if err == nil || !strings.Contains(err.Error(), "unknown revisions [20261209000000]") {
					t.Fatalf("previous operator returned %v, want refusal of the newer schema", err)
				}
				checkCompatibility()
				var retained bool
				requireOK(t, "read account and session after refused Down", reader.QueryRow(ctx, `
SELECT EXISTS (
    SELECT FROM pudelkowo.accounts a JOIN pudelkowo.sessions s ON s.account_id = a.id
    WHERE a.normalized_email = 'one@example.test' AND s.revoked_at IS NULL
)`).Scan(&retained))
				if !retained {
					t.Fatal("account or session lost after refusing Down")
				}
			}
		})
	}
}

func checkIndividualAccessMigrationFailure(t *testing.T, ctx context.Context, admin *pgx.Conn, binary, migratorDSN string) {
	t.Helper()
	_, err := admin.Exec(ctx, `
CREATE FUNCTION public.reject_individual_access_history() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.version_id = 20261209000000 THEN
        RAISE EXCEPTION 'injected individual access failure' USING ERRCODE = 'P4147';
    END IF;
    RETURN NEW;
END
$$;
CREATE TRIGGER reject_individual_access_history BEFORE INSERT ON pudelkowo.goose_db_version
    FOR EACH ROW EXECUTE FUNCTION public.reject_individual_access_history();`)
	requireOK(t, "inject failure after individual-access DDL", err)
	assertProcess(t, runRehearsalOperator(ctx, binary, migratorDSN, individualAccess), "PostgreSQL SQLSTATE P4147")
	assertStateAt(t, ctx, admin, []int64{0, initial}, false, false)
	_, err = admin.Exec(ctx, "DROP TRIGGER reject_individual_access_history ON pudelkowo.goose_db_version")
	requireOK(t, "remove the transient history failure before retry", err)
}

func checkIndividualAccessConstraints(t *testing.T, ctx context.Context, runtime *pgx.Conn) {
	t.Helper()
	const (
		accountA = "10000000-0000-4000-8000-000000000001"
		accountB = "10000000-0000-4000-8000-000000000002"
		profileA = "20000000-0000-4000-8000-000000000001"
		profileB = "20000000-0000-4000-8000-000000000002"
		sessionA = "30000000-0000-4000-8000-000000000001"
		sessionB = "30000000-0000-4000-8000-000000000002"
	)
	exec := func(statement string, args ...any) {
		t.Helper()
		_, err := runtime.Exec(ctx, statement, args...)
		requireOK(t, fmt.Sprintf("write as runtime: %s (%v)", statement, args), err)
	}
	reject := func(code, statement string, args ...any) {
		t.Helper()
		_, err := runtime.Exec(ctx, statement, args...)
		var failure *pgconn.PgError
		if !errors.As(err, &failure) || failure.Code != code {
			t.Fatalf("%s returned %v, want SQLSTATE %s", statement, err, code)
		}
	}
	const addAccount = "INSERT INTO pudelkowo.accounts (id, normalized_email, verified_at) VALUES ($1, $2, now())"
	exec(addAccount, accountA, "one@example.test")
	reject("23505", addAccount, accountB, "one@example.test")
	reject("23514", addAccount, accountB, "One@example.test")
	reject("23514", "INSERT INTO pudelkowo.accounts (id, kind, normalized_email) VALUES ($1, 'family', 'two@example.test')", accountB)
	// The database bounds the normalized value independently of the QA email parser.
	longest := strings.Repeat("x", 64) + "@" + strings.Repeat("x", 63) + "." +
		strings.Repeat("x", 63) + "." + strings.Repeat("x", 56) + ".test"
	for _, address := range []string{"", "two @example.test", "two\x07@example.test", longest + "x"} {
		reject("23514", addAccount, accountB, address)
	}
	exec(addAccount, accountB, "two@example.test")
	exec(addAccount, "10000000-0000-4000-8000-000000000003", "x")
	exec(addAccount, "10000000-0000-4000-8000-000000000004", longest)

	const addCredential = "INSERT INTO pudelkowo.password_credentials VALUES ($1, 'fixture-adaptive-digest')"
	exec(addCredential, accountA)
	reject("23505", addCredential, accountA)
	reject("23514", "INSERT INTO pudelkowo.password_credentials VALUES ($1, '')", accountB)
	exec("INSERT INTO pudelkowo.password_credentials VALUES ($1, 'x')", accountB)

	const addProfile = "INSERT INTO pudelkowo.profiles (id, account_id) VALUES ($1, $2)"
	exec(addProfile, profileA, accountA)
	reject("23505", addProfile, profileB, accountA)
	exec(addProfile, profileB, accountB)

	const addChallenge = `
INSERT INTO pudelkowo.email_challenges (token_digest, purpose, account_id, issued_at, expires_at)
VALUES (decode(repeat($1, 32), 'hex'), $2, $3, now(), now() + interval '10 minutes')`
	exec(addChallenge, "a1", "enrollment", accountA)
	reject("23505", addChallenge, "a1", "password_reset", accountB)
	reject("23514", addChallenge, "b2", "login", accountA)
	exec(addChallenge, "b2", "password_reset", accountB)
	const challengeBoundary = `
INSERT INTO pudelkowo.email_challenges (token_digest, purpose, account_id, issued_at, expires_at)
VALUES (decode(repeat('a3', $1), 'hex'), 'enrollment', $2, now(), now() + $3::interval)`
	reject("23514", challengeBoundary, 31, accountA, "1 microsecond")
	reject("23514", challengeBoundary, 33, accountA, "1 microsecond")
	reject("23514", challengeBoundary, 32, accountA, "0 microseconds")
	exec(challengeBoundary, 32, accountA, "1 microsecond")
	const consumeChallenge = `
UPDATE pudelkowo.email_challenges SET consumed_at = issued_at + $1::interval
WHERE token_digest = decode(repeat('a3', 32), 'hex')`
	reject("23514", consumeChallenge, "-1 microsecond")
	exec(consumeChallenge, "0 microseconds")

	const addSession = `
INSERT INTO pudelkowo.sessions (id, cookie_digest, account_id, profile_id, issued_at, expires_at, last_activity_at)
VALUES ($1, decode(repeat($2, 32), 'hex'), $3, $4, now(), now() + interval '8 hours', now())`
	exec(addSession, sessionA, "c1", accountA, profileA)
	reject("23503", addSession, sessionB, "c2", accountB, profileA)
	reject("23505", addSession, sessionB, "c1", accountB, profileB)
	exec(addSession, sessionB, "c2", accountB, profileB)
	const sessionBoundary = `
INSERT INTO pudelkowo.sessions (id, cookie_digest, account_id, profile_id, issued_at, expires_at, last_activity_at)
VALUES ('30000000-0000-4000-8000-000000000003', decode(repeat('c3', $1), 'hex'), $2, $3,
    now(), now() + $4::interval, now())`
	reject("23514", sessionBoundary, 31, accountB, profileB, "1 microsecond")
	reject("23514", sessionBoundary, 33, accountB, profileB, "1 microsecond")
	reject("23514", sessionBoundary, 32, accountB, profileB, "0 microseconds")
	exec(sessionBoundary, 32, accountB, profileB, "1 microsecond")

	const activityBeforeExpiry = "UPDATE pudelkowo.sessions SET last_activity_at = expires_at + $1::interval WHERE id = $2"
	reject("23514", activityBeforeExpiry, "0 microseconds", sessionB)
	reject("23514", "UPDATE pudelkowo.sessions SET last_activity_at = issued_at - interval '1 microsecond' WHERE id = $1", sessionB)
	exec(activityBeforeExpiry, "-1 microsecond", sessionB)

	const signalAtActivity = "UPDATE pudelkowo.sessions SET last_signal_at = last_activity_at + $1::interval WHERE id = $2"
	reject("23514", signalAtActivity, "1 microsecond", sessionB)
	reject("23514", "UPDATE pudelkowo.sessions SET last_signal_at = issued_at - interval '1 microsecond' WHERE id = $1", sessionB)
	exec(signalAtActivity, "0 microseconds", sessionB)
	const revokeAtIssuance = "UPDATE pudelkowo.sessions SET revoked_at = issued_at + $1::interval WHERE id = $2"
	reject("23514", revokeAtIssuance, "-1 microsecond", sessionB)
	exec(revokeAtIssuance, "0 microseconds", sessionB)
	reject("23514", "UPDATE pudelkowo.sessions SET context_version = 0 WHERE id = $1", sessionA)
	reject("23514", "UPDATE pudelkowo.sessions SET management_scope = 'account-security' WHERE id = $1", sessionA)
	exec(`
UPDATE pudelkowo.sessions SET management_proof_digest = decode(repeat('e1', 32), 'hex'),
    management_scope = 'account-security', management_context_version = context_version,
    management_expires_at = now() + interval '5 minutes'
WHERE id = $1`, sessionA)
	reject("23514", "UPDATE pudelkowo.sessions SET management_scope = 'profile-picker' WHERE id = $1", sessionA)
	const proofDigest = "UPDATE pudelkowo.sessions SET management_proof_digest = decode(repeat('e2', $1), 'hex') WHERE id = $2"
	reject("23514", proofDigest, 31, sessionA)
	reject("23514", proofDigest, 33, sessionA)
	exec(proofDigest, 32, sessionA)
	const proofDeadline = "UPDATE pudelkowo.sessions SET management_expires_at = issued_at + $1::interval WHERE id = $2"
	reject("23514", proofDeadline, "0 microseconds", sessionA)
	exec(proofDeadline, "1 microsecond", sessionA)
	reject("23514", "UPDATE pudelkowo.sessions SET context_version = 2 WHERE id = $1", sessionA)
	reject("23514", "UPDATE pudelkowo.sessions SET revoked_at = now() WHERE id = $1", sessionA)
	exec(`
UPDATE pudelkowo.sessions SET context_version = 2, management_proof_digest = NULL,
    management_scope = NULL, management_context_version = NULL, management_expires_at = NULL
WHERE id = $1`, sessionA)

	const addAttempt = `
INSERT INTO pudelkowo.access_attempts (purpose, dimension, key_digest, window_started_at, attempt_count)
VALUES ($1, $2, decode(repeat('f1', 32), 'hex'), now(), 1)`
	allowedDimensions := map[string][]string{
		"enrollment":            {"address", "client"},
		"password_reset":        {"address", "client"},
		"login":                 {"account", "client"},
		"password_confirmation": {"account", "session"},
	}
	for purpose, allowed := range allowedDimensions {
		t.Run("attempt dimensions for "+purpose, func(t *testing.T) {
			for _, dimension := range []string{"address", "client", "account", "session", "unknown"} {
				_, err := runtime.Exec(ctx, addAttempt, purpose, dimension)
				if dimension == allowed[0] || dimension == allowed[1] {
					requireOK(t, "store permitted "+dimension+" attempt", err)
				} else {
					var pgErr *pgconn.PgError
					if !errors.As(err, &pgErr) || pgErr.Code != "23514" {
						t.Errorf("dimension %s: got %v, want CHECK violation", dimension, err)
					}
				}
			}
		})
	}
	reject("23505", addAttempt, "enrollment", "address")
	reject("23514", addAttempt, "unknown", "client")
	const attemptBoundary = `
INSERT INTO pudelkowo.access_attempts (purpose, dimension, key_digest, window_started_at, attempt_count, blocked_until)
VALUES ('enrollment', 'address', decode(repeat('f2', $1), 'hex'), now(), $2, now() + $3::interval)`
	reject("23514", attemptBoundary, 31, 1, "1 microsecond")
	reject("23514", attemptBoundary, 33, 1, "1 microsecond")
	reject("23514", attemptBoundary, 32, 0, "1 microsecond")
	reject("23514", attemptBoundary, 32, 1, "0 microseconds")
	exec(attemptBoundary, 32, 1, "1 microsecond")
	reject("42501", "UPDATE pudelkowo.sessions SET issued_at = now() WHERE id = $1", sessionA)
	reject("42501", "UPDATE pudelkowo.sessions SET account_id = $1 WHERE id = $2", accountB, sessionA)
	reject("42501", "ALTER TABLE pudelkowo.accounts ADD COLUMN forbidden text")
	reject("42501", "DELETE FROM pudelkowo.schema_compatibility")
}
