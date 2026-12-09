package main

import (
	"context"
	"fmt"
	"os"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/zocimek/pudelkowo/backend/internal/fixturequeries"
	"github.com/zocimek/pudelkowo/backend/internal/service"
)

func main() {
	if len(os.Args) == 1 {
		os.Exit(service.Run())
	}
	if len(os.Args) != 2 || os.Args[1] != "read-sentinel" {
		os.Exit(2)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()

	conn, err := pgx.Connect(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		fmt.Fprintln(os.Stderr, "connect as fixture reader:", err)
		os.Exit(1)
	}
	defer conn.Close(ctx)
	value, err := fixturequeries.New(conn).ReadSentinel(ctx, 7)
	if err != nil {
		fmt.Fprintln(os.Stderr, "read fixture sentinel:", err)
		os.Exit(1)
	}
	fmt.Println(value)
}
