package contractfixture

import (
	"context"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"slices"
	"strings"
	"testing"

	"github.com/zocimek/pudelkowo/backend/internal/contractfixture/generated"
)

type faultingProbe struct {
	countedProbe
}

func (probe *faultingProbe) ProbeFixture(ctx context.Context, request generated.ProbeFixtureRequestObject) (generated.ProbeFixtureResponseObject, error) {
	if request.Probe == 2 {
		probe.calls.Add(1)
		if request.Body.Mode == generated.Sample {
			return nil, errors.New("INTERNAL_ERROR_CANARY")
		}
		panic("RECOVERY_CANARY")
	}
	return probe.countedProbe.ProbeFixture(ctx, request)
}

func TestFixtureTransport(t *testing.T) {
	spec := os.Getenv("PUDELKOWO_FIXTURE_SPEC")
	if spec == "" {
		t.Skip("only used by the HTTP interoperability suite")
	}
	probe := new(faultingProbe)
	router, err := New(spec, probe)
	if err != nil {
		t.Fatal(err)
	}
	type framing struct {
		length  int64
		chunked bool
	}
	observed := make(chan framing, 1)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		observed <- framing{r.ContentLength, slices.Equal(r.TransferEncoding, []string{"chunked"})}
		router.ServeHTTP(w, r)
	}))
	t.Cleanup(server.Close)

	const valid = `{"mode":"sample","labels":["x"],"canary":"BODY_LIMIT_CANARY"}`
	const panicInput = `{"mode":"check","labels":["PANIC_INPUT_CANARY"]}`
	exact := valid + strings.Repeat(" ", 4096-len(valid))
	over := exact + " "
	const ok = `{"probe":1,"mode":"sample","labels":["x"],"countState":"absent"}`
	const large = `{"type":"urn:pudelkowo:fixture:payload-too-large","title":"Payload too large","status":413,"code":"payload_too_large"}`
	const internal = `{"type":"urn:pudelkowo:fixture:internal-error","title":"Internal error","status":500,"code":"internal_error"}`

	for _, tc := range []struct {
		name, method, path, input, expected, allow string
		framing                                    framing
		status                                     int
		calls                                      int32
	}{
		{"fixed-4096", "POST", "/fixture/1", exact, ok, "", framing{4096, false}, 200, 1},
		{"fixed-4097", "POST", "/fixture/1", over, large, "", framing{4097, false}, 413, 0},
		{"chunked-4096", "POST", "/fixture/1", exact, ok, "", framing{-1, true}, 200, 1},
		{"chunked-4097", "POST", "/fixture/1", over, large, "", framing{-1, true}, 413, 0},
		{"unknown-route", "POST", "/MISSING_ROUTE_CANARY", "", `{"type":"urn:pudelkowo:fixture:not-found","title":"Not found","status":404,"code":"not_found"}`, "", framing{}, 404, 0},
		{"unsupported-method", "GET", "/fixture/METHOD_CANARY", "", `{"type":"urn:pudelkowo:fixture:method-not-allowed","title":"Method not allowed","status":405,"code":"method_not_allowed"}`, "OPTIONS, POST", framing{}, 405, 0},
		{"handler-error", "POST", "/fixture/2", valid, internal, "", framing{int64(len(valid)), false}, 500, 1},
		{"handler-panic", "POST", "/fixture/2", panicInput, internal, "", framing{int64(len(panicInput)), false}, 500, 1},
	} {
		t.Run(tc.name, func(t *testing.T) {
			before := probe.calls.Load()
			var reader io.Reader = strings.NewReader(tc.input)
			if tc.framing.chunked {
				// Hide the reader's length from net/http and send HTTP/1.1 chunks.
				reader = struct{ io.Reader }{reader}
			}
			request, err := http.NewRequestWithContext(t.Context(), tc.method, server.URL+tc.path, reader)
			if err != nil {
				t.Fatal(err)
			}
			request.Header.Set("Content-Type", "application/json")
			response, err := server.Client().Do(request)
			if err != nil {
				t.Fatal(err)
			}
			body, err := io.ReadAll(response.Body)
			closeErr := response.Body.Close()
			if err != nil || closeErr != nil {
				t.Fatalf("read/close response: %v / %v", err, closeErr)
			}
			if got := <-observed; got != tc.framing || response.Proto != "HTTP/1.1" {
				t.Errorf("request framing = %+v (%s), want %+v (HTTP/1.1)", got, response.Proto, tc.framing)
			}
			contentType := "application/problem+json"
			if tc.status == http.StatusOK {
				contentType = "application/json"
			}
			if response.StatusCode != tc.status || response.Header.Get("Content-Type") != contentType || response.Header.Get("Allow") != tc.allow {
				t.Errorf("status, Content-Type and Allow = %d, %q, %q, want %d, %q, %q", response.StatusCode, response.Header.Get("Content-Type"), response.Header.Get("Allow"), tc.status, contentType, tc.allow)
			}
			assertWireJSON(t, body, tc.expected)
			if strings.Contains(string(body), "_CANARY") {
				t.Error("response contains a fixture canary")
			}
			if calls := probe.calls.Load() - before; calls != tc.calls {
				t.Errorf("handler calls = %d, want %d", calls, tc.calls)
			}
		})
	}
}
