//go:build dev_migration_down

package main

import (
	"context"
	"fmt"
	"io/fs"
	"os"
	"os/signal"
	"strconv"
	"syscall"

	"github.com/jackc/pgx/v5"

	"github.com/zocimek/pudelkowo/backend/db"
	"github.com/zocimek/pudelkowo/backend/internal/migration"
)

func down(ctx context.Context, args []string, databaseURL string) error {
	if len(args) != 2 || args[0] != "--target" {
		return fmt.Errorf("usage: dev-migrate-down --target REVISION")
	}
	target, err := strconv.ParseInt(args[1], 10, 64)
	if err != nil || target <= 0 {
		return fmt.Errorf("target must be a positive revision number")
	}
	config, err := pgx.ParseConfig(databaseURL)
	if err != nil || databaseURL == "" || config.Host != "127.0.0.1" ||
		config.User != "pudelkowo_local_migrator" || config.Database != "pudelkowo" {
		return fmt.Errorf("developer Down requires the local migrator login and loopback database")
	}
	files, err := fs.Sub(db.Files, "migrations")
	if err != nil {
		return fmt.Errorf("load bundle for revision %d: %w", target, err)
	}
	return migration.RehearseDown(ctx, *config, files, migration.Revision(target))
}

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	if err := down(ctx, os.Args[1:], os.Getenv("MIGRATOR_DATABASE_URL")); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
