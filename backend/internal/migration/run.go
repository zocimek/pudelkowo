// Package migration applies reviewed revisions under a database-wide session lock.
package migration

import (
	"cmp"
	"context"
	"database/sql"
	"errors"
	"fmt"
	"io/fs"
	"slices"
	"sync/atomic"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"
	"github.com/pressly/goose/v3/database"
	"github.com/pressly/goose/v3/lock"
)

const (
	historyTable          = "pudelkowo.goose_db_version"
	lockID          int64 = 4097083626
	operatorTimeout       = 2 * time.Minute
	lockTimeout           = 10 * time.Second
)

// Revision identifies an explicit target in the migration bundle.
type Revision int64

// Up applies migrations through target.
func Up(ctx context.Context, config pgx.ConnConfig, files fs.FS, target Revision) error {
	return run(ctx, config, files, target, false)
}

// RehearseDown rolls back a disposable rehearsal database through target.
func RehearseDown(ctx context.Context, config pgx.ConnConfig, files fs.FS, target Revision) error {
	return run(ctx, config, files, target, true)
}

func once() func(context.Context, *pgx.ConnConfig) error {
	var attempted atomic.Bool
	return func(context.Context, *pgx.ConnConfig) error {
		if attempted.Swap(true) {
			return diagnostic("migration session lost; invoke the operator again")
		}
		return nil
	}
}

func run(ctx context.Context, config pgx.ConnConfig, files fs.FS, target Revision, down bool) error {
	if len(config.Fallbacks) != 0 {
		return &stageFailure{
			stage: "configure session", target: target,
			cause: diagnostic("use one PostgreSQL host and sslmode=disable, require, verify-ca, or verify-full; fallback connections are unsupported"),
		}
	}
	ctx, cancel := context.WithTimeout(ctx, operatorTimeout)
	defer cancel()
	session := config.Copy()
	session.RuntimeParams["search_path"] = "pg_catalog"
	// Bound server-side cleanup when the operator loses its direct TCP session.
	session.RuntimeParams["idle_in_transaction_session_timeout"] = "10s"
	session.RuntimeParams["client_connection_check_interval"] = "1s"
	session.RuntimeParams["tcp_keepalives_idle"] = "5"
	session.RuntimeParams["tcp_keepalives_interval"] = "2"
	session.RuntimeParams["tcp_keepalives_count"] = "3"
	delete(session.RuntimeParams, "role")
	db := stdlib.OpenDB(*session, stdlib.OptionBeforeConnect(once()))
	db.SetMaxOpenConns(1)
	db.SetMaxIdleConns(1)
	// Physical disconnect releases the advisory lock. The verified migration
	// result does not depend on writing a PostgreSQL Terminate message.
	defer func() { _ = db.Close() }()

	return runOnSession(ctx, db, files, target, down)
}

func runOnSession(ctx context.Context, db *sql.DB, files fs.FS, target Revision, down bool) (retErr error) {
	stage := "load bundle"
	defer func() {
		if retErr != nil {
			retErr = &stageFailure{stage: stage, target: target, cause: retErr}
		}
	}()

	store, storeErr := database.NewStore(database.DialectPostgres, historyTable)
	locker, lockErr := lock.NewPostgresSessionLocker(lock.WithLockID(lockID),
		lock.WithLockTimeout(1, uint64(lockTimeout/time.Second)))
	provider, providerErr := goose.NewProvider(goose.DialectPostgres, db, files,
		goose.WithTableName(historyTable), goose.WithAllowOutofOrder(false), goose.WithIsolateDDL(false), goose.WithDisableGlobalRegistry(true))
	if err := errors.Join(storeErr, lockErr, providerErr); err != nil {
		return err
	}
	sources := provider.ListSources()
	required, err := targetLength(sources, target, down)
	if err != nil {
		return err
	}

	stage = "acquire migration lock"
	if err := acquire(ctx, db, locker); err != nil {
		return err
	}
	stage = "validate existing history"
	current, err := readPrefix(ctx, db, store, sources, !down)
	if err != nil {
		return err
	}
	if current > required && !down {
		return diagnostic(fmt.Sprintf("database revision %d exceeds target", sources[current-1].Version))
	}
	if current < required && down {
		return diagnostic(fmt.Sprintf("database has %d applied revisions, fewer than the Down target requires (%d)", current, required))
	}

	stage = "apply migrations"
	if down {
		_, err = provider.DownTo(ctx, int64(target))
	} else {
		_, err = provider.UpTo(ctx, int64(target))
	}
	if err != nil {
		return err
	}

	stage = "verify resulting history"
	current, err = readPrefix(ctx, db, store, sources, false)
	if err != nil {
		return err
	}
	if current != required {
		return diagnostic(fmt.Sprintf("database has %d applied revisions, expected %d", current, required))
	}
	return nil
}

func acquire(ctx context.Context, db *sql.DB, locker lock.SessionLocker) error {
	ctx, cancel := context.WithTimeout(ctx, lockTimeout)
	defer cancel()
	conn, err := db.Conn(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = conn.Close() }()
	if _, err := conn.ExecContext(ctx, "SET ROLE pudelkowo_owner"); err != nil {
		return err
	}
	return locker.SessionLock(ctx, conn)
}

func targetLength(sources []*goose.Source, target Revision, down bool) (int, error) {
	if down && target == 0 {
		return 0, nil
	}
	for i, source := range sources {
		if source.Version == int64(target) {
			return i + 1, nil
		}
	}
	return 0, diagnostic("target is absent from the bundled migrations")
}

const emptySchemaQuery = `
SELECT EXISTS (
	SELECT 1
	FROM pg_catalog.pg_namespace AS ns
	WHERE ns.nspname = 'pudelkowo'
	  AND ns.nspowner = 'pudelkowo_owner'::regrole
	  AND NOT EXISTS (
		SELECT 1 FROM pg_catalog.pg_depend AS dep
		WHERE dep.refclassid = 'pg_catalog.pg_namespace'::regclass
		  AND dep.refobjid = ns.oid
	  )
)`

func readPrefix(ctx context.Context, db *sql.DB, store database.Store, sources []*goose.Source, allowEmpty bool) (int, error) {
	rows, err := store.ListMigrations(ctx, db)
	if err != nil {
		var pgErr *pgconn.PgError
		if !allowEmpty || !errors.As(err, &pgErr) || pgErr.Code != "42P01" {
			return 0, err
		}
		var empty bool
		if err := db.QueryRowContext(ctx, emptySchemaQuery).Scan(&empty); err != nil {
			return 0, err
		}
		if !empty {
			return 0, diagnostic("missing history requires an empty, bootstrapped pudelkowo schema")
		}
		return 0, nil
	}
	return validatePrefix(rows, sources)
}

// Goose lists rows newest first, in insertion order rather than version order.
func validatePrefix(rows []*database.ListMigrationsResult, sources []*goose.Source) (int, error) {
	if len(rows) == 0 {
		return 0, diagnostic("missing applied revision 0")
	}
	var unknown []int64
	for _, row := range rows {
		if row.Version == 0 {
			continue
		}
		if _, found := slices.BinarySearchFunc(sources, row.Version, func(source *goose.Source, version int64) int {
			return cmp.Compare(source.Version, version)
		}); !found {
			unknown = append(unknown, row.Version)
		}
	}
	if len(unknown) != 0 {
		slices.Sort(unknown)
		return 0, diagnostic(fmt.Sprintf("unknown revisions %v", slices.Compact(unknown)))
	}
	for i := range rows {
		row := rows[len(rows)-1-i]
		if !row.IsApplied {
			return 0, diagnostic(fmt.Sprintf("revision %d is marked unapplied", row.Version))
		}
		if i == 0 {
			if row.Version != 0 {
				return 0, diagnostic(fmt.Sprintf("expected initial revision 0, found %d", row.Version))
			}
			continue
		}
		if i > len(sources) {
			return 0, diagnostic(fmt.Sprintf("extra revision %d after the bundled tip", row.Version))
		}
		if row.Version != sources[i-1].Version {
			return 0, diagnostic(fmt.Sprintf("expected revision %d, found %d", sources[i-1].Version, row.Version))
		}
	}
	return len(rows) - 1, nil
}

// diagnostic identifies messages composed solely from fixed text and revisions.
type diagnostic string

func (message diagnostic) Error() string { return string(message) }

type stageFailure struct {
	stage  string
	target Revision
	cause  error
}

func (failure *stageFailure) Unwrap() error { return failure.cause }

func (failure *stageFailure) Error() string {
	message := fmt.Sprintf("%s for revision %d", failure.stage, failure.target)
	var validated diagnostic
	var pgErr *pgconn.PgError
	switch {
	case errors.As(failure.cause, &validated):
		return message + ": " + validated.Error()
	case errors.Is(failure.cause, context.DeadlineExceeded):
		return message + ": deadline exceeded"
	case errors.Is(failure.cause, context.Canceled):
		return message + ": canceled"
	case errors.As(failure.cause, &pgErr):
		return message + ": PostgreSQL SQLSTATE " + pgErr.Code
	default:
		return message + ": operation failed"
	}
}
