package service

import (
	"context"
	"database/sql"
	"io/fs"
	"testing"

	"github.com/pressly/goose/v3"

	"github.com/zocimek/pudelkowo/backend/db"
)

func TestReleaseCompatibilityContract(t *testing.T) {
	if minGeneration <= 0 || maxGeneration < minGeneration || maxGeneration-minGeneration > 1 {
		t.Fatalf("invalid release generation interval [%d,%d]", minGeneration, maxGeneration)
	}
	if minimumRevision <= 0 {
		t.Fatalf("invalid minimum revision %d", minimumRevision)
	}
	files, err := fs.Sub(db.Files, "migrations")
	if err != nil {
		t.Fatal(err)
	}
	// Source discovery is independent of the floor and does not connect to a database.
	provider, err := goose.NewProvider(goose.DialectPostgres, new(sql.DB), files)
	if err != nil {
		t.Fatal(err)
	}
	for _, source := range provider.ListSources() {
		if source.Version == minimumRevision {
			return
		}
	}
	t.Fatalf("minimum revision %d is missing from the embedded migration bundle", minimumRevision)
}

func TestCompatibilityBoundaries(t *testing.T) {
	floor, below, above, zero := minimumRevision, minimumRevision-1, minimumRevision+1, int64(0)
	for _, test := range []struct {
		name       string
		generation int32
		revision   *int64
		ready      bool
	}{
		{"lower endpoint at floor", minGeneration, &floor, true},
		{"upper endpoint above floor", maxGeneration, &above, true},
		{"generation below interval", minGeneration - 1, &floor, false},
		{"generation above interval", maxGeneration + 1, &floor, false},
		{"revision below floor", minGeneration, &below, false},
		{"zero revision", minGeneration, &zero, false},
		{"null revision", minGeneration, nil, false},
	} {
		t.Run(test.name, func(t *testing.T) {
			readiness := schemaReadiness{read: func(context.Context) (int32, *int64, error) {
				return test.generation, test.revision, nil
			}}
			if err := readiness.check(t.Context()); (err == nil) != test.ready {
				t.Fatalf("generation %d, revision %v, error %v, want ready %t", test.generation, test.revision, err, test.ready)
			}
		})
	}
}
