//go:build integration

package integration_test

import (
	"context"
	"errors"
	"io/fs"
	"net/http"
	"os"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"
	"github.com/pressly/goose/v3/database"
	"github.com/testcontainers/testcontainers-go/modules/postgres"

	"github.com/zocimek/pudelkowo/backend/db"
	"github.com/zocimek/pudelkowo/backend/internal/dbmeta"
	"github.com/zocimek/pudelkowo/backend/internal/migration"
)

func exerciseSchemaReadiness(t *testing.T, ctx context.Context, service *serviceProbe, container *postgres.PostgresContainer) {
	t.Helper()
	dsn, err := container.ConnectionString(ctx, "sslmode=disable")
	requireOK(t, "resolve PostgreSQL endpoint", err)
	admin, err := pgx.Connect(ctx, dsn)
	requireOK(t, "connect as bootstrap login", err)
	t.Cleanup(func() { _ = admin.Close(context.Background()) })
	exec := func(statement string) {
		t.Helper()
		_, err := admin.Exec(ctx, statement)
		requireOK(t, "execute "+statement, err)
	}
	for _, path := range []string{"../db/bootstrap/schema.sql", "../db/testdata/bootstrap/schema.sql"} {
		schema, err := os.ReadFile(path)
		requireOK(t, "read bootstrap schema", err)
		exec(string(schema))
	}
	exec("CREATE ROLE smoke_migrator LOGIN PASSWORD 'smoke-migrator-fixture-only'")
	exec("GRANT pudelkowo_owner TO smoke_migrator WITH INHERIT FALSE")
	exec("CREATE ROLE " + runtimeUser + " LOGIN PASSWORD '" + runtimePassword + "' IN ROLE pudelkowo_runtime")

	config, err := pgx.ParseConfig(migrationURL(t, dsn, "smoke_migrator", "smoke-migrator-fixture-only", "schema-oracle"))
	requireOK(t, "parse migrator settings", err)
	oracleConfig := config.Copy()
	oracleConfig.RuntimeParams["role"] = "pudelkowo_owner"
	oracle := stdlib.OpenDB(*oracleConfig)
	t.Cleanup(func() { _ = oracle.Close() })
	reader, err := pgx.Connect(ctx, migrationURL(t, dsn, runtimeUser, runtimePassword, "schema-reader"))
	requireOK(t, "connect as runtime login", err)
	t.Cleanup(func() { _ = reader.Close(context.Background()) })
	store, err := database.NewStore(database.DialectPostgres, migrationHistory)
	requireOK(t, "open pinned Goose PostgreSQL store", err)

	unavailable := func() {
		t.Helper()
		service.expectStatus(t, ctx, "/livez", http.StatusOK)
		service.expectStatus(t, ctx, "/readyz", http.StatusServiceUnavailable)
	}
	assertCode := func(err error, code string) {
		t.Helper()
		var pgError *pgconn.PgError
		if !errors.As(err, &pgError) || pgError.Code != code {
			t.Fatalf("got %v, want SQLSTATE %s", err, code)
		}
	}
	assertRevision := func(expected int64) {
		t.Helper()
		pinned, err := store.GetLatestVersion(ctx, oracle)
		requireOK(t, "read effective revision through the Goose store as migrator", err)
		generation, revision, err := dbmeta.ReadCompatibility(ctx, reader)
		requireOK(t, "read compatibility snapshot as runtime", err)
		if pinned != expected || revision == nil || *revision != pinned || generation != 1 {
			t.Fatalf("expected generation 1 and revision %d, got generation %d, revision %v, Goose revision %d", expected, generation, revision, pinned)
		}
	}

	_, err = store.GetLatestVersion(ctx, oracle)
	assertCode(err, "42P01")
	_, _, err = dbmeta.ReadCompatibility(ctx, reader)
	assertCode(err, "42P01")
	unavailable()

	files, err := fs.Sub(db.Files, "migrations")
	requireOK(t, "open embedded production migrations", err)
	provider, err := goose.NewProvider(goose.DialectPostgres, oracle, files, goose.WithTableName(migrationHistory))
	requireOK(t, "load oracle migration provider", err)
	version, err := provider.GetDBVersion(ctx)
	requireOK(t, "initialize empty Goose history through the migrator", err)
	if version != 0 {
		t.Fatalf("new Goose history had revision %d, want 0", version)
	}
	unavailable()

	// Provision the marker alone to observe the real initialized zero sentinel.
	// Remove it before the production operator applies the actual migration.
	exec("SET ROLE pudelkowo_owner")
	exec("CREATE TABLE pudelkowo.schema_compatibility (singleton boolean PRIMARY KEY, generation integer NOT NULL)")
	exec("INSERT INTO pudelkowo.schema_compatibility VALUES (true, 1)")
	exec("GRANT SELECT ON pudelkowo.schema_compatibility, pudelkowo.goose_db_version TO pudelkowo_runtime")
	assertRevision(0)
	unavailable()
	exec("DELETE FROM pudelkowo.goose_db_version WHERE version_id = 0")
	_, revision, err := dbmeta.ReadCompatibility(ctx, reader)
	requireOK(t, "read compatibility over empty history", err)
	if revision != nil {
		t.Fatalf("empty history returned revision %d", *revision)
	}
	unavailable()
	_, err = admin.Exec(ctx, "INSERT INTO pudelkowo.goose_db_version (version_id, is_applied) VALUES (0, true)")
	requireOK(t, "restore the zero sentinel", err)
	exec("DROP TABLE pudelkowo.schema_compatibility")
	exec("RESET ROLE")

	requireOK(t, "apply embedded production migration", migration.Up(ctx, *config, files, migration.Revision(initial)))
	assertRevision(initial)
	assertStateAt(t, ctx, admin, []int64{0, initial}, false, false)
	service.waitForReady(t, ctx)

	exec("DELETE FROM pudelkowo.schema_compatibility")
	unavailable()
	exec("INSERT INTO pudelkowo.schema_compatibility VALUES (true, 1)")
	service.waitForReady(t, ctx)

	exec("ALTER TABLE pudelkowo.goose_db_version RENAME TO hidden_history")
	unavailable()
	exec("ALTER TABLE pudelkowo.hidden_history RENAME TO goose_db_version")
	service.waitForReady(t, ctx)

	exec("UPDATE pudelkowo.schema_compatibility SET generation = 2")
	unavailable()
	exec("UPDATE pudelkowo.schema_compatibility SET generation = 1")
	service.waitForReady(t, ctx)

	for _, table := range []string{"pudelkowo.schema_compatibility", "pudelkowo.goose_db_version"} {
		exec("REVOKE SELECT ON " + table + " FROM pudelkowo_runtime")
		_, _, err := dbmeta.ReadCompatibility(ctx, reader)
		assertCode(err, "42501")
		unavailable()
		exec("GRANT SELECT ON " + table + " TO pudelkowo_runtime")
		service.waitForReady(t, ctx)
	}

	var metadataPrivileges int
	requireOK(t, "inspect effective metadata grants", reader.QueryRow(ctx, `
SELECT count(*) FROM (VALUES ('pudelkowo.schema_compatibility'), ('pudelkowo.goose_db_version')) AS relation(name)
CROSS JOIN (VALUES ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER'), ('MAINTAIN')) AS privilege(name)
WHERE has_table_privilege(relation.name, privilege.name)`).Scan(&metadataPrivileges))
	if metadataPrivileges != 0 {
		t.Fatalf("runtime has %d extra metadata privileges", metadataPrivileges)
	}

	bundle := t.TempDir()
	requireOK(t, "copy production migrations", os.CopyFS(bundle, files))
	requireOK(t, "append isolated rehearsal migrations", os.CopyFS(bundle, os.DirFS("../db/testdata/migrations")))
	requireOK(t, "apply fixture A", migration.Up(ctx, *config, os.DirFS(bundle), migration.Revision(fixture)))
	const value = "original smoke sentinel"
	exec("INSERT INTO rehearsal.sentinel (id, value) VALUES (7, 'original smoke sentinel')")
	assertFixture := func(expected int64, expanded bool) {
		t.Helper()
		history := []int64{0, initial, fixture}
		if expanded {
			history = append(history, expansion)
		}
		assertStateAt(t, ctx, admin, history, true, expanded)
		assertRevision(expected)
		var actual string
		requireOK(t, "read known sentinel as runtime", reader.QueryRow(ctx, "SELECT value FROM rehearsal.sentinel WHERE id = 7").Scan(&actual))
		if actual != value {
			t.Fatalf("fixture value = %q, want %q", actual, value)
		}
		service.expectStatus(t, ctx, "/readyz", http.StatusOK)
	}
	assertFixture(fixture, false)
	transitionBin, _ := buildRehearsalRelease(t, ctx, "transition", bundle)
	runtimeDSN := migrationURL(t, dsn, runtimeUser, runtimePassword, "transition-service")
	transition := startRehearsalService(t, ctx, transitionBin, runtimeDSN)
	transition.expectStatus(t, ctx, "/livez", http.StatusOK)
	transition.expectStatus(t, ctx, "/readyz", http.StatusServiceUnavailable)
	if result := readRehearsalSentinel(ctx, transitionBin, runtimeDSN); result.err == nil ||
		!strings.Contains(result.output, "SQLSTATE 42703") {
		t.Fatalf("transition query at A = %+v, want undefined expansion column", result)
	}
	requireOK(t, "apply fixture B", migration.Up(ctx, *config, os.DirFS(bundle), migration.Revision(expansion)))
	assertFixture(expansion, true)
	exec("UPDATE rehearsal.sentinel SET annotation = 'known annotation' WHERE id = 7")
	transition.waitForReady(t, ctx)
	assertRehearsalSentinel(t, ctx, transitionBin, runtimeDSN, "known annotation")
	exec("UPDATE pudelkowo.schema_compatibility SET generation = 2")
	transition.waitForReady(t, ctx)
	assertRehearsalSentinel(t, ctx, transitionBin, runtimeDSN, "known annotation")
	unavailable()
	exec("UPDATE pudelkowo.schema_compatibility SET generation = 1")
	service.waitForReady(t, ctx)

	requireOK(t, "reverse fixture B", migration.RehearseDown(ctx, *config, os.DirFS(bundle), migration.Revision(fixture)))
	assertFixture(fixture, false)
	transition.expectStatus(t, ctx, "/readyz", http.StatusServiceUnavailable)
	requireOK(t, "reapply fixture B", migration.Up(ctx, *config, os.DirFS(bundle), migration.Revision(expansion)))
	assertFixture(expansion, true)
	transition.waitForReady(t, ctx)
}
