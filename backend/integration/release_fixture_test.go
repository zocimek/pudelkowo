//go:build integration

package integration_test

import (
	"bufio"
	"context"
	"encoding/json"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
	"time"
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
	migrations := filepath.Join(stage, "db", "migrations")
	requireOK(t, "replace only the scratch module's embedded migrations", os.RemoveAll(migrations))
	requireOK(t, "stage the chosen rehearsal bundle", os.CopyFS(migrations, os.DirFS(bundle)))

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
