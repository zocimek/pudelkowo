//go:build integration

package integration_test

import (
	"context"
	"database/sql"
	"fmt"
	"io/fs"
	"os"
	"os/exec"
	"slices"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"
	"github.com/testcontainers/testcontainers-go"
	"github.com/testcontainers/testcontainers-go/modules/postgres"

	"github.com/zocimek/pudelkowo/backend/db"
	"github.com/zocimek/pudelkowo/backend/internal/dbmeta/metaqueries"
	"github.com/zocimek/pudelkowo/backend/internal/migration"
)

const migrationHistory = "pudelkowo.goose_db_version"

func TestFreshProductionSchema(t *testing.T) {
	ctx, cancel := context.WithTimeout(t.Context(), 2*time.Minute)
	defer cancel()

	container, err := postgres.Run(ctx, postgresImage,
		postgres.WithDatabase(fixtureDB),
		postgres.WithUsername(fixtureUser),
		postgres.WithPassword(fixturePassword),
		postgres.BasicWaitStrategies(),
	)
	testcontainers.CleanupContainer(t, container)
	requireOK(t, "start fresh PostgreSQL", err)
	dsn, err := container.ConnectionString(ctx, "sslmode=disable")
	requireOK(t, "resolve PostgreSQL connection string", err)
	base, err := pgx.ParseConfig(dsn)
	requireOK(t, "parse PostgreSQL connection settings", err)

	bootstrap, err := pgx.ConnectConfig(ctx, base.Copy())
	requireOK(t, "connect for test bootstrap", err)
	t.Cleanup(func() { requireOK(t, "close bootstrap connection", bootstrap.Close(context.Background())) })
	var serverVersion string
	requireOK(t, "read PostgreSQL version", bootstrap.QueryRow(ctx, "SHOW server_version_num").Scan(&serverVersion))
	if serverVersion != "180007" {
		t.Fatalf("PostgreSQL server version number = %s, want 180007", serverVersion)
	}
	schema, err := os.ReadFile("../db/bootstrap/schema.sql")
	requireOK(t, "read the bootstrap schema declaration", err)
	for i, statement := range []string{
		string(schema),
		"CREATE ROLE smoke_migrator LOGIN PASSWORD 'smoke-migrator-fixture-only'",
		"GRANT pudelkowo_owner TO smoke_migrator WITH INHERIT FALSE",
		"CREATE ROLE smoke_reader LOGIN PASSWORD 'smoke-reader-fixture-only' IN ROLE pudelkowo_runtime",
	} {
		_, err = bootstrap.Exec(ctx, statement)
		requireOK(t, fmt.Sprintf("apply bootstrap statement %d", i+1), err)
	}

	migratorConfig := base.Copy()
	migratorConfig.User, migratorConfig.Password = "smoke_migrator", "smoke-migrator-fixture-only"
	migratorConfig.RuntimeParams["role"] = "pudelkowo_owner"
	migrator := stdlib.OpenDB(*migratorConfig)
	t.Cleanup(func() { requireOK(t, "close migrator connection", migrator.Close()) })
	files, err := fs.Sub(db.Files, "migrations")
	requireOK(t, "open embedded production schema stream", err)
	provider, err := goose.NewProvider(goose.DialectPostgres, migrator, files,
		goose.WithTableName(migrationHistory),
	)
	requireOK(t, "load embedded production schema", err)
	// The production release excludes the historical rehearsal files.
	const initialRevision int64 = 20261208000000
	var revisions []int64
	for _, source := range provider.ListSources() {
		revisions = append(revisions, source.Version)
	}
	expected := []int64{initialRevision, individualAccess, familyAccess, familyAccountSecurity, profilePreferencesRevision}
	if !slices.Equal(revisions, expected) {
		t.Fatalf("embedded production migration sources = %v, want %v", revisions, expected)
	}
	binary := t.TempDir() + "/migrate"
	build := exec.CommandContext(ctx, "go", "build", "-o", binary, "../cmd/migrate")
	if output, err := build.CombinedOutput(); err != nil {
		t.Fatalf("build release operator: %v\n%s", err, output)
	}
	runProduction := func() processResult {
		command := exec.CommandContext(ctx, binary, "--target", "20261208000000")
		command.Env = append(os.Environ(), "MIGRATOR_DATABASE_URL="+migrationURL(t, dsn, "smoke_migrator", "smoke-migrator-fixture-only", "production"))
		output, err := command.CombinedOutput()
		return processResult{string(output), err}
	}
	_, err = bootstrap.Exec(ctx, "CREATE TYPE pudelkowo.untracked AS ENUM ('unpublished')")
	requireOK(t, "create a pre-existing schema object without history", err)
	assertProcess(t, runProduction(), "missing history requires an empty, bootstrapped pudelkowo schema")
	var historyCreated bool
	requireOK(t, "check that the rejected attempt did not initialize history", bootstrap.QueryRow(ctx,
		"SELECT to_regclass('pudelkowo.goose_db_version') IS NOT NULL").Scan(&historyCreated))
	if historyCreated {
		t.Fatal("operator initialized history for a nonempty target schema")
	}
	_, err = bootstrap.Exec(ctx, "DROP TYPE pudelkowo.untracked")
	requireOK(t, "remove the disposable pre-existing object", err)
	for i := 0; i < 2; i++ {
		assertProcess(t, runProduction(), "")
	}
	assertStateAt(t, ctx, bootstrap, []int64{0, initialRevision}, false, false)
	var markerAndHistoryShareTransaction bool
	requireOK(t, "compare generation and history transaction IDs", bootstrap.QueryRow(ctx, `
SELECT marker.xmin = history.xmin
FROM pudelkowo.schema_compatibility AS marker, pudelkowo.goose_db_version AS history
WHERE history.version_id = $1`, initialRevision).Scan(&markerAndHistoryShareTransaction))
	if !markerAndHistoryShareTransaction {
		t.Fatal("generation marker and migration history were written by different transactions")
	}
	revision, err := provider.GetDBVersion(ctx)
	requireOK(t, "read revision through Goose", err)
	if revision != initialRevision {
		t.Fatalf("applied revision = %d, want %d", revision, initialRevision)
	}

	readerConfig := base.Copy()
	readerConfig.User, readerConfig.Password = "smoke_reader", "smoke-reader-fixture-only"
	reader, err := pgx.ConnectConfig(ctx, readerConfig)
	requireOK(t, "connect with the runtime login", err)
	t.Cleanup(func() { requireOK(t, "close runtime connection", reader.Close(context.Background())) })

	generation, err := metaqueries.New(reader).ReadGeneration(ctx)
	requireOK(t, "read singleton through generated pgx binding", err)
	if generation != 1 {
		t.Fatalf("initial schema generation = %d, want 1", generation)
	}
	t.Run("rehearsal fixtures", func(t *testing.T) {
		checkFixtureMigrations(t, ctx, bootstrap, migrator, migratorConfig, reader, files)
	})
}

func checkFixtureMigrations(t *testing.T, ctx context.Context, bootstrap *pgx.Conn, migrator *sql.DB, migratorConfig *pgx.ConnConfig, reader *pgx.Conn, production fs.FS) {
	t.Helper()

	schema, err := os.ReadFile("../db/testdata/bootstrap/schema.sql")
	requireOK(t, "read the rehearsal schema bootstrap", err)
	_, err = bootstrap.Exec(ctx, string(schema))
	requireOK(t, "provision the isolated schema as the bootstrap login", err)

	var canCreateSchema bool
	requireOK(t, "check the migrator's database CREATE privilege", migrator.QueryRowContext(ctx,
		"SELECT has_database_privilege(current_user, current_database(), 'CREATE')").Scan(&canCreateSchema))
	if canCreateSchema {
		t.Fatal("migrator unexpectedly has database CREATE")
	}

	bundle := t.TempDir()
	requireOK(t, "copy the exact embedded production stream", os.CopyFS(bundle, production))
	requireOK(t, "append the test-only migrations", os.CopyFS(bundle, os.DirFS("../db/testdata/migrations")))
	const fixtureRevision int64 = 20261208000100
	const expansionRevision int64 = 20261208000200
	const sentinel = "synthetic fixture value"
	requireOK(t, "apply the sentinel fixture as the migrator", migration.Up(ctx, *migratorConfig, os.DirFS(bundle), migration.Revision(fixtureRevision)))
	assertStateAt(t, ctx, bootstrap, []int64{0, 20261208000000, fixtureRevision}, true, false)
	_, err = migrator.ExecContext(ctx, "INSERT INTO rehearsal.sentinel (id, value) VALUES ($1, $2)", 7, sentinel)
	requireOK(t, "seed the fixture row", err)

	requireOK(t, "apply the additive fixture migration as the migrator", migration.Up(ctx, *migratorConfig, os.DirFS(bundle), migration.Revision(expansionRevision)))
	assertStateAt(t, ctx, bootstrap, []int64{0, 20261208000000, fixtureRevision, expansionRevision}, true, true)
	var columnAndHistoryShareTransaction bool
	requireOK(t, "compare DDL and history transaction IDs", bootstrap.QueryRow(ctx, `
SELECT col.xmin = history.xmin
FROM pg_attribute AS col, pudelkowo.goose_db_version AS history
WHERE col.attrelid = 'rehearsal.sentinel'::regclass
  AND col.attname = 'annotation' AND history.version_id = $1`, expansionRevision).Scan(&columnAndHistoryShareTransaction))
	if !columnAndHistoryShareTransaction {
		t.Fatal("expansion DDL and migration history were written by different transactions")
	}
	var value string
	var annotationNull bool
	requireOK(t, "read the preserved value and nullable column as the runtime login", reader.QueryRow(ctx,
		"SELECT value, annotation IS NULL FROM rehearsal.sentinel WHERE id = $1", 7).Scan(&value, &annotationNull))
	if value != sentinel || !annotationNull {
		t.Fatalf("expanded fixture = (%q, annotation is null: %t), want (%q, true)", value, annotationNull, sentinel)
	}
	assertRoleDenials(t, ctx, reader)
	requireOK(t, "rehearse additive migration Down", migration.RehearseDown(ctx, *migratorConfig, os.DirFS(bundle), migration.Revision(fixtureRevision)))
	assertStateAt(t, ctx, bootstrap, []int64{0, 20261208000000, fixtureRevision}, true, false)
	requireOK(t, "read the preserved value as runtime after Down", reader.QueryRow(ctx,
		"SELECT value FROM rehearsal.sentinel WHERE id = $1", 7).Scan(&value))
	if value != sentinel {
		t.Fatalf("value after Down = %q, want %q", value, sentinel)
	}
}
