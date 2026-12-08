package contractfixture

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"maps"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/zocimek/pudelkowo/backend/internal/contractfixture/generated"
)

type countedProbe struct {
	calls atomic.Int32
}

func (probe *countedProbe) ProbeFixture(ctx context.Context, request generated.ProbeFixtureRequestObject) (generated.ProbeFixtureResponseObject, error) {
	probe.calls.Add(1)
	return (Probe{}).ProbeFixture(ctx, request)
}

// TestRawWireMatrix is run by npm run test:api:http, separately from unit coverage.
func TestRawWireMatrix(t *testing.T) {
	decoder := os.Getenv("PUDELKOWO_FIXTURE_JSON_DECODER")
	const invalidRequest = `{"type":"urn:pudelkowo:fixture:invalid-request","title":"Invalid request","status":400,"code":"invalid_request"}`
	const seven = `{"probe":1,"mode":"sample","labels":["x"],"countState":"value","countValue":7}`
	const absent = `{"probe":1,"mode":"sample","labels":["x"],"countState":"absent"}`

	type wireCase struct {
		name, path, body, expected string
		contentType                string
		status                     int
		validation, application    int32
	}
	duplicate := wireCase{"duplicate-count", "1", `{"mode":"sample","labels":["x"],"count":null,"count":7}`, invalidRequest, "application/json", 400, 0, 0}
	switch decoder {
	case "":
		t.Skip("only used by the HTTP interoperability suite")
	case "req_resp_decoder_jsonv1.go":
		duplicate.expected, duplicate.status, duplicate.validation, duplicate.application = seven, 200, 1, 1
	case "req_resp_decoder_jsonv2.go":
		// The v2 decoder rejects duplicate object members.
	default:
		t.Fatalf("unexpected kin-openapi JSON decoder %q", decoder)
	}
	t.Logf("kin-openapi decoder: %s", decoder)

	cases := []wireCase{
		{"count-omitted", "1", `{"mode":"sample","labels":["x"]}`, absent, "application/json", 200, 1, 1},
		{"count-null", "1", `{"mode":"sample","labels":["x"],"count":null}`, `{"probe":1,"mode":"sample","labels":["x"],"countState":"explicit-null"}`, "application/json", 200, 1, 1},
		{"count-zero", "1", `{"mode":"sample","labels":["x"],"count":0}`, `{"probe":1,"mode":"sample","labels":["x"],"countState":"value","countValue":0}`, "application/json", 200, 1, 1},
		{"count-seven", "1", `{"mode":"sample","labels":["x"],"count":7}`, seven, "application/json", 200, 1, 1},
		{"count-decimal-token", "1", `{"mode":"sample","labels":["x"],"count":7.0}`, invalidRequest, "application/json", 400, 1, 0},
		{"count-exponent-token", "1", `{"mode":"sample","labels":["x"],"count":7e0}`, invalidRequest, "application/json", 400, 1, 0},
		{"count-minimum", "1", `{"mode":"sample","labels":["x"],"count":-100}`, `{"probe":1,"mode":"sample","labels":["x"],"countState":"value","countValue":-100}`, "application/json", 200, 1, 1},
		{"count-maximum", "1", `{"mode":"sample","labels":["x"],"count":100}`, `{"probe":1,"mode":"sample","labels":["x"],"countState":"value","countValue":100}`, "application/json", 200, 1, 1},
		{"count-below-minimum", "1", `{"mode":"sample","labels":["x"],"count":-101}`, invalidRequest, "application/json", 400, 0, 0},
		{"count-above-maximum", "1", `{"mode":"sample","labels":["x"],"count":101}`, invalidRequest, "application/json", 400, 0, 0},
		{"count-overflow", "1", `{"mode":"sample","labels":["x"],"count":9223372036854775808}`, invalidRequest, "application/json", 400, 0, 0},
		duplicate,
		{"count-case-variant", "1", `{"mode":"sample","labels":["x"],"Count":7}`, absent, "application/json", 200, 1, 1},
		{"nested-label-empty", "1", `{"mode":"sample","labels":[""]}`, invalidRequest, "application/json", 400, 0, 0},
		{"mode-missing", "1", `{"labels":["x"]}`, invalidRequest, "application/json", 400, 0, 0},
		{"mode-null", "1", `{"mode":null,"labels":["x"]}`, invalidRequest, "application/json", 400, 0, 0},
		{"mode-unknown", "1", `{"mode":"REJECTED_MODE_CANARY","labels":["x"]}`, invalidRequest, "application/json", 400, 0, 0},
		{"count-string", "1", `{"mode":"sample","labels":["x"],"count":"0"}`, invalidRequest, "application/json", 400, 0, 0},
		{"body-missing", "1", "", invalidRequest, "application/json", 400, 0, 0},
		{"body-malformed", "1", `{"mode":"BROKEN_JSON_CANARY"`, invalidRequest, "application/json", 400, 0, 0},
		{"body-unsupported-media", "1", `{"mode":"sample","labels":["TEXT_BODY_CANARY"]}`, invalidRequest, "text/plain", 400, 0, 0},
		{"labels-upper-bound", "1", `{"mode":"check","labels":["first","second"]}`, `{"probe":1,"mode":"check","labels":["first","second"],"countState":"absent"}`, "application/json", 200, 1, 1},
		{"labels-below-minimum", "1", `{"mode":"sample","labels":[]}`, invalidRequest, "application/json", 400, 0, 0},
		{"labels-above-maximum", "1", `{"mode":"sample","labels":["x","y","z"]}`, invalidRequest, "application/json", 400, 0, 0},
		{"probe-maximum", "2", `{"mode":"sample","labels":["x"]}`, `{"probe":2,"mode":"sample","labels":["x"],"countState":"absent"}`, "application/json", 200, 1, 1},
		{"probe-below-minimum", "0", `{"mode":"sample","labels":["x"]}`, invalidRequest, "application/json", 400, 0, 0},
		{"probe-above-maximum", "3", `{"mode":"sample","labels":["x"]}`, invalidRequest, "application/json", 400, 0, 0},
		{"probe-word", "word", `{"mode":"sample","labels":["x"]}`, invalidRequest, "application/json", 400, 0, 0},
	}

	var validation atomic.Int32
	probe := new(countedProbe)
	router, err := New(os.Getenv("PUDELKOWO_FIXTURE_SPEC"), probe, markValidated(&validation))
	if err != nil {
		t.Fatal(err)
	}
	server := httptest.NewServer(router)
	t.Cleanup(server.Close)

	for _, test := range cases {
		t.Run(test.name, func(t *testing.T) {
			beforeValidation, beforeApplication := validation.Load(), probe.calls.Load()
			request, err := http.NewRequestWithContext(t.Context(), http.MethodPost, server.URL+"/fixture/"+test.path, strings.NewReader(test.body))
			if err != nil {
				t.Fatal(err)
			}
			request.Header.Set("Content-Type", test.contentType)
			response, err := server.Client().Do(request)
			if err != nil {
				t.Fatal(err)
			}
			defer func() {
				if err := response.Body.Close(); err != nil {
					t.Errorf("close response body: %v", err)
				}
			}()
			body, err := io.ReadAll(response.Body)
			if err != nil {
				t.Fatal(err)
			}

			contentType := "application/json"
			if test.status == http.StatusBadRequest {
				contentType = "application/problem+json"
			}
			if got := response.Header.Get("Content-Type"); got != contentType {
				t.Errorf("Content-Type = %q, want %q", got, contentType)
			}
			assertWireJSON(t, body, test.expected)
			if test.status >= 400 && bytes.Contains(body, []byte("_CANARY")) {
				t.Error("response contains a fixture canary")
			}
			if gotValidation, gotApplication := validation.Load()-beforeValidation, probe.calls.Load()-beforeApplication; response.StatusCode != test.status ||
				gotValidation != test.validation || gotApplication != test.application {
				t.Errorf("status/validation/application = %d/%d/%d, want %d/%d/%d; response: %s", response.StatusCode, gotValidation, gotApplication, test.status, test.validation, test.application, body)
			}
		})
	}
}

func assertWireJSON(t *testing.T, body []byte, expected string) {
	t.Helper()
	var actual, want map[string]json.RawMessage
	if err := json.Unmarshal([]byte(expected), &want); err != nil {
		t.Fatalf("invalid expected JSON %q: %v", expected, err)
	}
	if err := json.Unmarshal(body, &actual); err != nil {
		t.Errorf("response is not a JSON object: %q: %v", body, err)
		return
	}
	if !maps.EqualFunc(actual, want, func(a, b json.RawMessage) bool { return bytes.Equal(a, b) }) {
		t.Errorf("response = %s, want %s", body, expected)
	}
}
