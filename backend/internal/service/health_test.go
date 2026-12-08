package service

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestHealthReportsOutageAndRecovery(t *testing.T) {
	databaseError := errors.New("connection failed with deliberate-secret")
	calls := 0
	probes := newHealth(func(context.Context) error {
		calls++
		if calls == 1 {
			return databaseError
		}
		return nil
	}, time.Second)
	handler := probes.routes()

	assertProbe(t, handler, context.Background(), "/livez", http.StatusOK, "ok\n")
	assertProbe(t, handler, context.Background(), "/readyz", http.StatusServiceUnavailable, "unavailable\n")
	assertProbe(t, handler, context.Background(), "/livez", http.StatusOK, "ok\n")
	assertProbe(t, handler, context.Background(), "/readyz", http.StatusOK, "ok\n")
	if calls != 2 {
		t.Fatalf("only the two readiness requests should ping PostgreSQL, got %d calls", calls)
	}

	request := httptest.NewRequest(http.MethodPost, "/readyz", nil)
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, request)
	if response.Code != http.StatusMethodNotAllowed || calls != 2 {
		t.Fatalf("non-GET readiness request got HTTP %d with %d database calls", response.Code, calls)
	}
}

func TestLateSuccessfulPingIsUnavailable(t *testing.T) {
	outcome := make(chan error, 1)
	handler := newHealth(func(ctx context.Context) error {
		select {
		case <-ctx.Done():
			outcome <- ctx.Err()
		case <-time.After(time.Second):
			outcome <- errors.New("probe exceeded test allowance")
		}
		return nil
	}, 10*time.Millisecond).routes()

	assertProbe(t, handler, context.Background(), "/readyz", http.StatusServiceUnavailable, "unavailable\n")
	if err := <-outcome; !errors.Is(err, context.DeadlineExceeded) {
		t.Fatalf("database ping context got %v, want deadline exceeded", err)
	}
}

func TestReadinessInheritsRequestCancellation(t *testing.T) {
	outcome := make(chan error, 1)
	handler := newHealth(func(ctx context.Context) error {
		outcome <- ctx.Err()
		return nil
	}, time.Second).routes()
	ctx, cancel := context.WithCancel(context.Background())
	cancel()

	assertProbe(t, handler, ctx, "/readyz", http.StatusServiceUnavailable, "unavailable\n")
	if err := <-outcome; !errors.Is(err, context.Canceled) {
		t.Fatalf("database ping context got %v, want cancelled", err)
	}
}

func assertProbe(t *testing.T, handler http.Handler, ctx context.Context, path string, status int, body string) {
	t.Helper()
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, httptest.NewRequestWithContext(ctx, http.MethodGet, path, nil))
	if response.Code != status || response.Body.String() != body {
		t.Fatalf("%s got HTTP %d with %q, want %d with %q", path, response.Code, response.Body.String(), status, body)
	}
	if contentType := response.Header().Get("Content-Type"); contentType != "text/plain; charset=UTF-8" {
		t.Fatalf("%s content type got %q", path, contentType)
	}
}
