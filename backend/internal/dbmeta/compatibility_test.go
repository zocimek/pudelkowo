package dbmeta

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5"
)

type compatibilityDB func(context.Context, string, ...any) pgx.Row

func (db compatibilityDB) QueryRow(ctx context.Context, query string, args ...any) pgx.Row {
	return db(ctx, query, args...)
}

type compatibilityRow func(...any) error

func (row compatibilityRow) Scan(dest ...any) error {
	return row(dest...)
}

func TestReadCompatibility(t *testing.T) {
	ctx, cancel := context.WithCancel(t.Context())
	defer cancel()

	for _, scanError := range []error{nil, pgx.ErrNoRows, errors.New("metadata denied")} {
		calls := 0
		generation, revision, err := ReadCompatibility(ctx, compatibilityDB(func(queryCtx context.Context, query string, args ...any) pgx.Row {
			calls++
			if queryCtx != ctx || len(args) != 0 || !strings.Contains(query, "pudelkowo.schema_compatibility") ||
				!strings.Contains(query, "max(version_id) FROM pudelkowo.goose_db_version") {
				t.Fatal("expected one context-bound query against qualified metadata")
			}
			return compatibilityRow(func(dest ...any) error {
				if scanError != nil {
					return scanError
				}
				*dest[0].(*int32) = 2
				revision := int64(123)
				*dest[1].(**int64) = &revision
				return nil
			})
		}))
		if calls != 1 || err != scanError {
			t.Fatalf("calls=%d, error=%v, want 1, %v", calls, err, scanError)
		}
		if err == nil && (generation != 2 || revision == nil || *revision != 123) {
			t.Fatalf("generation=%d, revision=%v, want 2, 123", generation, revision)
		}
	}
}
