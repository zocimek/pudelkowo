//go:build integration

package integration_test

import (
	"context"
	"errors"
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
    WHERE a.normalized_email = 'one@example.invalid' AND s.revoked_at IS NULL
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
		requireOK(t, "write as runtime", err)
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
	exec(addAccount, accountA, "one@example.invalid")
	reject("23505", addAccount, accountB, "one@example.invalid")
	reject("23514", addAccount, accountB, "One@example.invalid")
	exec(addAccount, accountB, "two@example.invalid")

	const addCredential = "INSERT INTO pudelkowo.password_credentials VALUES ($1, 'fixture-adaptive-digest')"
	exec(addCredential, accountA)
	reject("23505", addCredential, accountA)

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

	const addSession = `
INSERT INTO pudelkowo.sessions (id, cookie_digest, account_id, profile_id, issued_at, expires_at, last_activity_at)
VALUES ($1, decode(repeat($2, 32), 'hex'), $3, $4, now(), now() + interval '8 hours', now())`
	exec(addSession, sessionA, "c1", accountA, profileA)
	reject("23503", addSession, sessionB, "c2", accountB, profileA)
	reject("23505", addSession, sessionB, "c1", accountB, profileB)
	exec(addSession, sessionB, "c2", accountB, profileB)
	reject("23514", "UPDATE pudelkowo.sessions SET management_scope = 'account-security' WHERE id = $1", sessionA)
	exec(`
UPDATE pudelkowo.sessions SET management_proof_digest = decode(repeat('e1', 32), 'hex'),
    management_scope = 'account-security', management_context_version = context_version,
    management_expires_at = now() + interval '5 minutes'
WHERE id = $1`, sessionA)
	reject("23514", "UPDATE pudelkowo.sessions SET context_version = 2 WHERE id = $1", sessionA)
	reject("23514", "UPDATE pudelkowo.sessions SET revoked_at = now() WHERE id = $1", sessionA)
	exec(`
UPDATE pudelkowo.sessions SET context_version = 2, management_proof_digest = NULL,
    management_scope = NULL, management_context_version = NULL, management_expires_at = NULL
WHERE id = $1`, sessionA)

	const addAttempt = `
INSERT INTO pudelkowo.access_attempts (purpose, dimension, key_digest, window_started_at, attempt_count)
VALUES ($1, $2, decode(repeat('f1', 32), 'hex'), now(), 1)`
	exec(addAttempt, "enrollment", "address")
	reject("23505", addAttempt, "enrollment", "address")
	reject("23514", addAttempt, "enrollment", "session")
	exec(addAttempt, "password_reset", "address")
	reject("42501", "UPDATE pudelkowo.sessions SET issued_at = now() WHERE id = $1", sessionA)
	reject("42501", "UPDATE pudelkowo.sessions SET account_id = $1 WHERE id = $2", accountB, sessionA)
	reject("42501", "ALTER TABLE pudelkowo.accounts ADD COLUMN forbidden text")
	reject("42501", "DELETE FROM pudelkowo.schema_compatibility")
}
