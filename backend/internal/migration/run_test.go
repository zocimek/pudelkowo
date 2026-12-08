package migration

import (
	"context"
	"database/sql"
	"database/sql/driver"
	"errors"
	"io"
	"io/fs"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/pressly/goose/v3"
	"github.com/pressly/goose/v3/database"
)

var (
	testBundle = fstest.MapFS{
		"00001_initial.sql": {Data: []byte("-- +goose Up\nSELECT 1;\n-- +goose Down\nSELECT 1;\n")},
	}
	testSources = []*goose.Source{{Version: 1}, {Version: 2}}
)

func TestReleaseInput(t *testing.T) {
	for _, test := range []struct {
		name, dsn, expected string
		args                []string
	}{
		{name: "usage", expected: "usage: migrate"},
		{name: "nonpositive", args: []string{"--target", "0"}, expected: "positive revision"},
		{name: "nonnumeric", args: []string{"--target", "abc"}, expected: "positive revision"},
		{name: "missing DSN", args: []string{"--target", "1"}, expected: "is required"},
		{name: "invalid DSN", args: []string{"--target", "1"}, dsn: "postgres://name:sensitive-value@host:invalid/db", expected: "invalid MIGRATOR_DATABASE_URL"},
		{name: "missing target", args: []string{"--target", "1"}, dsn: "postgres://localhost/example?sslmode=disable", expected: "absent from the bundled migrations"},
	} {
		t.Run(test.name, func(t *testing.T) {
			err := Release(t.Context(), test.args, test.dsn)
			assertError(t, err, test.expected)
			if strings.Contains(err.Error(), "sensitive-value") {
				t.Fatal("error disclosed credentials")
			}
		})
	}
	// A generic FS can refuse to expose the embedded migrations directory.
	assertError(t, command(t.Context(), []string{"--target", "1"}, "postgres://localhost/example?sslmode=disable", inaccessibleBundle{}, false), "load bundle for revision 1")
}

type inaccessibleBundle struct{ fstest.MapFS }

func (inaccessibleBundle) Sub(string) (fs.FS, error) { return nil, errors.New("bundle inaccessible") }

func TestSessionAllowsOnlyOneConnectAttempt(t *testing.T) {
	beforeConnect := once()
	if err := beforeConnect(t.Context(), nil); err != nil {
		t.Fatal(err)
	}
	assertError(t, beforeConnect(t.Context(), nil), "session lost")
}

func TestRehearsalEntry(t *testing.T) {
	config, err := pgx.ParseConfig("postgres://localhost/example?sslmode=disable")
	if err != nil {
		t.Fatal(err)
	}
	assertError(t, RehearseDown(t.Context(), *config, testBundle, 2), "target is absent")
}

func TestTargetLength(t *testing.T) {
	count, err := targetLength(testSources, 0, true)
	if err != nil || count != 0 {
		t.Fatalf("Down to baseline = (%d, %v)", count, err)
	}
	count, err = targetLength(testSources, 2, true)
	if err != nil || count != 2 {
		t.Fatalf("Down to revision 2 = (%d, %v)", count, err)
	}
}

func TestHistoryPrefix(t *testing.T) {
	for _, test := range []struct {
		name, failure string
		versions      []int64
		unapplied     bool
		want          int
	}{
		{name: "empty history", failure: "missing applied revision 0"},
		{name: "baseline", versions: []int64{0}},
		{name: "partial prefix", versions: []int64{1, 0}, want: 1},
		{name: "full prefix", versions: []int64{2, 1, 0}, want: 2},
		{name: "missing baseline", versions: []int64{1}, failure: "expected initial revision 0, found 1"},
		{name: "unapplied", versions: []int64{1, 0}, unapplied: true, failure: "revision 1 is marked unapplied"},
		{name: "duplicate baseline", versions: []int64{0, 0}, failure: "expected revision 1, found 0"},
		{name: "duplicate revision", versions: []int64{1, 1, 0}, failure: "expected revision 2, found 1"},
		{name: "gap", versions: []int64{2, 0}, failure: "expected revision 1, found 2"},
		{name: "out of order", versions: []int64{1, 2, 0}, failure: "expected revision 1, found 2"},
		{name: "extra duplicate after tip", versions: []int64{2, 2, 1, 0}, failure: "extra revision 2 after the bundled tip"},
		{name: "several unknown revisions", versions: []int64{5, 3, 5, 2, 0}, failure: "unknown revisions [3 5]"},
		{name: "newer revision", versions: []int64{3, 2, 1, 0}, failure: "unknown revisions [3]"},
	} {
		t.Run(test.name, func(t *testing.T) {
			var rows []*database.ListMigrationsResult
			for i, version := range test.versions {
				rows = append(rows, &database.ListMigrationsResult{Version: version, IsApplied: !test.unapplied || i != 0})
			}
			n, err := validatePrefix(rows, testSources)
			assertError(t, err, test.failure)
			if n != test.want {
				t.Fatalf("validated prefix length = %d, want %d", n, test.want)
			}
		})
	}
}

func TestSessionStages(t *testing.T) {
	missing := &pgconn.PgError{Code: "42P01", Message: "missing table"}
	failure := errors.New("database failure")
	locked := reply{query: "pg_try_advisory_lock", data: [][]driver.Value{{true}}}
	role := reply{query: "SET ROLE"}
	existing := reply{query: "pg_tables", data: [][]driver.Value{{true}}}
	baseline := reply{query: "SELECT version_id", data: [][]driver.Value{{int64(0), true}}}
	applied := reply{query: "SELECT version_id", data: [][]driver.Value{{int64(1), true}, {int64(0), true}}}
	noHistory := reply{query: "SELECT version_id", err: missing}
	noMigration := reply{query: "pg_tables", err: failure}

	for _, test := range []struct {
		name, failure string
		replies       []reply
		target        Revision
		down          bool
	}{
		{name: "role denied", target: 1, replies: []reply{{query: "SET ROLE", err: failure}}, failure: "acquire migration lock for revision 1"},
		{name: "lock query failed", target: 1, replies: []reply{role, {query: "pg_try_advisory_lock", err: failure}}, failure: "acquire migration lock for revision 1"},
		{name: "history unreadable", target: 1, replies: []reply{role, locked, {query: "SELECT version_id", err: failure}}, failure: "validate existing history for revision 1"},
		{name: "schema inspection failed", target: 1, replies: []reply{role, locked, noHistory, {query: "pg_namespace", err: failure}}, failure: "validate existing history for revision 1"},
		{name: "schema not empty", target: 1, replies: []reply{role, locked, noHistory, {query: "pg_namespace", data: [][]driver.Value{{false}}}}, failure: "missing history requires an empty, bootstrapped"},
		{name: "migration failure after empty schema", target: 1, replies: []reply{role, locked, noHistory, {query: "pg_namespace", data: [][]driver.Value{{true}}}, noMigration}, failure: "apply migrations for revision 1"},
		{name: "current exceeds up target", target: 1, replies: []reply{role, locked, {query: "SELECT version_id", data: [][]driver.Value{{int64(2), true}, {int64(1), true}, {int64(0), true}}}}, failure: "database revision 2 exceeds target"},
		{name: "down target above current", target: 1, down: true, replies: []reply{role, locked, baseline}, failure: "fewer than the Down target requires"},
		{name: "down fails", target: 0, down: true, replies: []reply{role, locked, applied, noMigration}, failure: "apply migrations for revision 0"},
		{name: "postcheck error", target: 1, replies: []reply{role, locked, applied, existing, applied, noHistory}, failure: "verify resulting history for revision 1"},
		{name: "postcheck shorter prefix", target: 1, replies: []reply{role, locked, applied, existing, applied, baseline}, failure: "database has 0 applied revisions, expected 1"},
		{name: "verified no-op", target: 1, replies: []reply{role, locked, applied, existing, applied, applied}},
	} {
		t.Run(test.name, func(t *testing.T) {
			connector := &fixtureConnector{t: t, replies: test.replies}
			db := sql.OpenDB(connector)
			db.SetMaxOpenConns(1)
			t.Cleanup(func() { _ = db.Close() })
			bundle := testBundle
			if test.name == "current exceeds up target" {
				bundle = fstest.MapFS{
					"00001_initial.sql":  testBundle["00001_initial.sql"],
					"00002_additive.sql": testBundle["00001_initial.sql"],
				}
			}
			assertError(t, runOnSession(t.Context(), db, bundle, test.target, test.down), test.failure)
			if connector.opens != 1 || len(connector.replies) != 0 {
				t.Fatalf("session opened %d times, with %d unused database replies", connector.opens, len(connector.replies))
			}
		})
	}
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	db := sql.OpenDB(&fixtureConnector{t: t})
	t.Cleanup(func() { _ = db.Close() })
	assertError(t, runOnSession(ctx, db, testBundle, 1, false), "acquire migration lock")
	assertError(t, runOnSession(t.Context(), db, fstest.MapFS{}, 1, false), "load bundle")
}

func assertError(t *testing.T, err error, contains string) {
	t.Helper()
	if contains == "" && err != nil || contains != "" && (err == nil || !strings.Contains(err.Error(), contains)) {
		t.Fatalf("error = %v, want %q", err, contains)
	}
}

type reply struct {
	query string
	data  [][]driver.Value
	err   error
}

// fixtureConnector provides server responses at the SQL boundary. Only one
// connection may be opened while the operator holds its session lock.
type fixtureConnector struct {
	t       *testing.T
	replies []reply
	opens   int
}

func (c *fixtureConnector) Connect(context.Context) (driver.Conn, error) {
	c.opens++
	return c, nil
}

func (c *fixtureConnector) Driver() driver.Driver { return c }
func (c *fixtureConnector) Open(string) (driver.Conn, error) {
	return nil, errors.New("use Connect")
}
func (c *fixtureConnector) Close() error { return nil }
func (c *fixtureConnector) Prepare(string) (driver.Stmt, error) {
	return nil, errors.New("unexpected Prepare")
}
func (c *fixtureConnector) Begin() (driver.Tx, error) {
	return nil, errors.New("unexpected Begin")
}

func (c *fixtureConnector) next(query string) reply {
	c.t.Helper()
	if len(c.replies) == 0 || !strings.Contains(query, c.replies[0].query) {
		c.t.Fatalf("unexpected database statement %q, pending replies %+v", query, c.replies)
	}
	result := c.replies[0]
	c.replies = c.replies[1:]
	return result
}

func (c *fixtureConnector) ExecContext(_ context.Context, query string, _ []driver.NamedValue) (driver.Result, error) {
	result := c.next(query)
	return driver.RowsAffected(0), result.err
}

func (c *fixtureConnector) QueryContext(_ context.Context, query string, _ []driver.NamedValue) (driver.Rows, error) {
	result := c.next(query)
	return &fixtureRows{data: result.data}, result.err
}

type fixtureRows struct {
	data [][]driver.Value
}

func (r *fixtureRows) Columns() []string { return make([]string, len(r.data[0])) }
func (r *fixtureRows) Close() error      { return nil }
func (r *fixtureRows) Next(dest []driver.Value) error {
	if len(r.data) == 0 {
		return io.EOF
	}
	copy(dest, r.data[0])
	r.data = r.data[1:]
	return nil
}

func TestSafeStageDiagnostics(t *testing.T) {
	for _, test := range []struct {
		cause error
		want  string
	}{
		{context.DeadlineExceeded, "deadline exceeded"},
		{context.Canceled, "canceled"},
		{&pgconn.PgError{Code: "42501", Message: "database details are private"}, "PostgreSQL SQLSTATE 42501"},
		{errors.New("connection details are private"), "operation failed"},
	} {
		failure := &stageFailure{stage: "validate", target: 7, cause: test.cause}
		if got, want := failure.Error(), "validate for revision 7: "+test.want; got != want {
			t.Errorf("error = %q, want %q", got, want)
		}
		if !errors.Is(failure, test.cause) {
			t.Errorf("expected errors.Is to identify the original cause")
		}
	}
}
