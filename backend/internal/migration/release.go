package migration

import (
	"context"
	"fmt"
	"io/fs"
	"strconv"

	"github.com/jackc/pgx/v5"

	"github.com/zocimek/pudelkowo/backend/db"
)

// Release runs the production CLI against its embedded bundle.
func Release(ctx context.Context, args []string, databaseURL string) error {
	return release(ctx, args, databaseURL, db.Files)
}

func release(ctx context.Context, args []string, databaseURL string, embedded fs.FS) error {
	if len(args) != 2 || args[0] != "--target" {
		return fmt.Errorf("usage: migrate --target REVISION (set MIGRATOR_DATABASE_URL)")
	}
	target, err := strconv.ParseInt(args[1], 10, 64)
	if err != nil || target <= 0 {
		return fmt.Errorf("target must be a positive revision number")
	}
	if databaseURL == "" {
		return fmt.Errorf("configure session for revision %d: MIGRATOR_DATABASE_URL is required", target)
	}
	config, err := pgx.ParseConfig(databaseURL)
	if err != nil {
		return fmt.Errorf("configure session for revision %d: invalid MIGRATOR_DATABASE_URL", target)
	}
	files, err := fs.Sub(embedded, "migrations")
	if err != nil {
		return fmt.Errorf("load bundle for revision %d: %w", target, err)
	}
	return Up(ctx, *config, files, Revision(target))
}
