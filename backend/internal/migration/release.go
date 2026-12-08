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
	return command(ctx, args, databaseURL, db.Files, false)
}

// DeveloperDown runs the developer CLI against its embedded bundle.
func DeveloperDown(ctx context.Context, args []string, databaseURL string) error {
	return command(ctx, args, databaseURL, db.Files, true)
}

func command(ctx context.Context, args []string, databaseURL string, embedded fs.FS, down bool) error {
	name := "migrate"
	if down {
		name = "dev-migrate-down"
	}
	if len(args) != 2 || args[0] != "--target" {
		return fmt.Errorf("usage: %s --target REVISION (set MIGRATOR_DATABASE_URL)", name)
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
	if down && (config.Host != "127.0.0.1" || config.User != "pudelkowo_local_migrator" || config.Database != "pudelkowo") {
		return fmt.Errorf("configure session for revision %d: developer Down requires the local migrator login and loopback database", target)
	}
	files, err := fs.Sub(embedded, "migrations")
	if err != nil {
		return fmt.Errorf("load bundle for revision %d: %w", target, err)
	}
	if down {
		return RehearseDown(ctx, *config, files, Revision(target))
	}
	return Up(ctx, *config, files, Revision(target))
}
