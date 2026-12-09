//go:build integration

package integration_test

import (
	"context"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"net/url"
	"os"
	"os/exec"
	"slices"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/testcontainers/testcontainers-go"
	"github.com/testcontainers/testcontainers-go/modules/postgres"

	"github.com/zocimek/pudelkowo/backend/db"
	"github.com/zocimek/pudelkowo/backend/internal/migration"
)

const (
	initial   int64 = 20261208000000
	fixture   int64 = 20261208000100
	expansion int64 = 20261208000200
)

func migrationURL(t *testing.T, dsn, user, password, name string) string {
	t.Helper()
	address, err := url.Parse(dsn)
	requireOK(t, "parse test database URL", err)
	address.User = url.UserPassword(user, password)
	query := address.Query()
	query.Set("application_name", name)
	address.RawQuery = query.Encode()
	return address.String()
}

func assertStateAt(t *testing.T, ctx context.Context, conn *pgx.Conn, expected []int64, fixture, expanded bool) {
	t.Helper()
	assertHistoryAndObjects(t, ctx, conn, expected, fixture)
	var generation int
	var tableExists, columnExists bool
	requireOK(t, "inspect schema state", conn.QueryRow(ctx, `
SELECT (SELECT generation FROM pudelkowo.schema_compatibility),
       to_regclass('rehearsal.sentinel') IS NOT NULL,
       EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'rehearsal' AND table_name = 'sentinel'
                 AND column_name = 'annotation' AND data_type = 'text' AND is_nullable = 'YES')`).Scan(&generation, &tableExists, &columnExists))
	if generation != 1 || tableExists != fixture || columnExists != expanded {
		t.Fatalf("schema = (%d, %t, %t), want (1, %t, %t)", generation, tableExists, columnExists, fixture, expanded)
	}
}

func assertHistoryAndObjects(t *testing.T, ctx context.Context, conn *pgx.Conn, expected []int64, fixture bool) {
	t.Helper()
	var actual []int64
	var applied bool
	requireOK(t, "read applied history", conn.QueryRow(ctx, `
SELECT array_agg(version_id ORDER BY id), bool_and(is_applied)
FROM pudelkowo.goose_db_version`).Scan(&actual, &applied))
	if !slices.Equal(actual, expected) || !applied {
		t.Fatalf("history = %v (all applied: %t), want %v", actual, applied, expected)
	}
	var objects []string
	var owned bool
	requireOK(t, "inspect physical object inventory", conn.QueryRow(ctx, `
SELECT array_agg(n.nspname || '.' || c.relname ORDER BY n.nspname, c.relname),
       bool_and(pg_get_userbyid(c.relowner) = 'pudelkowo_owner')
FROM pg_class AS c JOIN pg_namespace AS n ON n.oid = c.relnamespace
WHERE n.nspname IN ('pudelkowo', 'rehearsal') AND c.relkind IN ('r', 'S', 'v', 'm', 'f')`).Scan(&objects, &owned))
	expectedObjects := []string{"pudelkowo.goose_db_version", "pudelkowo.goose_db_version_id_seq", "pudelkowo.schema_compatibility"}
	if fixture {
		expectedObjects = append(expectedObjects, "rehearsal.sentinel")
	}
	if !slices.Equal(objects, expectedObjects) || !owned {
		t.Fatalf("database objects = %v (owned by pudelkowo_owner: %t), want %v", objects, owned, expectedObjects)
	}
}

func assertRoleDenials(t *testing.T, ctx context.Context, reader *pgx.Conn) {
	t.Helper()
	for _, query := range []string{
		"SET ROLE pudelkowo_owner",
		"CREATE SCHEMA permanent",
		"CREATE TABLE public.permanent (id integer)",
		"CREATE TABLE pudelkowo.permanent (id integer)",
		"CREATE TABLE rehearsal.permanent (id integer)",
		"ALTER TABLE rehearsal.sentinel ADD COLUMN forbidden integer",
		"INSERT INTO rehearsal.sentinel (id, value) VALUES (9, 'forbidden')",
		"UPDATE rehearsal.sentinel SET value = 'forbidden'",
		"DELETE FROM rehearsal.sentinel",
		"TRUNCATE rehearsal.sentinel",
		"UPDATE pudelkowo.schema_compatibility SET generation = 9",
		"DELETE FROM pudelkowo.goose_db_version WHERE version_id = 0",
	} {
		_, err := reader.Exec(ctx, query)
		var denied *pgconn.PgError
		if !errors.As(err, &denied) || denied.Code != "42501" {
			t.Errorf("%s returned %v, want insufficient privilege", query, err)
		}
	}
	_, err := reader.Exec(ctx, "CREATE TEMP TABLE permitted (id integer)")
	requireOK(t, "create a temporary table as runtime", err)
}

func TestMigrationOperatorProcess(t *testing.T) {
	bundle := os.Getenv("FIXTURE_MIGRATION_BUNDLE")
	if bundle == "" {
		return
	}
	config, err := pgx.ParseConfig(os.Getenv("MIGRATOR_DATABASE_URL"))
	requireOK(t, "parse fixture operator connection", err)
	target, err := strconv.ParseInt(os.Getenv("FIXTURE_MIGRATION_TARGET"), 10, 64)
	requireOK(t, "parse fixture operator target", err)
	requireOK(t, "apply rehearsal bundle", migration.Up(t.Context(), *config, os.DirFS(bundle), migration.Revision(target)))
}

func TestOperatorSerializesReleaseProcesses(t *testing.T) {
	ctx, cancel := context.WithTimeout(t.Context(), 2*time.Minute)
	defer cancel()
	container, err := postgres.Run(ctx, postgresImage, postgres.WithDatabase(fixtureDB),
		postgres.WithUsername(fixtureUser), postgres.WithPassword(fixturePassword), postgres.BasicWaitStrategies())
	testcontainers.CleanupContainer(t, container)
	requireOK(t, "start contention PostgreSQL", err)
	dsn, err := container.ConnectionString(ctx, "sslmode=disable")
	requireOK(t, "resolve contention database", err)
	admin, err := pgx.Connect(ctx, dsn)
	requireOK(t, "connect for contention setup", err)
	t.Cleanup(func() { requireOK(t, "close setup connection", admin.Close(context.Background())) })
	execSQL := func(statement string) {
		t.Helper()
		_, err := admin.Exec(ctx, statement)
		requireOK(t, statement, err)
	}
	schema, err := os.ReadFile("../db/bootstrap/schema.sql")
	requireOK(t, "read role bootstrap", err)
	execSQL(string(schema))
	execSQL("CREATE ROLE race_migrator LOGIN PASSWORD 'race-fixture-only'")
	execSQL("GRANT pudelkowo_owner TO race_migrator WITH INHERIT FALSE")
	execSQL("ALTER ROLE race_migrator SET log_statement = 'all'")
	fixtureSchema, err := os.ReadFile("../db/testdata/bootstrap/schema.sql")
	requireOK(t, "read fixture bootstrap", err)

	older := t.TempDir()
	newer := t.TempDir()
	production, err := fs.Sub(db.Files, "migrations")
	requireOK(t, "read production migrations", err)
	for _, dir := range []string{older, newer} {
		requireOK(t, "copy exact production stream", os.CopyFS(dir, production))
	}
	execSQL(`CREATE FUNCTION public.hold_fixture_migration() RETURNS event_trigger LANGUAGE plpgsql AS $$
	BEGIN
		IF current_query() LIKE '%CREATE TABLE pudelkowo.schema_compatibility%' THEN
			PERFORM pg_advisory_xact_lock(41474);
		END IF;
	END
	$$;
	CREATE EVENT TRIGGER hold_fixture_migration ON ddl_command_start
	WHEN TAG IN ('CREATE TABLE') EXECUTE FUNCTION public.hold_fixture_migration()`)
	requireOK(t, "append next-revision fixtures to newer bundle", os.CopyFS(newer, os.DirFS("../db/testdata/migrations")))

	start := func(name, bundle string, target int64) <-chan processResult {
		return startOperator(t, ctx, migrationURL(t, dsn, "race_migrator", "race-fixture-only", name), bundle, target)
	}

	for _, newerFirst := range []bool{false, true} {
		name := "older-first"
		firstBundle, secondBundle := older, newer
		firstTarget, secondTarget := initial, expansion
		if newerFirst {
			name = "newer-first"
			firstBundle, secondBundle = newer, older
			firstTarget, secondTarget = expansion, initial
		}
		t.Run(name, func(t *testing.T) {
			execSQL(string(fixtureSchema))
			execSQL("SELECT pg_advisory_lock(41474)")
			first := start(name+"-holder", firstBundle, firstTarget)
			pid := waitForSession(t, ctx, admin, name+"-holder", `
SELECT a.pid FROM pg_stat_activity AS a
JOIN pg_locks AS holder ON a.pid = holder.pid
JOIN pg_locks AS blocked ON a.pid = blocked.pid
WHERE a.application_name = $1
  AND holder.locktype = 'advisory' AND holder.granted
  AND holder.classid = 0 AND holder.objid = 4097083626
  AND blocked.locktype = 'advisory' AND NOT blocked.granted
  AND blocked.classid = 0 AND blocked.objid = 41474
  AND a.query LIKE '%CREATE TABLE pudelkowo.schema_compatibility%'
`)
			second := start(name+"-contender", secondBundle, secondTarget)
			contender := waitForSession(t, ctx, admin, name+"-contender", `
SELECT pid FROM pg_stat_activity
WHERE application_name = $1 AND query LIKE 'SELECT pg_try_advisory_lock(%'`)
			if strings.Contains(strings.ToLower(readSessionLog(t, ctx, container, contender)), historyRead) {
				t.Fatal("contender read history before obtaining the migration lock")
			}
			var heldHistory []int64
			requireOK(t, "read history while the release migration is blocked", admin.QueryRow(ctx,
				"SELECT array_agg(version_id ORDER BY id) FROM pudelkowo.goose_db_version").Scan(&heldHistory))
			if !slices.Equal(heldHistory, []int64{0}) {
				t.Fatalf("history while migration is blocked = %v, want only revision 0", heldHistory)
			}
			var exists bool
			requireOK(t, "observe withheld metadata", admin.QueryRow(ctx, "SELECT to_regclass('pudelkowo.schema_compatibility') IS NOT NULL").Scan(&exists))
			if exists {
				t.Fatal("migration became visible before the transactional barrier was released")
			}
			if !newerFirst {
				result := <-second
				assertProcess(t, result, "acquire migration lock")
			}
			execSQL("SELECT pg_advisory_unlock(41474)")
			assertProcess(t, <-first, "")
			if newerFirst {
				assertProcess(t, <-second, "unknown revisions [20261208000100 20261208000200]")
			} else {
				assertStateAt(t, ctx, admin, []int64{0, initial}, false, false)
				assertProcess(t, <-start(name+"-retry", newer, expansion), "")
			}
			assertStateAt(t, ctx, admin, []int64{0, initial, fixture, expansion}, true, true)
			assertProcess(t, <-start(name+"-noop", newer, expansion), "")
			assertStateAt(t, ctx, admin, []int64{0, initial, fixture, expansion}, true, true)
			verifySessionLog(t, ctx, container, pid)
			if !newerFirst {
				execSQL("DROP SCHEMA pudelkowo CASCADE; CREATE SCHEMA pudelkowo AUTHORIZATION pudelkowo_owner; DROP SCHEMA rehearsal CASCADE")
			}
		})
	}
	execSQL("DELETE FROM pudelkowo.goose_db_version WHERE version_id = 20261208000100")
	assertProcess(t, <-start("gap", newer, expansion), "expected revision 20261208000100, found 20261208000200")
	assertStateAt(t, ctx, admin, []int64{0, initial, expansion}, true, true)
	execSQL("INSERT INTO pudelkowo.goose_db_version (version_id, is_applied) VALUES (20261208009900, true), (20261208009901, true)")
	assertProcess(t, <-start("unknown", newer, expansion), "unknown revisions [20261208009900 20261208009901]")
	assertStateAt(t, ctx, admin, []int64{0, initial, expansion, 20261208009900, 20261208009901}, true, true)
}

func startOperator(t *testing.T, ctx context.Context, dsn, bundle string, target int64) <-chan processResult {
	t.Helper()
	command := exec.CommandContext(ctx, os.Args[0], "-test.run=^TestMigrationOperatorProcess$")
	command.Env = append(os.Environ(), "FIXTURE_MIGRATION_BUNDLE="+bundle,
		"FIXTURE_MIGRATION_TARGET="+strconv.FormatInt(target, 10), "MIGRATOR_DATABASE_URL="+dsn)
	done := make(chan processResult, 1)
	go func() {
		output, err := command.CombinedOutput()
		done <- processResult{string(output), err}
	}()
	return done
}

type processResult struct {
	output string
	err    error
}

func assertProcess(t *testing.T, result processResult, failure string) {
	t.Helper()
	if failure == "" && result.err != nil || failure != "" && (result.err == nil || !strings.Contains(result.output, failure)) {
		t.Fatalf("expected failure %q, got %v\n%s", failure, result.err, result.output)
	}
}

func waitForSession(t *testing.T, ctx context.Context, conn *pgx.Conn, name, query string) int {
	t.Helper()
	deadline := time.Now().Add(5 * time.Second)
	for time.Now().Before(deadline) {
		var pid int
		err := conn.QueryRow(ctx, query, name).Scan(&pid)
		if !errors.Is(err, pgx.ErrNoRows) {
			requireOK(t, "inspect runner in pg_stat_activity", err)
			return pid
		}
		time.Sleep(25 * time.Millisecond)
	}
	t.Fatalf("session %q did not reach expected statement", name)
	return 0
}

const historyRead = "select version_id, is_applied from pudelkowo.goose_db_version order by id desc"

func readSessionLog(t *testing.T, ctx context.Context, container *postgres.PostgresContainer, pid int) string {
	t.Helper()
	log, err := container.Logs(ctx)
	requireOK(t, "read PostgreSQL session logs", err)
	defer func() { _ = log.Close() }()
	content, err := io.ReadAll(log)
	requireOK(t, "collect PostgreSQL session logs", err)
	prefix := fmt.Sprintf("[%d]", pid)
	var statements []string
	for line := range strings.SplitSeq(string(content), "\n") {
		if strings.Contains(line, prefix) {
			statements = append(statements, line)
		}
	}
	return strings.Join(statements, "\n")
}

func verifySessionLog(t *testing.T, ctx context.Context, container *postgres.PostgresContainer, pid int) {
	t.Helper()
	logged := readSessionLog(t, ctx, container, pid)
	first := strings.Index(strings.ToLower(logged), historyRead)
	last := strings.LastIndex(strings.ToLower(logged), historyRead)
	ddl := strings.Index(logged, "CREATE TABLE pudelkowo.schema_compatibility")
	if first < 0 || first >= ddl || last <= ddl {
		t.Fatalf("backend %d did not read history before and after the migration: %s", pid, logged)
	}
	t.Logf("PostgreSQL backend %d acquired the advisory lock, validated history, ran the migration, and verified history", pid)
}
