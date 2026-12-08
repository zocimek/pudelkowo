//go:build integration

package integration_test

import (
	"context"
	"fmt"
	"io/fs"
	"os"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"
	"github.com/testcontainers/testcontainers-go"
	"github.com/testcontainers/testcontainers-go/modules/postgres"

	"github.com/zocimek/pudelkowo/backend/db"
	"github.com/zocimek/pudelkowo/backend/internal/dbmeta/metaqueries"
)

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
		"CREATE ROLE pudelkowo_owner NOLOGIN",
		"CREATE ROLE pudelkowo_runtime NOLOGIN",
		"CREATE ROLE smoke_migrator LOGIN PASSWORD 'smoke-migrator-fixture-only' IN ROLE pudelkowo_owner",
		"CREATE ROLE smoke_reader LOGIN PASSWORD 'smoke-reader-fixture-only' IN ROLE pudelkowo_runtime",
		string(schema),
		"GRANT USAGE ON SCHEMA pudelkowo TO pudelkowo_runtime",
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
		goose.WithTableName("pudelkowo.goose_db_version"),
	)
	requireOK(t, "load embedded production schema", err)
	// The production release contains exactly one migration, independent of the rehearsal files.
	const initialRevision int64 = 20261208000000
	sources := provider.ListSources()
	if len(sources) != 1 || sources[0].Version != initialRevision {
		t.Fatalf("embedded production migration sources = %+v, want only revision %d", sources, initialRevision)
	}
	_, err = provider.UpTo(ctx, initialRevision)
	requireOK(t, "apply the production stream to a fresh database", err)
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
}
