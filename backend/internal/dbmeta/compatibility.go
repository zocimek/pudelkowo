package dbmeta

import (
	"context"

	"github.com/jackc/pgx/v5"
)

const readCompatibility = `
SELECT marker.generation, (SELECT max(version_id) FROM pudelkowo.goose_db_version)
FROM pudelkowo.schema_compatibility AS marker
WHERE marker.singleton = true
`

type querier interface {
	QueryRow(context.Context, string, ...any) pgx.Row
}

// ReadCompatibility reads the generation and effective revision in one statement snapshot.
func ReadCompatibility(ctx context.Context, db querier) (int32, *int64, error) {
	var generation int32
	var revision *int64
	err := db.QueryRow(ctx, readCompatibility).Scan(&generation, &revision)
	return generation, revision, err
}
