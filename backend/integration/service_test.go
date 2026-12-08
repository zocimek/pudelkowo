//go:build integration

package integration_test

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptrace"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	docker "github.com/moby/moby/client"
	"github.com/testcontainers/testcontainers-go"
	"github.com/testcontainers/testcontainers-go/modules/postgres"
	"github.com/testcontainers/testcontainers-go/network"
	"github.com/testcontainers/testcontainers-go/wait"
)

const (
	// Use the same multi-architecture index as the development database in compose.yaml.
	postgresImage   = "postgres:18.7@sha256:64c8b0d31e4ab6ea665e8426ea406a94bf52de3c05b3a4a8bf713704eefa9328"
	postgresAlias   = "smoke-postgres"
	postgresStart   = "/tmp/smoke-start-postgres"
	fixtureUser     = "smoke"
	fixturePassword = "smoke-fixture-only"
	fixtureDB       = "smoke"

	pingDeadline     = 500 * time.Millisecond
	runnerAllowance  = 500 * time.Millisecond
	pollInterval     = time.Second
	recoveryDeadline = 5 * pollInterval
	drainBudget      = 5 * time.Second
	exitDeadline     = drainBudget + time.Second
)

func TestServiceOutageRecoveryAndShutdown(t *testing.T) {
	ctx, cancel := context.WithTimeout(t.Context(), 4*time.Minute)
	defer cancel()

	smokeNetwork, err := network.New(ctx)
	testcontainers.CleanupNetwork(t, smokeNetwork)
	requireOK(t, "create disposable network", err)
	db, err := postgres.Run(ctx, postgresImage,
		postgres.WithUsername(fixtureUser), postgres.WithPassword(fixturePassword), postgres.WithDatabase(fixtureDB),
		network.WithNetwork([]string{postgresAlias}, smokeNetwork),
		// Bring up Docker DNS before starting the server so the refusal window is deterministic.
		testcontainers.WithEntrypoint("sh", "-c", `until [ -e "$1" ]; do sleep 0.1; done; shift; exec docker-entrypoint.sh "$@"`, "postgres-gate", postgresStart),
		testcontainers.CustomizeRequestOption(func(req *testcontainers.GenericContainerRequest) error {
			req.Started = false
			return nil
		}),
	)
	testcontainers.CleanupContainer(t, db)
	requireOK(t, "create stopped PostgreSQL container", err)

	service, err := testcontainers.Run(ctx, "",
		testcontainers.WithDockerfile(testcontainers.FromDockerfile{Context: buildService(t, ctx)}),
		network.WithNetwork(nil, smokeNetwork),
		testcontainers.WithEnv(map[string]string{
			"DATABASE_URL":     fmt.Sprintf("postgres://%s:%s@%s:5432/%s?sslmode=disable", fixtureUser, fixturePassword, postgresAlias, fixtureDB),
			"HTTP_ADDR":        "0.0.0.0:8080",
			"DB_PING_TIMEOUT":  pingDeadline.String(),
			"SHUTDOWN_TIMEOUT": drainBudget.String(),
		}),
		testcontainers.WithExposedPorts("8080/tcp"),
		testcontainers.WithWaitStrategy(wait.ForHTTP("/livez").WithPort("8080/tcp").WithPollInterval(pollInterval)),
	)
	testcontainers.CleanupContainer(t, service)
	requireOK(t, "start the built service while PostgreSQL is stopped", err)
	baseURL, err := service.PortEndpoint(ctx, "8080/tcp", "http")
	requireOK(t, "resolve the mapped service endpoint", err)

	transport := &http.Transport{DisableKeepAlives: true}
	defer transport.CloseIdleConnections()
	smoke := &serviceProbe{baseURL: baseURL, client: &http.Client{Transport: transport, Timeout: pingDeadline + runnerAllowance}}

	smoke.expectStatus(t, ctx, "/livez", http.StatusOK)
	smoke.expectStatus(t, ctx, "/readyz", http.StatusServiceUnavailable)
	requireOK(t, "start the PostgreSQL container with the server gated", db.Start(ctx))
	assertPostgresRefusesConnections(t, ctx, db)
	smoke.expectStatus(t, ctx, "/livez", http.StatusOK)
	smoke.expectStatus(t, ctx, "/readyz", http.StatusServiceUnavailable)
	requireOK(t, "release PostgreSQL startup", db.CopyToContainer(ctx, []byte("start\n"), postgresStart, 0o600))
	smoke.recover(t, ctx, db)
	assertApplicationSchemaAbsent(t, ctx, db)
	t.Log("the same service became ready before the application schema was initialized")

	stopBudget := 5 * time.Second
	requireOK(t, "stop PostgreSQL", db.Stop(ctx, &stopBudget))
	smoke.expectStatus(t, ctx, "/livez", http.StatusOK)
	smoke.expectStatus(t, ctx, "/readyz", http.StatusServiceUnavailable)
	requireOK(t, "restart the same PostgreSQL container", db.Start(ctx))
	smoke.recover(t, ctx, db)

	engine, err := testcontainers.NewDockerClientWithOpts(ctx)
	requireOK(t, "connect to the Docker engine", err)
	t.Cleanup(func() {
		if err := engine.Close(); err != nil {
			t.Error(err)
		}
	})

	paused := false
	pauseDB := func() {
		_, err := engine.ContainerPause(ctx, db.GetContainerID(), docker.ContainerPauseOptions{})
		requireOK(t, "pause PostgreSQL", err)
		paused = true
	}
	unpauseDB := func(ctx context.Context) error {
		_, err := engine.ContainerUnpause(ctx, db.GetContainerID(), docker.ContainerUnpauseOptions{})
		if err == nil {
			paused = false
		}
		return err
	}
	t.Cleanup(func() {
		if !paused {
			return
		}
		cleanupCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		if err := unpauseDB(cleanupCtx); err != nil {
			t.Errorf("unpause PostgreSQL before removing it: %v", err)
		}
	})

	pauseDB()
	smoke.expectStatus(t, ctx, "/livez", http.StatusOK)
	timeout := smoke.expectStatus(t, ctx, "/readyz", http.StatusServiceUnavailable)
	if timeout < pingDeadline-50*time.Millisecond || timeout > pingDeadline+runnerAllowance {
		t.Fatalf("paused PostgreSQL readiness response took %s, expected the %s ping deadline with up to %s runner overhead", timeout, pingDeadline, runnerAllowance)
	}
	t.Logf("paused PostgreSQL readiness returned 503 in %s", timeout)
	smoke.expectStatus(t, ctx, "/livez", http.StatusOK)
	requireOK(t, "unpause PostgreSQL", unpauseDB(ctx))
	smoke.recover(t, ctx, db)

	pauseDB()
	smoke.shutdownDuringProbe(t, ctx, engine, service, unpauseDB)

	// Verify the shutdown budget with PostgreSQL frozen through process exit.
	requireOK(t, "restart the service for the frozen database shutdown", service.Start(ctx))
	smoke.baseURL, err = service.PortEndpoint(ctx, "8080/tcp", "http")
	requireOK(t, "resolve the restarted service endpoint", err)
	smoke.recover(t, ctx, db)
	pauseDB()
	exitCode := smoke.shutdownDuringProbe(t, ctx, engine, service, nil)
	requireOK(t, "restore PostgreSQL after the frozen database shutdown", unpauseDB(ctx))

	logs, err := service.Logs(ctx)
	requireOK(t, "read service shutdown logs", err)
	output, err := io.ReadAll(io.LimitReader(logs, 32<<10))
	requireOK(t, "collect service shutdown logs", errors.Join(err, logs.Close()))
	if exitCode == 1 && !strings.Contains(string(output), `"reason":"shutdown deadline exceeded"`) {
		t.Fatal("service logs did not identify the exceeded shutdown deadline")
	}
	if strings.Contains(string(output), fixturePassword) || strings.Contains(string(output), "postgres://") {
		t.Fatal("service logs exposed database credentials")
	}
}

func (s *serviceProbe) shutdownDuringProbe(
	t *testing.T, ctx context.Context, engine *testcontainers.DockerClient, service testcontainers.Container,
	releasePing func(context.Context) error,
) int64 {
	t.Helper()
	requestWritten := make(chan time.Time, 1)
	probeResult := make(chan probeResponse, 1)
	probeCtx := httptrace.WithClientTrace(ctx, &httptrace.ClientTrace{WroteRequest: func(info httptrace.WroteRequestInfo) {
		if info.Err == nil {
			requestWritten <- time.Now()
		}
	}})
	go func() { probeResult <- s.get(probeCtx, "/readyz") }()
	var writtenAt time.Time
	select {
	case writtenAt = <-requestWritten:
	case result := <-probeResult:
		t.Fatalf("readiness request ended before transmission: %+v", result)
	case <-ctx.Done():
		t.Fatal(ctx.Err())
	}
	// Let the server receive the request while the database stays frozen.
	time.Sleep(100 * time.Millisecond)
	select {
	case result := <-probeResult:
		t.Fatalf("readiness request ended before SIGTERM: %+v", result)
	default:
	}
	stoppedAt := time.Now()
	stopCtx, cancelStop := context.WithTimeout(ctx, exitDeadline)
	defer cancelStop()
	_, err := engine.ContainerKill(stopCtx, service.GetContainerID(), docker.ContainerKillOptions{Signal: "SIGTERM"})
	requireOK(t, "signal the service while readiness is in flight", err)

	if releasePing != nil {
		// Release the ping once the listener closes and before the ping deadline.
		// TestDrainWithdrawsReadinessBeforePendingPingCompletes independently
		// proves that a successful ping returns 503 during the drain.
		drainCtx, cancelDrain := context.WithDeadline(stopCtx, writtenAt.Add(pingDeadline))
		defer cancelDrain()
		for s.get(drainCtx, "/livez").err == nil {
			select {
			case result := <-probeResult:
				t.Fatalf("readiness ended before draining started: %+v", result)
			case <-time.After(10 * time.Millisecond):
			}
		}
		requireOK(t, "listener closed before the readiness probe timed out", drainCtx.Err())
		requireOK(t, "restore PostgreSQL during the shutdown probe", releasePing(drainCtx))
	}
	select {
	case result := <-probeResult:
		if result.err != nil || result.status != http.StatusServiceUnavailable || result.body != "unavailable\n" {
			t.Fatalf("readiness during SIGTERM: %+v", result)
		}
	case <-stopCtx.Done():
		t.Fatal("in-flight readiness did not finish during shutdown")
	}

	exit := engine.ContainerWait(stopCtx, service.GetContainerID(), docker.ContainerWaitOptions{})
	select {
	case state := <-exit.Result:
		elapsed := time.Since(stoppedAt)
		validStatus := state.StatusCode == 0 || (releasePing == nil && state.StatusCode == 1)
		if state.Error != nil || !validStatus || elapsed > exitDeadline {
			t.Fatalf("unexpected service exit within %s: state %+v after %s", exitDeadline, state, elapsed)
		}
		t.Logf("service answered the in-flight readiness request and exited with code %d in %s", state.StatusCode, elapsed)
		return state.StatusCode
	case err := <-exit.Error:
		t.Fatalf("wait for service exit: %v", err)
	case <-stopCtx.Done():
		t.Fatalf("service did not exit within %s", exitDeadline)
	}
	return -1
}

func assertApplicationSchemaAbsent(t *testing.T, ctx context.Context, db *postgres.PostgresContainer) {
	t.Helper()
	dsn, err := db.ConnectionString(ctx, "sslmode=disable")
	requireOK(t, "resolve independent PostgreSQL endpoint", err)
	queryCtx, cancel := context.WithTimeout(ctx, pingDeadline)
	defer cancel()
	conn, err := pgx.Connect(queryCtx, dsn)
	requireOK(t, "connect to verify the uninitialized database", err)
	defer func() {
		if err := conn.Close(queryCtx); err != nil {
			t.Errorf("close the independent PostgreSQL connection: %v", err)
		}
	}()

	var absent bool
	requireOK(t, "check the PostgreSQL catalog for the application schema",
		conn.QueryRow(queryCtx, "select to_regnamespace('pudelkowo') is null").Scan(&absent))
	if !absent {
		t.Fatal("expected readiness to recover with the application schema absent")
	}
}

func assertPostgresRefusesConnections(t *testing.T, ctx context.Context, db *postgres.PostgresContainer) {
	t.Helper()
	// Use the service's exact destination from the same Docker network. Bash's
	// TCP redirection reports the socket error in the C locale.
	status, stream, err := db.Exec(ctx, []string{"env", "LC_ALL=C", "bash", "-c", `exec 3<>/dev/tcp/"$1"/5432`, "postgres-refusal", postgresAlias})
	requireOK(t, "connect to the gated PostgreSQL socket", err)
	output, err := io.ReadAll(io.LimitReader(stream, 4096))
	requireOK(t, "read the TCP connection diagnostic", err)
	if status != 1 || !strings.Contains(string(output), "Connection refused") {
		t.Fatalf("expected ECONNREFUSED from %s:5432, got exit %d: %s", postgresAlias, status, output)
	}
	t.Logf("verified ECONNREFUSED from %s:5432 before probing readiness", postgresAlias)
}

func buildService(t *testing.T, ctx context.Context) string {
	t.Helper()
	dir := t.TempDir()
	build := exec.CommandContext(ctx, "go", "build", "-o", filepath.Join(dir, "service"), "./cmd/service")
	build.Dir = ".."
	build.Env = append(os.Environ(), "GOOS=linux", "GOARCH="+runtime.GOARCH, "CGO_ENABLED=0")
	if output, err := build.CombinedOutput(); err != nil {
		t.Fatalf("build linux service: %v\n%s", err, output)
	}
	requireOK(t, "write service container recipe", os.WriteFile(filepath.Join(dir, "Dockerfile"), []byte("FROM scratch\nCOPY service /service\nENTRYPOINT [\"/service\"]\n"), 0o600))
	return dir
}

type serviceProbe struct {
	baseURL string
	client  *http.Client
}

type probeResponse struct {
	status int
	body   string
	err    error
}

func (s *serviceProbe) get(ctx context.Context, route string) probeResponse {
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, s.baseURL+route, nil)
	if err != nil {
		return probeResponse{err: err}
	}
	response, err := s.client.Do(request)
	if err != nil {
		return probeResponse{err: err}
	}
	body, err := io.ReadAll(io.LimitReader(response.Body, 256))
	return probeResponse{status: response.StatusCode, body: string(body), err: errors.Join(err, response.Body.Close())}
}

func (s *serviceProbe) expectStatus(t *testing.T, ctx context.Context, route string, status int) time.Duration {
	t.Helper()
	started := time.Now()
	result := s.get(ctx, route)
	if result.err != nil || result.status != status {
		t.Fatalf("expected %s to return %d, got %+v", route, status, result)
	}
	return time.Since(started)
}

func (s *serviceProbe) recover(t *testing.T, ctx context.Context, db *postgres.PostgresContainer) {
	t.Helper()
	dsn, err := db.ConnectionString(ctx, "sslmode=disable")
	requireOK(t, "resolve independent PostgreSQL endpoint", err)

	// Connect through the database's mapped port using a fresh connection, outside
	// the service network and pool. Start the readiness clock only once SQL works.
	observeCtx, cancel := context.WithTimeout(ctx, time.Minute)
	defer cancel()
	observePoll := time.NewTicker(pollInterval)
	defer observePoll.Stop()
	for {
		s.expectStatus(t, observeCtx, "/livez", http.StatusOK)
		attempt, cancel := context.WithTimeout(observeCtx, pingDeadline)
		conn, err := pgx.Connect(attempt, dsn)
		if err == nil {
			var version string
			err = conn.QueryRow(attempt, "show server_version").Scan(&version)
			_ = conn.Close(attempt)
			if err == nil && !strings.HasPrefix(version, "18.7 ") && version != "18.7" {
				t.Fatalf("expected PostgreSQL 18.7, got %q", version)
			}
		}
		cancel()
		if err == nil {
			break
		}
		select {
		case <-observePoll.C:
		case <-observeCtx.Done():
			t.Fatalf("independent PostgreSQL connection did not recover: %v", err)
		}
	}

	started := time.Now()
	recoveryCtx, cancel := context.WithTimeout(ctx, recoveryDeadline)
	defer cancel()
	recoveryPoll := time.NewTicker(pollInterval)
	defer recoveryPoll.Stop()
	for {
		s.expectStatus(t, recoveryCtx, "/livez", http.StatusOK)
		result := s.get(recoveryCtx, "/readyz")
		if result.err == nil && result.status == http.StatusOK && result.body == "ok\n" {
			t.Logf("readiness recovered in %s after independent database query succeeded", time.Since(started))
			return
		}
		if result.err != nil || result.status != http.StatusServiceUnavailable || result.body != "unavailable\n" {
			t.Fatalf("unexpected readiness response during database recovery: %+v", result)
		}
		select {
		case <-recoveryPoll.C:
		case <-recoveryCtx.Done():
			t.Fatalf("readiness did not recover within %s of the independent database connection", recoveryDeadline)
		}
	}
}

func requireOK(t *testing.T, operation string, err error) {
	t.Helper()
	if err != nil {
		t.Fatalf("%s: %v", operation, err)
	}
}
