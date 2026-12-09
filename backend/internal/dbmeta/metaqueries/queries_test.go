package metaqueries_test

import (
	"context"
	"errors"
	"testing"

	"github.com/jackc/pgx/v5"

	"github.com/zocimek/pudelkowo/backend/internal/dbmeta/metaqueries"
)

type querier struct {
	metaqueries.DBTX
	row generationRow
}

func (q querier) QueryRow(context.Context, string, ...any) pgx.Row {
	return q.row
}

type transaction struct {
	pgx.Tx
	row generationRow
}

func (tx transaction) QueryRow(context.Context, string, ...any) pgx.Row {
	return tx.row
}

type generationRow struct {
	value int32
	err   error
}

func (row generationRow) Scan(destinations ...any) error {
	*destinations[0].(*int32) = row.value
	return row.err
}

func TestReadGeneration(t *testing.T) {
	queries := metaqueries.New(querier{row: generationRow{value: 7}})
	generation, err := queries.ReadGeneration(t.Context())
	if err != nil || generation != 7 {
		t.Fatalf("ReadGeneration() = (%d, %v), want (7, nil)", generation, err)
	}

	// Reads on a transaction must report that transaction's own result.
	generation, err = queries.WithTx(transaction{row: generationRow{value: 8}}).ReadGeneration(t.Context())
	if err != nil || generation != 8 {
		t.Fatalf("transaction ReadGeneration() = (%d, %v), want (8, nil)", generation, err)
	}
}

func TestReadGenerationError(t *testing.T) {
	queries := metaqueries.New(querier{row: generationRow{err: pgx.ErrNoRows}})
	generation, err := queries.ReadGeneration(t.Context())
	if !errors.Is(err, pgx.ErrNoRows) || generation != 0 {
		t.Fatalf("ReadGeneration() = (%d, %v), want (0, %v)", generation, err, pgx.ErrNoRows)
	}
}
