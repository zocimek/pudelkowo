package service

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net"
	"net/http"
	"strings"
	"sync"
	"syscall"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

func TestRunEntrypointRejectsInvalidSettings(t *testing.T) {
	t.Setenv("HTTP_ADDR", "")
	if status := Run(); status != 1 {
		t.Fatalf("entry point exited with %d, want 1", status)
	}
}

func TestRunStartupFailures(t *testing.T) {
	startupError := errors.New("underlying error with deliberate-secret")
	for _, test := range []struct {
		name, message, key, value string
		wantListen, wantPool      bool
		bindError                 error
	}{
		{"settings", "invalid service settings", "reason", "DATABASE_URL must be a valid PostgreSQL URL with a host and database name", false, false, nil},
		{"listener", "could not bind service listener", "setting", "HTTP_ADDR", true, false, startupError},
		{"occupied address", "could not bind service listener", "reason", "address in use", true, false, fmt.Errorf("bind deliberate-secret: %w", syscall.EADDRINUSE)},
		{"pool", "could not initialize database pool", "setting", "DATABASE_URL", true, true, nil},
	} {
		t.Run(test.name, func(t *testing.T) {
			var logOutput bytes.Buffer
			listener := newPipeListener()
			calledListen, calledPool := false, false
			lookup := settingsEnv(map[string]string{"DATABASE_URL": testDatabase})
			if !test.wantListen {
				lookup = settingsEnv(nil)
			}
			listen := func(network, address string) (net.Listener, error) {
				calledListen = true
				if network != "tcp" || address != "127.0.0.1:8080" {
					t.Fatalf("unexpected bind %s %s", network, address)
				}
				if !test.wantPool {
					return nil, test.bindError
				}
				return listener, nil
			}
			openPool := func(context.Context, *pgxpool.Config) (*pgxpool.Pool, error) {
				calledPool = true
				return nil, startupError
			}
			logger := slog.New(slog.NewJSONHandler(&logOutput, nil))

			if status := run(context.Background(), lookup, listen, openPool, logger); status != 1 {
				t.Fatalf("startup failure exited with %d, want 1", status)
			}
			if calledListen != test.wantListen || calledPool != test.wantPool {
				t.Fatalf("unexpected startup side effects: listen=%t open pool=%t", calledListen, calledPool)
			}
			if test.wantPool {
				await(t, listener.closed)
			}
			if strings.Contains(logOutput.String(), "deliberate-secret") {
				t.Fatal("startup log disclosed a credential")
			}
			var record map[string]string
			if err := json.Unmarshal(logOutput.Bytes(), &record); err != nil {
				t.Fatal(err)
			}
			if record["level"] != "ERROR" || record["msg"] != test.message || record[test.key] != test.value {
				t.Fatalf("unexpected log record %v", record)
			}
		})
	}
}

func TestRunStartsAndStopsWithAnUnreachableDatabase(t *testing.T) {
	listener := newPipeListener()
	t.Cleanup(func() { _ = listener.Close() })
	ctx, stop := context.WithCancel(context.Background())
	defer stop()
	var logOutput bytes.Buffer
	logger := slog.New(slog.NewJSONHandler(&logOutput, nil))
	exit := make(chan int, 1)
	opened := make(chan *pgxpool.Pool, 1)
	go func() {
		exit <- run(ctx,
			settingsEnv(map[string]string{"DATABASE_URL": "postgres://learner@127.0.0.1:1/exercises?sslmode=disable"}),
			func(string, string) (net.Listener, error) { return listener, nil },
			func(ctx context.Context, config *pgxpool.Config) (*pgxpool.Pool, error) {
				pool, err := pgxpool.NewWithConfig(ctx, config)
				opened <- pool
				return pool, err
			},
			logger,
		)
	}()
	pool := await(t, opened)
	if pool == nil {
		t.Fatal("pool construction required a database connection")
	}
	assertHTTPResponse(t, startRequest(t, listener, http.MethodGet, "/livez"), http.StatusOK, "ok\n")
	assertHTTPResponse(t, startRequest(t, listener, http.MethodGet, "/readyz"), http.StatusServiceUnavailable, "unavailable\n")
	assertHTTPResponse(t, startRequest(t, listener, http.MethodPost, "/fixture/1"), http.StatusNotFound, "{\"message\":\"Not Found\"}\n")
	stop()
	if status := await(t, exit); status != 0 {
		t.Fatalf("service exited with %d, want 0", status)
	}
	if err := pool.Ping(context.Background()); err == nil || !strings.Contains(err.Error(), "closed pool") {
		t.Fatalf("pool can still be used after exit: %v", err)
	}
	if !strings.Contains(logOutput.String(), "\"msg\":\"service stopped\"") {
		t.Fatal("missing structured service stopped log")
	}
}

func TestRunReportsUnexpectedListenerFailure(t *testing.T) {
	listener := newPipeListener()
	if err := listener.Close(); err != nil {
		t.Fatal(err)
	}
	var logOutput bytes.Buffer
	logger := slog.New(slog.NewJSONHandler(&logOutput, nil))
	status := run(context.Background(),
		settingsEnv(map[string]string{"DATABASE_URL": testDatabase}),
		func(string, string) (net.Listener, error) { return listener, nil },
		pgxpool.NewWithConfig, logger,
	)
	if status != 1 || !strings.Contains(logOutput.String(), "\"reason\":\"HTTP listener stopped unexpectedly\"") {
		t.Fatalf("listener failure exited with %d and log %s", status, logOutput.String())
	}
}

func TestDrainWithdrawsReadinessBeforePendingPingCompletes(t *testing.T) {
	pending := make(chan context.Context, 1)
	release := make(chan struct{})
	probes := newHealth(func(ctx context.Context) error {
		pending <- ctx
		<-release
		return nil
	}, time.Second)
	listener := newPipeListener()
	ctx, stop := context.WithCancel(context.Background())
	defer stop()
	releasePing := sync.OnceFunc(func() { close(release) })
	t.Cleanup(releasePing)

	poolClosed := make(chan struct{})
	done := make(chan error, 1)
	go func() {
		done <- serve(ctx, listener, probes, probes.routes(), func() { close(poolClosed) }, time.Second)
	}()
	request := startRequest(t, listener, http.MethodGet, "/readyz")
	requestContext := await(t, pending)
	stop()
	await(t, listener.closed)
	if err := requestContext.Err(); err != nil {
		t.Fatalf("gracefully draining request was cancelled before its deadline: %v", err)
	}

	assertProbe(t, probes.routes(), context.Background(), "/readyz", http.StatusServiceUnavailable, "unavailable\n")
	releasePing()
	assertHTTPResponse(t, request, http.StatusServiceUnavailable, "unavailable\n")
	if err := await(t, done); err != nil {
		t.Fatal(err)
	}
	await(t, poolClosed)
}

func TestShutdownCancelsRequestsAtDrainDeadline(t *testing.T) {
	pending := make(chan struct{})
	cancelled := make(chan error, 1)
	probes := newHealth(func(ctx context.Context) error {
		close(pending)
		<-ctx.Done()
		cancelled <- ctx.Err()
		return ctx.Err()
	}, time.Second)
	listener := newPipeListener()
	ctx, stop := context.WithCancel(context.Background())
	defer stop()

	poolClosed := make(chan struct{})
	done := make(chan error, 1)
	const budget = 100 * time.Millisecond
	go func() {
		done <- serve(ctx, listener, probes, probes.routes(), func() { close(poolClosed) }, budget)
	}()
	startRequest(t, listener, http.MethodGet, "/readyz")
	await(t, pending)
	start := time.Now()
	stop()
	if err := await(t, done); err == nil || err.Error() != "shutdown deadline exceeded" {
		t.Fatalf("shutdown got %v, want deadline failure", err)
	}
	if elapsed := time.Since(start); elapsed > budget+250*time.Millisecond {
		t.Fatalf("shutdown took %v with a %v budget and 250ms test allowance", elapsed, budget)
	}
	if err := await(t, cancelled); !errors.Is(err, context.Canceled) {
		t.Fatalf("serving request got %v, want cancellation at shutdown deadline", err)
	}
	await(t, poolClosed)
}

func TestShutdownDeadlineBoundsPoolCloseAfterCleanDrain(t *testing.T) {
	probes := newHealth(func(context.Context) error { return nil }, time.Second)
	listener := newPipeListener()
	ctx, stop := context.WithCancel(context.Background())
	defer stop()

	closeStarted := make(chan struct{})
	release := make(chan struct{})
	defer close(release)
	done := make(chan error, 1)
	go func() {
		done <- serve(ctx, listener, probes, probes.routes(), func() {
			close(closeStarted)
			<-release
		}, 30*time.Millisecond)
	}()
	assertHTTPResponse(t, startRequest(t, listener, http.MethodGet, "/livez"), http.StatusOK, "ok\n")
	stop()
	await(t, closeStarted)
	if err := await(t, done); err == nil || err.Error() != "shutdown deadline exceeded" {
		t.Fatalf("shutdown got %v, want deadline failure while closing pool", err)
	}
}

func TestShutdownReportsListenerCloseFailure(t *testing.T) {
	probes := newHealth(func(context.Context) error { return nil }, time.Second)
	listener := newPipeListener()
	ctx, stop := context.WithCancel(context.Background())
	defer stop()

	done := make(chan error, 1)
	poolClosed := make(chan struct{})
	go func() {
		done <- serve(ctx, closingErrorListener{listener}, probes, probes.routes(), func() { close(poolClosed) }, time.Second)
	}()
	assertHTTPResponse(t, startRequest(t, listener, http.MethodGet, "/livez"), http.StatusOK, "ok\n")
	stop()
	if err := await(t, done); err == nil || err.Error() != "HTTP listener did not shut down cleanly" {
		t.Fatalf("shutdown got %v, want redacted listener close error", err)
	}
	await(t, poolClosed)
}

type closingErrorListener struct{ net.Listener }

func (l closingErrorListener) Close() error {
	_ = l.Listener.Close()
	return errors.New("underlying error with deliberate-secret")
}

type pipeListener struct {
	connections   chan net.Conn
	closed        chan struct{}
	closeListener func()
}

func newPipeListener() *pipeListener {
	listener := &pipeListener{connections: make(chan net.Conn), closed: make(chan struct{})}
	listener.closeListener = sync.OnceFunc(func() { close(listener.closed) })
	return listener
}

func (l *pipeListener) Accept() (net.Conn, error) {
	select {
	case connection := <-l.connections:
		return connection, nil
	case <-l.closed:
		return nil, net.ErrClosed
	}
}

func (l *pipeListener) Close() error {
	l.closeListener()
	return nil
}

func (l *pipeListener) Addr() net.Addr { return &net.TCPAddr{} }

func startRequest(t *testing.T, listener *pipeListener, method, path string) net.Conn {
	t.Helper()
	client, server := net.Pipe()
	t.Cleanup(func() {
		_ = client.Close()
		_ = server.Close()
	})
	if err := client.SetDeadline(time.Now().Add(2 * time.Second)); err != nil {
		t.Fatal(err)
	}
	select {
	case listener.connections <- server:
	case <-time.After(2 * time.Second):
		t.Fatal("server did not accept the test connection")
	}
	if _, err := io.WriteString(client, method+" "+path+" HTTP/1.1\r\nHost: local\r\nConnection: close\r\n\r\n"); err != nil {
		t.Fatal(err)
	}
	return client
}

func assertHTTPResponse(t *testing.T, client net.Conn, status int, body string) {
	t.Helper()
	response, err := http.ReadResponse(bufio.NewReader(client), &http.Request{Method: http.MethodGet})
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = response.Body.Close() }()
	content, err := io.ReadAll(response.Body)
	if err != nil {
		t.Fatal(err)
	}
	if response.StatusCode != status || string(content) != body {
		t.Fatalf("got HTTP %d with %q, want %d with %q", response.StatusCode, content, status, body)
	}
}

func await[T any](t *testing.T, value <-chan T) T {
	t.Helper()
	select {
	case result := <-value:
		return result
	case <-time.After(2 * time.Second):
		t.Fatal("timed out waiting for service")
		var zero T
		return zero
	}
}

func TestParentPipeCancelsOnlyUnderQASupervision(t *testing.T) {
	unconfigured := func(string) (string, bool) { return "", false }
	unexpectedRead := readerFunc(func([]byte) (int, error) {
		t.Error("unsupervised service read stdin")
		return 0, io.EOF
	})
	watchParent(unconfigured, unexpectedRead, func() {})
	configured := func(name string) (string, bool) { return "1", name == "PUDELKOWO_QA_LIFELINE" }
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	reader, writer := io.Pipe()
	t.Cleanup(func() {
		if err := reader.Close(); err != nil {
			t.Errorf("close supervisor pipe: %v", err)
		}
	})
	watchParent(configured, reader, cancel)
	select {
	case <-ctx.Done():
		t.Fatal("service stopped while the supervisor held the pipe open")
	default:
	}
	if err := writer.Close(); err != nil {
		t.Fatal(err)
	}
	select {
	case <-ctx.Done():
	case <-time.After(time.Second):
		t.Fatal("closing the supervisor pipe did not cancel the service")
	}
}

type readerFunc func([]byte) (int, error)

func (read readerFunc) Read(buffer []byte) (int, error) { return read(buffer) }

func TestRunOpensOrRejectsQAMailboxBeforeServing(t *testing.T) {
	for _, test := range []struct {
		name     string
		checkout string
		exit     int
		log      string
	}{
		{"missing mailbox parents", t.TempDir(), 1, "could not initialize synthetic account QA"},
		{"ready QA mailbox", qaCheckout(t), 0, "service listener ready"},
	} {
		t.Run(test.name, func(t *testing.T) {
			ctx, stop := context.WithCancel(t.Context())
			stop()
			listener := newPipeListener()
			lookup := settingsEnv(map[string]string{
				"DATABASE_URL": testDatabase, "HTTP_ADDR": "127.0.0.1:0",
				"PUDELKOWO_QA_ACCOUNTS": "1", "PUDELKOWO_QA_LIFELINE": "1",
				"PUDELKOWO_QA_ORIGIN": qaOrigin, "PUDELKOWO_QA_CHECKOUT": test.checkout,
			})
			var pool *pgxpool.Pool
			open := func(ctx context.Context, config *pgxpool.Config) (p *pgxpool.Pool, err error) {
				pool, err = pgxpool.NewWithConfig(ctx, config)
				return pool, err
			}
			var records bytes.Buffer
			logger := slog.New(slog.NewJSONHandler(&records, nil))
			exit := run(ctx, lookup, func(string, string) (net.Listener, error) { return listener, nil }, open, logger)
			if exit != test.exit || !strings.Contains(records.String(), test.log) {
				t.Fatalf("unexpected startup result %d: %s", exit, records.String())
			}
			await(t, listener.closed)
			if pool == nil {
				t.Fatal("startup did not construct a pool")
			}
			if err := pool.Ping(t.Context()); err == nil || !strings.Contains(err.Error(), "closed pool") {
				t.Fatal("startup did not close the pool")
			}
		})
	}
}
