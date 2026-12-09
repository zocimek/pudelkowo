package individualaccess_test

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/getkin/kin-openapi/openapi3"
	"github.com/getkin/kin-openapi/openapi3filter"
	"github.com/labstack/echo/v5"
	echovalidator "github.com/oapi-codegen/echo-v5-middleware"

	"github.com/zocimek/pudelkowo/backend/internal/individualaccess/generated"
)

const (
	apiRoot = "/api/v1/access"
	private = "private, no-store"
	cookie  = "__Host-session=opaque; Path=/; HttpOnly; Secure; SameSite=Lax"
)

func loadContract(t *testing.T) *openapi3.T {
	t.Helper()
	spec, err := openapi3.NewLoader().LoadFromFile("../../../contracts/individual-access/v1/openapi.yaml")
	if err != nil {
		t.Fatal(err)
	}
	return spec
}

func TestResponseCacheContract(t *testing.T) {
	spec := loadContract(t)
	for path, item := range spec.Paths.Map() {
		for _, operation := range item.Operations() {
			for status, response := range operation.Responses.Map() {
				header := response.Value.Headers["Cache-Control"]
				if header == nil || !header.Value.Required || len(header.Value.Schema.Value.Enum) != 1 ||
					header.Value.Schema.Value.Enum[0] != private {
					t.Errorf("%s %s lacks the required private no-store response header", path, status)
				}
				_, setsCookie := response.Value.Headers["Set-Cookie"]
				if setsCookie != (path == apiRoot+"/login" && status == "200") {
					t.Errorf("%s %s Set-Cookie declared = %t", path, status, setsCookie)
				}
			}
		}
	}
}

type wireProbe struct {
	generated.StrictServerInterface
	t *testing.T
}

func (probe wireProbe) LoginIndividual(_ context.Context, req generated.LoginIndividualRequestObject) (generated.LoginIndividualResponseObject, error) {
	if req.Body.Email != "one@example.invalid" || req.Body.Password != "fixture-password" || req.Body.TrustDevice == nil || *req.Body.TrustDevice {
		probe.t.Fatal("login input did not bind as sent")
	}
	return generated.LoginIndividual200JSONResponse{
		Headers: generated.LoginIndividual200ResponseHeaders{CacheControl: private, SetCookie: cookie},
		Body: generated.LoginResult{
			Session: generated.OwnSession{ContextVersion: "9007199254740993", CsrfToken: "fixture-csrf"},
		},
	}, nil
}

func (probe wireProbe) RevokeOtherSessions(_ context.Context, req generated.RevokeOtherSessionsRequestObject) (generated.RevokeOtherSessionsResponseObject, error) {
	if req.Body.CurrentPassword != "fixture-password" || req.Params.XContextVersion != "9007199254740993" ||
		req.Params.XManagementProof != "fixture-proof" || req.Params.XCSRFToken != "fixture-csrf" {
		probe.t.Fatal("revocation input did not bind as sent")
	}
	return generated.RevokeOtherSessions204Response{
		Headers: generated.NoContentResponseHeaders{CacheControl: private},
	}, nil
}

func (probe wireProbe) LogoutOwnSession(_ context.Context, req generated.LogoutOwnSessionRequestObject) (generated.LogoutOwnSessionResponseObject, error) {
	if req.Params.XSessionInstance.String() != "30000000-0000-4000-8000-000000000001" || req.Params.XAccessRequest != "same-origin" {
		probe.t.Fatal("logout input did not bind as sent")
	}
	return generated.LogoutOwnSession204Response{
		Headers: generated.NoContentResponseHeaders{CacheControl: private},
	}, nil
}

func (probe wireProbe) SignalOwnActivity(_ context.Context, req generated.SignalOwnActivityRequestObject) (generated.SignalOwnActivityResponseObject, error) {
	if req.Params.XContextVersion != "9007199254740993" || req.Params.XCSRFToken != "fixture-csrf" {
		probe.t.Fatal("activity input did not bind as sent")
	}
	return generated.SignalOwnActivity204Response{
		Headers: generated.NoContentResponseHeaders{CacheControl: private},
	}, nil
}

func TestIndividualAccessWire(t *testing.T) {

	// The probe exercises contract validation and generated binding. It has no
	// account data or authentication implementation.
	validator := echovalidator.OapiRequestValidatorWithOptions(loadContract(t), &echovalidator.Options{
		Options: openapi3filter.Options{AuthenticationFunc: openapi3filter.NoopAuthenticationFunc},
	})
	const login = `{"email":"one@example.invalid","password":"fixture-password"}`
	const password = `{"currentPassword":"fixture-password"}`
	for _, tc := range []struct {
		name, path, body, omit string
		want                   int
	}{
		{"login", "/login", login, "", 200},
		{"login CSRF marker missing", "/login", login, "X-Access-Request", 400},
		{"activation rejects email in confirmation", "/enrollment/activate", `{"challengeProof":"token","newPassword":"test","email":"one@example.invalid"}`, "", 400},
		{"reset password missing", "/password-reset/complete", `{"challengeProof":"token"}`, "", 400},
		{"activity", "/session/activity", "", "", 204},
		{"activity requires context", "/session/activity", "", "X-Context-Version", 400},
		{"fresh password and proof", "/session/revoke-others", password, "", 204},
		{"fresh password missing", "/session/revoke-others", `{}`, "", 400},
		{"management proof missing", "/session/revoke-others", password, "X-Management-Proof", 400},
		{"CSRF token missing", "/session/revoke-others", password, "X-CSRF-Token", 400},
		{"context missing", "/session/revoke-others", password, "X-Context-Version", 400},
		{"logout after restart", "/session/logout", "", "X-CSRF-Token", 204},
		{"logout session instance missing", "/session/logout", "", "X-Session-Instance", 400},
	} {
		t.Run(tc.name, func(t *testing.T) {
			router := echo.New()
			router.Use(validator)
			generated.RegisterHandlers(router, generated.NewStrictHandler(wireProbe{t: t}, nil))
			req := httptest.NewRequest(http.MethodPost, apiRoot+tc.path, strings.NewReader(tc.body))
			if tc.body != "" {
				req.Header.Set("Content-Type", "application/json")
			}
			req.Header.Set("X-Access-Request", "same-origin")
			req.Header.Set("X-CSRF-Token", "fixture-csrf")
			req.Header.Set("X-Management-Proof", "fixture-proof")
			req.Header.Set("X-Context-Version", "9007199254740993")
			req.Header.Set("X-Session-Instance", "30000000-0000-4000-8000-000000000001")
			req.Header.Del(tc.omit)
			reply := httptest.NewRecorder()
			router.ServeHTTP(reply, req)
			if reply.Code != tc.want {
				t.Fatalf("status = %d, want %d: %s", reply.Code, tc.want, reply.Body.String())
			}
			if tc.want < 400 && reply.Header().Get("Cache-Control") != private {
				t.Fatalf("Cache-Control = %q", reply.Header().Get("Cache-Control"))
			}
			wantCookie := ""
			if tc.want == 200 {
				wantCookie = cookie
				if !strings.Contains(reply.Body.String(), `"contextVersion":"9007199254740993"`) {
					t.Fatal("context version did not round-trip as a JSON string")
				}
			}
			if value := reply.Header().Get("Set-Cookie"); value != wantCookie {
				t.Fatalf("Set-Cookie = %q, want %q", value, wantCookie)
			}
		})
	}
}
