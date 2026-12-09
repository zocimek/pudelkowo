package familyaccess_test

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/getkin/kin-openapi/openapi3"
	"github.com/getkin/kin-openapi/openapi3filter"
	"github.com/google/uuid"
	"github.com/labstack/echo/v5"
	echovalidator "github.com/oapi-codegen/echo-v5-middleware"

	api "github.com/zocimek/pudelkowo/backend/internal/familyaccess/generated"
)

const (
	root     = "/api/v1/family-access"
	noStore  = "private, no-store"
	instance = "30000000-0000-4000-8000-000000000001"
	profile  = "40000000-0000-4000-8000-000000000001"
	key      = "50000000-0000-4000-8000-000000000001"
	version  = "9007199254740993"
)

func contract(t *testing.T) *openapi3.T {
	t.Helper()
	spec, err := openapi3.NewLoader().LoadFromFile("../../../contracts/family-access/v1/openapi.yaml")
	if err != nil {
		t.Fatal(err)
	}
	if err := spec.Validate(t.Context()); err != nil {
		t.Fatal(err)
	}
	return spec
}

func TestFamilyOperationSecurity(t *testing.T) {
	type requirements struct {
		method, path      string
		headers, security []string
	}
	spec := contract(t)
	for _, want := range []requirements{
		{"POST", "/enrollment/activate", []string{"X-Access-Request"}, nil},
		{"POST", "/login", []string{"X-Access-Request"}, nil},
		{"GET", "/session", nil, []string{"sessionCookie"}},
		{"POST", "/session/picker-proof", []string{"X-Session-Instance", "X-Context-Version", "X-CSRF-Token"}, []string{"sessionCookie", "csrfToken"}},
		{"GET", "/profiles", []string{"X-Session-Instance", "X-Context-Version", "X-Management-Proof"}, []string{"sessionCookie", "managementProof"}},
		{"POST", "/profiles", []string{"X-Session-Instance", "X-Context-Version", "X-CSRF-Token", "X-Management-Proof", "Idempotency-Key"}, []string{"sessionCookie", "csrfToken", "managementProof"}},
		{"POST", "/session/profile", []string{"X-Session-Instance", "X-Context-Version", "X-CSRF-Token", "X-Management-Proof"}, []string{"sessionCookie", "csrfToken", "managementProof"}},
	} {
		t.Run(want.method+want.path, func(t *testing.T) {
			operation := spec.Paths.Find(root + want.path).GetOperation(want.method)
			if operation.Security == nil {
				t.Fatal("missing explicit security")
			}
			security := *operation.Security
			if len(want.security) == 0 && len(security) != 0 ||
				len(want.security) != 0 && (len(security) != 1 || len(security[0]) != len(want.security)) {
				t.Fatalf("unexpected security alternatives: %v", security)
			}
			for _, name := range want.security {
				if _, exists := security[0][name]; !exists {
					t.Errorf("missing security requirement %s", name)
				}
			}
			for _, name := range want.headers {
				param := operation.Parameters.GetByInAndName("header", name)
				if param == nil || !param.Required {
					t.Errorf("expected required header %s", name)
				}
			}
			for status, response := range operation.Responses.Map() {
				header := response.Value.Headers["Cache-Control"]
				if header == nil || !header.Value.Required || len(header.Value.Schema.Value.Enum) != 1 ||
					header.Value.Schema.Value.Enum[0] != noStore {
					t.Errorf("%s must declare private, no-store", status)
				}
				_, setsCookie := response.Value.Headers["Set-Cookie"]
				if setsCookie != (want.path == "/login" && status == "200") {
					t.Errorf("%s declares Set-Cookie = %t", status, setsCookie)
				}
			}
		})
	}
}

func TestFamilyWireShapes(t *testing.T) {
	schemas := contract(t).Components.Schemas
	const empty = `"sessionInstanceId":"` + instance + `","contextVersion":"` + version + `","accountId":"` + instance + `","trustedDevice":false,"csrfToken":"fixture-csrf"`
	const active = `,"activeProfile":{"profileId":"` + profile + `","alias":"Żółw"}`
	for _, tc := range []struct {
		name, schema, body string
		valid              bool
	}{
		{"explicit family", "ActivationRequest", `{"challengeProof":"fixture","newPassword":"Synthetic passphrase","accountKind":"family"}`, true},
		{"explicit individual", "ActivationRequest", `{"challengeProof":"fixture","newPassword":"Synthetic passphrase","accountKind":"individual"}`, true},
		{"missing kind", "ActivationRequest", `{"challengeProof":"fixture","newPassword":"Synthetic passphrase"}`, false},
		{"unknown kind", "ActivationRequest", `{"challengeProof":"fixture","newPassword":"Synthetic passphrase","accountKind":"manager"}`, false},
		{"no roster on discovery", "FamilySession", "{" + empty + "}", true},
		{"learner discovery", "FamilySession", "{" + empty + active + "}", true},
		{"discovery cannot carry proof", "FamilySession", "{" + empty + `,"managementProof":"proof"}`, false},
		{"discovery cannot carry roster", "FamilySession", "{" + empty + `,"profiles":[]}`, false},
		{"picker cannot carry active learner", "UnselectedSession", "{" + empty + active + "}", false},
		{"empty manager list", "ProfileList", `{"profiles":[]}`, true},
		{"list cannot be null", "ProfileList", `{"profiles":null}`, false},
		{"alias only", "CreateProfileRequest", `{"alias":"Żółw"}`, true},
		{"no learner email", "CreateProfileRequest", `{"alias":"Żółw","email":"alias@example.test"}`, false},
		{"alias at limit", "CreateProfileRequest", `{"alias":"` + strings.Repeat("😀", 40) + `"}`, true},
		{"overlong alias", "CreateProfileRequest", `{"alias":"` + strings.Repeat("😀", 41) + `"}`, false},
		{"picker scope", "PickerProof", `{"proof":"fixture","scope":"profile-picker","expiresAt":"2026-12-09T01:05:00Z"}`, true},
		{"wrong scope", "PickerProof", `{"proof":"fixture","scope":"account-security","expiresAt":"2026-12-09T01:05:00Z"}`, false},
		{"future problem code", "Problem", `{"code":"future_family_problem"}`, true},
		{"no failure details", "Problem", `{"code":"profile_denied","alias":"Żółw"}`, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var body any
			if err := json.Unmarshal([]byte(tc.body), &body); err != nil {
				t.Fatal(err)
			}
			if err := schemas[tc.schema].Value.VisitJSON(body); (err == nil) != tc.valid {
				t.Fatalf("schema validation = %v, want valid=%t", err, tc.valid)
			}
		})
	}
}

type creationProbe struct {
	api.StrictServerInterface
	t *testing.T
}

func (p creationProbe) CreateFamilyProfile(_ context.Context, req api.CreateFamilyProfileRequestObject) (api.CreateFamilyProfileResponseObject, error) {
	p.t.Helper()
	if req.Params.XSessionInstance.String() != instance || req.Params.XContextVersion != version ||
		req.Params.XCSRFToken != "fixture-csrf" || req.Params.XManagementProof != "fixture-picker" ||
		req.Params.IdempotencyKey.String() != key || req.Body.Alias != "Żółw" {
		p.t.Fatalf("unexpected generated request: %+v", req)
	}
	return api.CreateFamilyProfile200JSONResponse{
		Headers: api.CreateFamilyProfile200ResponseHeaders{CacheControl: noStore},
		Body:    api.AliasProfile{ProfileId: uuid.MustParse(profile), Alias: "Żółw"},
	}, nil
}

func TestGeneratedCreationBinding(t *testing.T) {
	router := echo.New()
	// Probe only validation and binding. Live authorization belongs to FAM-2.
	router.Use(echovalidator.OapiRequestValidatorWithOptions(contract(t), &echovalidator.Options{
		Options: openapi3filter.Options{AuthenticationFunc: openapi3filter.NoopAuthenticationFunc},
	}))
	api.RegisterHandlers(router, api.NewStrictHandler(creationProbe{t: t}, nil))
	for _, tc := range []struct {
		key    string
		status int
	}{{key, 200}, {"invalid-uuid", 400}, {"", 400}} {
		request := httptest.NewRequest(http.MethodPost, root+"/profiles", strings.NewReader(`{"alias":"Żółw"}`))
		request.Header.Set("Content-Type", "application/json")
		request.Header.Set("X-Session-Instance", instance)
		request.Header.Set("X-Context-Version", version)
		request.Header.Set("X-CSRF-Token", "fixture-csrf")
		request.Header.Set("X-Management-Proof", "fixture-picker")
		if tc.key != "" {
			request.Header.Set("Idempotency-Key", tc.key)
		}
		reply := httptest.NewRecorder()
		router.ServeHTTP(reply, request)
		if reply.Code != tc.status {
			t.Fatalf("status = %d, want %d: %s", reply.Code, tc.status, reply.Body)
		}
		if tc.status == 200 && (strings.TrimSpace(reply.Body.String()) != `{"alias":"Żółw","profileId":"`+profile+`"}` ||
			reply.Header().Get("Cache-Control") != noStore || reply.Header().Get("Set-Cookie") != "") {
			t.Fatalf("unexpected generated response: %s %v", reply.Body, reply.Header())
		}
	}
}
