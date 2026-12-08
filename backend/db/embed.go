package db

import "embed"

// Files embeds the production Goose schema stream under migrations/.
//
//go:embed migrations/*.sql
var Files embed.FS
