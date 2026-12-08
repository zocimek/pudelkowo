//go:build integration

package integration_test

import (
	"bufio"
	"context"
	"encoding/json"
	"io/fs"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/zocimek/pudelkowo/backend/db"
)

// buildRehearsalRelease compiles the service with a frozen fixture contract in
// a scratch module. The same migration bundle is embedded by its operator.
func buildRehearsalRelease(t *testing.T, ctx context.Context, release, bundle string) (serviceBin, operatorBin string) {
	t.Helper()
	stage := t.TempDir()
	for _, path := range []string{"cmd", "db", "internal"} {
		requireOK(t, "copy backend "+path, os.CopyFS(filepath.Join(stage, path), os.DirFS(filepath.Join("..", path))))
	}
	for source, dest := range map[string]string{
		"../go.mod":                "go.mod",
		"../go.sum":                "go.sum",
		"testdata/release/main.go": "cmd/service/main.go",
		filepath.Join("testdata/release", release, "schema.go"): "internal/service/schema.go",
	} {
		bytes, err := os.ReadFile(source)
		requireOK(t, "read "+source, err)
		requireOK(t, "stage "+dest, os.WriteFile(filepath.Join(stage, dest), bytes, 0o600))
	}
	bindings := filepath.Join("testdata/release", release, "fixturequeries")
	requireOK(t, "stage frozen typed fixture reader", os.CopyFS(filepath.Join(stage, "internal/fixturequeries"), os.DirFS(bindings)))
	migrations := filepath.Join(stage, "db", "migrations")
	requireOK(t, "replace only the scratch module's embedded migrations", os.RemoveAll(migrations))
	requireOK(t, "stage the chosen rehearsal bundle", os.CopyFS(migrations, os.DirFS(bundle)))

	contract := exec.CommandContext(ctx, "go", "test", "-run", "^TestReleaseCompatibilityContract$", "./internal/service")
	contract.Dir = stage
	if output, err := contract.CombinedOutput(); err != nil {
		t.Fatalf("check %s fixture compatibility contract: %v\n%s", release, err, output)
	}

	build := exec.CommandContext(ctx, "go", "build", "-o", ".", "./cmd/service", "./cmd/migrate")
	build.Dir = stage
	if output, err := build.CombinedOutput(); err != nil {
		t.Fatalf("build %s fixture service and operator: %v\n%s", release, err, output)
	}
	return filepath.Join(stage, "service"), filepath.Join(stage, "migrate")
}

func startRehearsalService(t *testing.T, ctx context.Context, binary, runtimeDSN string) *serviceProbe {
	t.Helper()
	service := exec.Command(binary)
	service.Env = append(os.Environ(),
		"DATABASE_URL="+runtimeDSN,
		"HTTP_ADDR=127.0.0.1:0",
		"PUDELKOWO_QA_LIFELINE=1",
		"DB_PING_TIMEOUT="+pingDeadline.String(),
		"SHUTDOWN_TIMEOUT="+drainBudget.String(),
	)
	lifeline, err := service.StdinPipe()
	requireOK(t, "open fixture service lifeline", err)
	logs, err := service.StderrPipe()
	requireOK(t, "open fixture service logs", err)
	requireOK(t, "start fixture service", service.Start())
	t.Cleanup(func() {
		_ = lifeline.Close()
		done := make(chan error, 1)
		go func() { done <- service.Wait() }()
		select {
		case err := <-done:
			requireOK(t, "stop fixture service", err)
		case <-time.After(exitDeadline):
			_ = service.Process.Kill()
			t.Errorf("fixture service exceeded its shutdown budget: %v", <-done)
		}
	})

	address := make(chan string, 1)
	go func() {
		defer close(address)
		scanner := bufio.NewScanner(logs)
		for scanner.Scan() {
			var record struct {
				Message string `json:"msg"`
				Address string `json:"address"`
			}
			if json.Unmarshal(scanner.Bytes(), &record) == nil && record.Message == "service listener ready" {
				address <- record.Address
			}
		}
	}()
	select {
	case listen := <-address:
		if listen == "" {
			t.Fatal("fixture service exited before reporting its listener")
		}
		client := &http.Client{Timeout: pingDeadline + runnerAllowance}
		t.Cleanup(client.CloseIdleConnections)
		return &serviceProbe{baseURL: "http://" + listen, client: client}
	case <-ctx.Done():
		t.Fatal(ctx.Err())
	}
	return nil
}

func readRehearsalSentinel(ctx context.Context, binary, runtimeDSN string) processResult {
	query := exec.CommandContext(ctx, binary, "read-sentinel")
	query.Env = append(os.Environ(), "DATABASE_URL="+runtimeDSN)
	output, err := query.CombinedOutput()
	return processResult{string(output), err}
}

func assertRehearsalSentinel(t *testing.T, ctx context.Context, binary, runtimeDSN, expected string) {
	t.Helper()
	result := readRehearsalSentinel(ctx, binary, runtimeDSN)
	assertProcess(t, result, "")
	if result.output != expected+"\n" {
		t.Fatalf("fixture read returned %q, want %q", result.output, expected)
	}
}

const (
	rehearsalMigrator = "rehearsal_migrator"
	rehearsalPassword = "rehearsal-migrator-fixture-only"
	originalSentinel  = "original release sentinel"
)

func provisionRehearsal(t *testing.T, ctx context.Context, admin *pgx.Conn) {
	t.Helper()
	for _, path := range []string{"../db/bootstrap/schema.sql", "../db/testdata/bootstrap/schema.sql"} {
		schema, err := os.ReadFile(path)
		requireOK(t, "read "+path, err)
		_, err = admin.Exec(ctx, string(schema))
		requireOK(t, "apply "+path, err)
	}
	provisionRehearsalLogins(t, ctx, admin)
}

func provisionRehearsalLogins(t *testing.T, ctx context.Context, admin *pgx.Conn) {
	t.Helper()
	for _, statement := range []string{
		"CREATE ROLE " + rehearsalMigrator + " LOGIN PASSWORD '" + rehearsalPassword + "'",
		"GRANT pudelkowo_owner TO " + rehearsalMigrator + " WITH INHERIT FALSE",
		"CREATE ROLE " + runtimeUser + " LOGIN PASSWORD '" + runtimePassword + "' IN ROLE pudelkowo_runtime",
	} {
		_, err := admin.Exec(ctx, statement)
		requireOK(t, "provision distinct rehearsal logins", err)
	}
}

func rehearsalBundle(t *testing.T) string {
	t.Helper()
	bundle := t.TempDir()
	production, err := fs.Sub(db.Files, "migrations")
	requireOK(t, "open production migrations", err)
	requireOK(t, "copy the exact embedded production stream", os.CopyFS(bundle, production))
	return bundle
}

func previousRehearsalBundle(t *testing.T) string {
	t.Helper()
	bundle := rehearsalBundle(t)
	const baseRevision = "20261208000100_fixture_sentinel.sql"
	a, err := os.ReadFile("../db/testdata/migrations/" + baseRevision)
	requireOK(t, "read frozen fixture A", err)
	requireOK(t, "stage fixture A", os.WriteFile(filepath.Join(bundle, baseRevision), a, 0o600))
	return bundle
}

func runRehearsalOperator(ctx context.Context, binary, migratorDSN string, target int64) processResult {
	command := exec.CommandContext(ctx, binary, "--target", strconv.FormatInt(target, 10))
	command.Env = append(os.Environ(), "MIGRATOR_DATABASE_URL="+migratorDSN)
	output, err := command.CombinedOutput()
	return processResult{string(output), err}
}

func seedRehearsalA(t *testing.T, ctx context.Context, admin *pgx.Conn) {
	t.Helper()
	_, err := admin.Exec(ctx, "INSERT INTO rehearsal.sentinel (id, value) VALUES (7, $1), (12, 'second original row')", originalSentinel)
	requireOK(t, "seed fixture A", err)
}
