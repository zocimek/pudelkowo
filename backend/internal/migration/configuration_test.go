package migration

import (
	"strings"
	"testing"
)

func TestDeveloperDownInput(t *testing.T) {
	const url = "postgres://pudelkowo_local_migrator:fixture-secret@127.0.0.1/pudelkowo?sslmode=disable"
	for _, test := range []struct {
		name, dsn, expected string
		args                []string
	}{
		{name: "usage", expected: "usage: dev-migrate-down"},
		{name: "target required", args: []string{"--target", "0"}, expected: "positive revision"},
		{name: "missing URL", args: []string{"--target", "1"}, expected: "MIGRATOR_DATABASE_URL is required"},
		{name: "malformed URL", args: []string{"--target", "1"}, dsn: strings.Replace(url, "127.0.0.1", "127.0.0.1:bad", 1), expected: "invalid MIGRATOR_DATABASE_URL"},
		{name: "foreign host", args: []string{"--target", "1"}, dsn: strings.Replace(url, "127.0.0.1", "elsewhere", 1), expected: "local migrator login and loopback database"},
		{name: "foreign login", args: []string{"--target", "1"}, dsn: strings.Replace(url, "pudelkowo_local_migrator", "other_login", 1), expected: "local migrator login and loopback database"},
		{name: "foreign database", args: []string{"--target", "1"}, dsn: strings.Replace(url, "/pudelkowo?", "/other_db?", 1), expected: "local migrator login and loopback database"},
		{name: "foreign fallback host", args: []string{"--target", "1"}, dsn: strings.Replace(url, "127.0.0.1", "127.0.0.1,elsewhere", 1), expected: "fallback connections are unsupported"},
		{name: "loopback local target lookup", args: []string{"--target", "1"}, dsn: url, expected: "target is absent from the bundled migrations"},
	} {
		t.Run(test.name, func(t *testing.T) {
			err := DeveloperDown(t.Context(), test.args, test.dsn)
			assertError(t, err, test.expected)
			if strings.Contains(err.Error(), "fixture-secret") {
				t.Fatal("error disclosed credentials")
			}
		})
	}
}

func TestMigrationConnectionFallbackPolicy(t *testing.T) {
	t.Setenv("PGSSLMODE", "prefer")
	const url = "postgres://demo:fixture-secret@localhost/pudelkowo"
	for _, test := range []struct{ name, dsn, expected string }{
		{"default prefer", url, "fallback connections are unsupported"},
		{"explicit prefer", url + "?sslmode=prefer", "fallback connections are unsupported"},
		{"allow", url + "?sslmode=allow", "fallback connections are unsupported"},
		{"multiple hosts", strings.Replace(url, "localhost", "localhost,example.invalid", 1) + "?sslmode=disable", "fallback connections are unsupported"},
		{"disable", url + "?sslmode=disable", "target is absent from the bundled migrations"},
		{"require", url + "?sslmode=require", "target is absent from the bundled migrations"},
		{"verify-ca", url + "?sslmode=verify-ca", "target is absent from the bundled migrations"},
		{"verify-full", url + "?sslmode=verify-full", "target is absent from the bundled migrations"},
	} {
		t.Run(test.name, func(t *testing.T) {
			err := Release(t.Context(), []string{"--target", "1"}, test.dsn)
			assertError(t, err, test.expected)
			if strings.Contains(err.Error(), "fixture-secret") {
				t.Fatal("error disclosed credentials")
			}
		})
	}
}
