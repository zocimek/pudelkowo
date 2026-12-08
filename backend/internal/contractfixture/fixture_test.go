package contractfixture

import (
	"errors"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/labstack/echo/v5"
	"github.com/oapi-codegen/nullable"

	"github.com/zocimek/pudelkowo/backend/internal/contractfixture/generated"
)

const fixtureSpec = "../../../contracts/fixtures/interop/openapi.yaml"

func TestProbePreservesCountStates(t *testing.T) {
	for _, test := range []struct {
		name, state string
		count       nullable.Nullable[int]
		value       *int
	}{
		{name: "absent", state: "absent"},
		{name: "null", state: "explicit-null", count: nullable.NewNullNullable[int]()},
		{name: "zero", state: "value", count: nullable.NewNullableWithValue(0), value: new(0)},
		{name: "seven", state: "value", count: nullable.NewNullableWithValue(7), value: new(7)},
	} {
		t.Run(test.name, func(t *testing.T) {
			response, err := (Probe{}).ProbeFixture(t.Context(), generated.ProbeFixtureRequestObject{
				Probe: 2,
				Body:  &generated.ProbeRequest{Mode: generated.Check, Labels: []string{"first", "second"}, Count: test.count},
			})
			if err != nil {
				t.Fatal(err)
			}
			result, ok := response.(generated.ProbeFixture200JSONResponse)
			if !ok || result.Probe != 2 || result.Mode != "check" || len(result.Labels) != 2 ||
				result.Labels[0] != "first" || result.Labels[1] != "second" || string(result.CountState) != test.state {
				t.Fatalf("unexpected probe response: %+v", response)
			}
			if test.value == nil {
				if result.CountValue != nil {
					t.Fatalf("unexpected countValue: %d", *result.CountValue)
				}
			} else if result.CountValue == nil || *result.CountValue != *test.value {
				t.Fatalf("want countValue %d, got %+v", *test.value, result)
			}
		})
	}
}

func TestNewLoadsContractAndValidatesOperation(t *testing.T) {
	if _, err := New(filepath.Join(t.TempDir(), "missing.yaml"), Probe{}); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("expected a missing-contract error, got %v", err)
	}
	var validation atomic.Int32
	router, err := New(fixtureSpec, Probe{}, markValidated(&validation))
	if err != nil {
		t.Fatal(err)
	}
	for _, test := range []struct {
		mode      string
		want      int
		validated int32
	}{
		{mode: "sample", want: http.StatusOK, validated: 1},
		{mode: "not-an-enum-member", want: http.StatusBadRequest},
	} {
		before := validation.Load()
		request := httptest.NewRequest(http.MethodPost, "/fixture/1", strings.NewReader(`{"mode":"`+test.mode+`","labels":["x"]}`))
		request.Header.Set("Content-Type", "application/json")
		response := httptest.NewRecorder()
		router.ServeHTTP(response, request)
		if response.Code != test.want {
			t.Fatalf("mode %q got %d: %s", test.mode, response.Code, response.Body)
		}
		if delta := validation.Load() - before; delta != test.validated {
			t.Fatalf("mode %q recorded %d validation passes, want %d", test.mode, delta, test.validated)
		}
	}
}

func markValidated(counter *atomic.Int32) echo.MiddlewareFunc {
	return func(next echo.HandlerFunc) echo.HandlerFunc {
		return func(c *echo.Context) error {
			counter.Add(1)
			return next(c)
		}
	}
}

// TestServeFixture is started explicitly from a compiled Go test binary.
func TestServeFixture(t *testing.T) {
	address := os.Getenv("PUDELKOWO_FIXTURE_ADDR")
	if address == "" {
		t.Skip("only used by the HTTP interoperability suite")
	}
	host, _, err := net.SplitHostPort(address)
	if err != nil || host != "127.0.0.1" {
		t.Fatalf("fixture address must be an IPv4 loopback address with a port: %q", address)
	}
	static := os.Getenv("PUDELKOWO_FIXTURE_STATIC")
	var observations []bool
	var observationsMu sync.Mutex
	observeCookie := func(next echo.HandlerFunc) echo.HandlerFunc {
		return func(c *echo.Context) error {
			_, err := c.Request().Cookie("fixture_credentials")
			observationsMu.Lock()
			observations = append(observations, err == nil)
			observationsMu.Unlock()
			return next(c)
		}
	}
	router, err := New(os.Getenv("PUDELKOWO_FIXTURE_SPEC"), Probe{}, observeCookie)
	if err != nil {
		t.Fatal(err)
	}
	router.GET("/readyz", func(c *echo.Context) error { return c.NoContent(http.StatusOK) })
	if static != "" {
		// Avoid a root wildcard that would match GET /fixture/1.
		router.GET("/", echo.StaticFileHandler("index.html", os.DirFS(static)))
		router.StaticFS("/assets", os.DirFS(filepath.Join(static, "assets")))
		router.GET("/cookie-observations", func(c *echo.Context) error {
			observationsMu.Lock()
			defer observationsMu.Unlock()
			return c.JSON(http.StatusOK, observations)
		})
	}
	listener, err := net.Listen("tcp", address)
	if err != nil {
		t.Fatal(err)
	}
	t.Logf("Fixture listening at %s", listener.Addr())
	server := &http.Server{Handler: router, ReadHeaderTimeout: 5 * time.Second}
	if static == "" {
		go func() {
			// The Node HTTP test holds the pipe open until its checks finish.
			_, _ = io.Copy(io.Discard, os.Stdin)
			_ = server.Close()
		}()
	}
	if err := server.Serve(listener); !errors.Is(err, http.ErrServerClosed) {
		t.Fatal(err)
	}
}
