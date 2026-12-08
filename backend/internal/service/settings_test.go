package service

import (
	"strings"
	"testing"
	"time"
)

const testDatabase = "postgres://learner:deliberate-secret@127.0.0.1:5432/exercises?sslmode=disable"

func settingsEnv(values map[string]string) environment {
	return func(name string) (string, bool) {
		value, ok := values[name]
		return value, ok
	}
}

func TestReadSettingsDefaults(t *testing.T) {
	config, err := readSettings(settingsEnv(map[string]string{"DATABASE_URL": testDatabase}))
	if err != nil {
		t.Fatal(err)
	}
	if config.address != "127.0.0.1:8080" || config.pool.MaxConns != 4 ||
		config.pingTimeout != 2*time.Second || config.shutdownTimeout != 5*time.Second {
		t.Fatal("unexpected service defaults")
	}
	db := config.pool.ConnConfig
	if db.Host != "127.0.0.1" || db.Port != 5432 || db.Database != "exercises" || db.User != "learner" ||
		db.Password != "deliberate-secret" || db.ConnectTimeout != 2*time.Second ||
		config.pool.MinConns != 0 || config.pool.MinIdleConns != 0 {
		t.Fatal("incorrect database connection or pool defaults")
	}
}

func TestReadSettingsOverrides(t *testing.T) {
	for _, connections := range []struct {
		setting string
		want    int32
	}{{"1", 1}, {"64", 64}} {
		config, err := readSettings(settingsEnv(map[string]string{
			"DATABASE_URL":     "postgresql://learner@localhost/exercises?connect_timeout=9&pool_max_conns=12&pool_min_conns=2&pool_min_idle_conns=2",
			"HTTP_ADDR":        "[::1]:65535",
			"DB_MAX_CONNS":     connections.setting,
			"DB_PING_TIMEOUT":  "1ns",
			"SHUTDOWN_TIMEOUT": "1m",
		}))
		if err != nil {
			t.Fatal(err)
		}
		if config.address != "[::1]:65535" || config.pool.MaxConns != connections.want ||
			config.pingTimeout != time.Nanosecond || config.shutdownTimeout != time.Minute ||
			config.pool.ConnConfig.ConnectTimeout != time.Nanosecond ||
			config.pool.MinConns != 0 || config.pool.MinIdleConns != 0 {
			t.Fatal("service limits did not take precedence over pool URL options")
		}
	}
}

func TestReadSettingsRejectsInvalidInput(t *testing.T) {
	for _, test := range []struct {
		name, setting, value string
	}{
		{"empty listener", "HTTP_ADDR", ""},
		{"hostname listener", "HTTP_ADDR", "localhost:8080"},
		{"missing port", "HTTP_ADDR", "127.0.0.1"},
		{"ephemeral port", "HTTP_ADDR", "127.0.0.1:0"},
		{"port overflow", "HTTP_ADDR", "127.0.0.1:65536"},
		{"missing database URL", "DATABASE_URL", ""},
		{"malformed URL", "DATABASE_URL", "postgres://dev:deliberate-secret%Q@localhost/exercises"},
		{"wrong scheme", "DATABASE_URL", "https://dev:deliberate-secret@localhost/exercises"},
		{"wrong scheme prefix", "DATABASE_URL", "http://dev:deliberate-secret@localhost/exercises"},
		{"missing host", "DATABASE_URL", "postgres://dev:deliberate-secret@/exercises"},
		{"missing database path", "DATABASE_URL", "postgres://dev:deliberate-secret@localhost"},
		{"empty database path", "DATABASE_URL", "postgres://dev:deliberate-secret@localhost/"},
		{"pgx rejects options", "DATABASE_URL", testDatabase + "&connect_timeout=deliberate-secret"},
		{"invalid connection count", "DB_MAX_CONNS", "deliberate-secret"},
		{"zero connections", "DB_MAX_CONNS", "0"},
		{"negative connections", "DB_MAX_CONNS", "-1"},
		{"connections exceed bound", "DB_MAX_CONNS", "65"},
		{"missing probe time unit", "DB_PING_TIMEOUT", "500"},
		{"zero probe time", "DB_PING_TIMEOUT", "0s"},
		{"negative probe time", "DB_PING_TIMEOUT", "-1ns"},
		{"probe exceeds bound", "DB_PING_TIMEOUT", "1m1ns"},
		{"invalid shutdown duration", "SHUTDOWN_TIMEOUT", "deliberate-secret"},
		{"shutdown exceeds bound", "SHUTDOWN_TIMEOUT", "1m1ns"},
	} {
		t.Run(test.name, func(t *testing.T) {
			values := map[string]string{"DATABASE_URL": testDatabase}
			values[test.setting] = test.value
			config, err := readSettings(settingsEnv(values))
			if err == nil || !strings.HasPrefix(err.Error(), test.setting+" ") ||
				strings.Contains(err.Error(), "deliberate-secret") || config.pool != nil {
				t.Fatalf("want safe %s diagnostic and no configuration, got %v", test.setting, err)
			}
		})
	}
}

func TestSupervisedServiceAllowsKernelAssignedIPv4LoopbackPort(t *testing.T) {
	values := map[string]string{
		"PUDELKOWO_QA_LIFELINE": "1",
		"HTTP_ADDR":             "127.0.0.1:0",
		"DATABASE_URL":          "postgresql://test:test@127.0.0.1:5432/test",
	}
	lookup := func(key string) (string, bool) {
		value, ok := values[key]
		return value, ok
	}
	config, err := readSettings(lookup)
	if err != nil || config.address != "127.0.0.1:0" {
		t.Fatalf("readSettings() = %v, %v", config.address, err)
	}
	values["HTTP_ADDR"] = "0.0.0.0:0"
	if _, err := readSettings(lookup); err == nil {
		t.Fatal("readSettings() accepted an ephemeral non-loopback listener")
	}
}
