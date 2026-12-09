package service

import (
	"errors"
	"net/netip"
	"net/url"
	"strconv"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

type environment func(string) (string, bool)

type settings struct {
	address         string
	access          accessSettings
	pool            *pgxpool.Config
	pingTimeout     time.Duration
	shutdownTimeout time.Duration
}

func readSettings(lookup environment) (settings, error) {
	address := valueOrDefault(lookup, "HTTP_ADDR", "127.0.0.1:8080")
	socket, err := netip.ParseAddrPort(address)
	qaLifeline, _ := lookup("PUDELKOWO_QA_LIFELINE")
	allowEphemeral := qaLifeline == "1" && address == "127.0.0.1:0"
	if err != nil || (socket.Port() == 0 && !allowEphemeral) {
		return settings{}, errors.New("HTTP_ADDR must be an IP address with a nonzero port")
	}

	access, err := readAccessSettings(lookup, socket, qaLifeline)
	if err != nil {
		return settings{}, err
	}

	databaseURL, _ := lookup("DATABASE_URL")
	parsed, err := url.Parse(databaseURL)
	if err != nil || (parsed.Scheme != "postgres" && parsed.Scheme != "postgresql") ||
		parsed.Hostname() == "" || parsed.Path == "" || parsed.Path == "/" {
		return settings{}, invalidDatabaseURL()
	}
	pool, err := pgxpool.ParseConfig(databaseURL)
	if err != nil {
		return settings{}, invalidDatabaseURL()
	}
	if access.origin != "" && (pool.ConnConfig.Host != "127.0.0.1" || len(pool.ConnConfig.Fallbacks) != 0) {
		return settings{}, errors.New("DATABASE_URL must use a single IPv4 loopback endpoint for account QA")
	}

	maxConnections, err := strconv.ParseInt(valueOrDefault(lookup, "DB_MAX_CONNS", "4"), 10, 32)
	if err != nil || maxConnections < 1 || maxConnections > 64 {
		return settings{}, errors.New("DB_MAX_CONNS must be an integer from 1 to 64")
	}
	pingTimeout, err := readDuration(lookup, "DB_PING_TIMEOUT", "2s")
	if err != nil {
		return settings{}, err
	}
	shutdownTimeout, err := readDuration(lookup, "SHUTDOWN_TIMEOUT", "5s")
	if err != nil {
		return settings{}, err
	}

	pool.MaxConns = int32(maxConnections)
	pool.MinConns = 0
	pool.MinIdleConns = 0
	pool.ConnConfig.ConnectTimeout = pingTimeout

	return settings{address: address, access: access, pool: pool, pingTimeout: pingTimeout, shutdownTimeout: shutdownTimeout}, nil
}

func valueOrDefault(lookup environment, name, fallback string) string {
	if value, ok := lookup(name); ok {
		return value
	}
	return fallback
}

func readDuration(lookup environment, name, fallback string) (time.Duration, error) {
	duration, err := time.ParseDuration(valueOrDefault(lookup, name, fallback))
	if err != nil || duration <= 0 || duration > time.Minute {
		return 0, errors.New(name + " must be a positive Go duration of at most 1m")
	}
	return duration, nil
}

func invalidDatabaseURL() error {
	return errors.New("DATABASE_URL must be a valid PostgreSQL URL with a host and database name")
}
