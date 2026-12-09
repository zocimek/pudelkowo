package individualaccess_test

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"

	"github.com/getkin/kin-openapi/openapi3"
	"github.com/getkin/kin-openapi/openapi3filter"
	"github.com/google/uuid"
	"github.com/labstack/echo/v5"
	"github.com/labstack/echo/v5/middleware"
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

func TestEvolvableResponses(t *testing.T) {
	schemas := loadContract(t).Components.Schemas
	for _, code := range []string{"password_rejected", "future_revision_conflict"} {
		if err := schemas["Problem"].Value.VisitJSON(map[string]any{"code": code}); err != nil {
			t.Errorf("problem code %q: %v", code, err)
		}
	}
	if err := schemas["Problem"].Value.VisitJSON(map[string]any{"code": "Invalid code!"}); err == nil {
		t.Error("problem code format was not enforced")
	}
	proof := map[string]any{"scope": "profile-picker", "proof": "opaque", "expiresAt": "2026-12-09T01:00:00Z"}
	if err := schemas["ManagementProof"].Value.VisitJSON(proof); err != nil {
		t.Errorf("reserved family scope: %v", err)
	}
	session := map[string]any{
		"sessionInstanceId": instanceID, "contextVersion": "1", "accountId": instanceID,
		"trustedDevice": false, "csrfToken": "opaque",
	}
	if err := schemas["OwnSession"].Value.VisitJSON(session); err != nil {
		t.Errorf("session with no selected profile: %v", err)
	}
}

const (
	instanceID = "30000000-0000-4000-8000-000000000001"
	version    = "9007199254740993"
	bodyLimit  = 16 * 1024
)

// This probe exercises contract validation and generated binding on loopback.
type wireProbe struct {
	generated.StrictServerInterface
}

func (wireProbe) LoginIndividual(_ context.Context, req generated.LoginIndividualRequestObject) (generated.LoginIndividualResponseObject, error) {
	if req.Body.Email != "  ONE@EXAMPLE.TEST  " || req.Body.Password == "" || req.Body.TrustDevice == nil || *req.Body.TrustDevice {
		return nil, errors.New("login did not preserve the raw address, password or default trust")
	}
	profile := uuid.MustParse("20000000-0000-4000-8000-000000000001")
	return generated.LoginIndividual200JSONResponse{
		Headers: generated.LoginIndividual200ResponseHeaders{CacheControl: private, SetCookie: cookie},
		Body: generated.LoginResult{
			Session: generated.OwnSession{ContextVersion: version, CsrfToken: "fixture-csrf", ProfileId: &profile},
		},
	}, nil
}

func (wireProbe) ActivateIndividual(_ context.Context, req generated.ActivateIndividualRequestObject) (generated.ActivateIndividualResponseObject, error) {
	if req.Body.NewPassword == "fixture policy rejection" {
		return generated.ActivateIndividual400ApplicationProblemPlusJSONResponse{
			ProblemApplicationProblemPlusJSONResponse: generated.ProblemApplicationProblemPlusJSONResponse{
				Headers: generated.ProblemResponseHeaders{CacheControl: private},
				Body:    generated.Problem{Code: "password_rejected"},
			},
		}, nil
	}
	return generated.ActivateIndividual204Response{
		Headers: generated.NoContentResponseHeaders{CacheControl: private},
	}, nil
}

func (wireProbe) CompletePasswordReset(_ context.Context, _ generated.CompletePasswordResetRequestObject) (generated.CompletePasswordResetResponseObject, error) {
	return generated.CompletePasswordReset204Response{
		Headers: generated.NoContentResponseHeaders{CacheControl: private},
	}, nil
}

func (wireProbe) RevokeOtherSessions(_ context.Context, req generated.RevokeOtherSessionsRequestObject) (generated.RevokeOtherSessionsResponseObject, error) {
	if req.Body.CurrentPassword == "" || req.Params.XContextVersion != version ||
		req.Params.XManagementProof != "fixture-proof" || req.Params.XCSRFToken != "fixture-csrf" {
		return nil, errors.New("revocation input did not bind as sent")
	}
	if req.Body.CurrentPassword == "fixture wrong password" {
		return generated.RevokeOtherSessions401ApplicationProblemPlusJSONResponse{
			ProblemApplicationProblemPlusJSONResponse: generated.ProblemApplicationProblemPlusJSONResponse{
				Headers: generated.ProblemResponseHeaders{CacheControl: private},
				Body:    generated.Problem{Code: "invalid_credentials"},
			},
		}, nil
	}
	return generated.RevokeOtherSessions204Response{
		Headers: generated.NoContentResponseHeaders{CacheControl: private},
	}, nil
}

func (wireProbe) LogoutOwnSession(_ context.Context, req generated.LogoutOwnSessionRequestObject) (generated.LogoutOwnSessionResponseObject, error) {
	if req.Params.XSessionInstance.String() != instanceID || req.Params.XAccessRequest != "same-origin" {
		return nil, errors.New("logout input did not bind as sent")
	}
	return generated.LogoutOwnSession204Response{
		Headers: generated.NoContentResponseHeaders{CacheControl: private},
	}, nil
}

func (wireProbe) SignalOwnActivity(_ context.Context, req generated.SignalOwnActivityRequestObject) (generated.SignalOwnActivityResponseObject, error) {
	if req.Params.XCSRFToken == "" {
		return nil, errors.New("activity CSRF token did not bind as sent")
	}
	if _, err := strconv.ParseInt(req.Params.XContextVersion, 10, 64); err != nil {
		return generated.SignalOwnActivity409ApplicationProblemPlusJSONResponse{
			ContextChangedApplicationProblemPlusJSONResponse: generated.ContextChangedApplicationProblemPlusJSONResponse{
				Headers: generated.ContextChangedResponseHeaders{CacheControl: private},
				Body:    generated.Problem{Code: "context_changed"},
			},
		}, nil
	}
	return generated.SignalOwnActivity204Response{
		Headers: generated.NoContentResponseHeaders{CacheControl: private},
	}, nil
}

func newWireServer(t *testing.T) *httptest.Server {
	t.Helper()
	router := echo.New()
	router.HTTPErrorHandler = func(c *echo.Context, err error) {
		status := echo.StatusCode(err)
		code := "invalid_request"
		switch {
		case errors.Is(err, echo.ErrStatusRequestEntityTooLarge):
			status = http.StatusRequestEntityTooLarge
		case status == http.StatusUnauthorized:
			code = "session_required"
		case status >= 500:
			code = "unavailable"
		}
		c.Response().Header().Set("Cache-Control", private)
		c.Response().Header().Set("Content-Type", "application/problem+json")
		if err := c.JSON(status, generated.Problem{Code: code}); err != nil {
			t.Error(err)
		}
	}
	router.Use(middleware.BodyLimit(bodyLimit))
	router.Use(echovalidator.OapiRequestValidatorWithOptions(loadContract(t), &echovalidator.Options{
		Options: openapi3filter.Options{AuthenticationFunc: func(_ context.Context, input *openapi3filter.AuthenticationInput) error {
			if input.SecuritySchemeName == "sessionCookie" {
				session, err := input.RequestValidationInput.Request.Cookie("__Host-session")
				if err != nil || session.Value != "opaque" {
					return echo.NewHTTPError(http.StatusUnauthorized, "session required")
				}
			}
			// CSRF and management authority are outside this binding probe.
			return nil
		}},
	}))
	generated.RegisterHandlers(router, generated.NewStrictHandler(wireProbe{}, nil))
	server := httptest.NewServer(router)
	t.Cleanup(server.Close)
	return server
}

func TestIndividualAccessWire(t *testing.T) {
	server := newWireServer(t)
	loginBody := func(pw string) string { return fmt.Sprintf(`{"email":"  ONE@EXAMPLE.TEST  ","password":%q}`, pw) }
	complete := func(proof, pw string) string { return fmt.Sprintf(`{"challengeProof":%q,"newPassword":%q}`, proof, pw) }
	password := func(pw string) string { return fmt.Sprintf(`{"currentPassword":%q}`, pw) }
	login := loginBody("fixture-password")
	const (
		loginPath    = "/login"
		activatePath = "/enrollment/activate"
		resetPath    = "/password-reset/complete"
		activityPath = "/session/activity"
		revokePath   = "/session/revoke-others"
		logoutPath   = "/session/logout"
	)
	type wireCase struct {
		name, path, body string
		want             int
		omit, code       string
		context, csrf    string
		chunked          bool
	}
	for _, tc := range []wireCase{
		{name: "login", path: loginPath, body: login, want: 200},
		{name: "existing password minimum", path: loginPath, body: loginBody("ą"), want: 200},
		{name: "existing password maximum", path: loginPath, body: loginBody(strings.Repeat("😀", 256)), want: 200},
		{name: "existing password too long", path: loginPath, body: loginBody(strings.Repeat("😀", 257)), want: 400},
		{name: "login CSRF marker missing", path: loginPath, body: login, omit: "X-Access-Request", want: 400},
		{name: "activation rejects prefilled identity", path: activatePath, body: `{"challengeProof":"token","newPassword":"fixture-password","email":"one@example.test"}`, want: 400},
		{name: "activation minimum", path: activatePath, body: complete("token", strings.Repeat("ą", 15)), want: 204},
		{name: "activation too short", path: activatePath, body: complete("token", strings.Repeat("ą", 14)), want: 400},
		{name: "activation policy rejection", path: activatePath, body: complete("token", "fixture policy rejection"), want: 400, code: "password_rejected"},
		{name: "reset maximum", path: resetPath, body: complete(strings.Repeat("a", 512), strings.Repeat("😀", 128)), want: 204},
		{name: "reset too long", path: resetPath, body: complete("token", strings.Repeat("😀", 129)), want: 400},
		{name: "reset secret too long", path: resetPath, body: complete(strings.Repeat("a", 513), "fixture-password"), want: 400},
		{name: "reset password missing", path: resetPath, body: `{"challengeProof":"token"}`, want: 400},
		{name: "activity", path: activityPath, want: 204},
		{name: "activity at highest version", path: activityPath, context: "9223372036854775807", want: 204},
		{name: "activity at overflowing version", path: activityPath, context: "9223372036854775808", want: 409, code: "context_changed"},
		{name: "activity requires context", path: activityPath, omit: "X-Context-Version", want: 400},
		{name: "activity with maximum CSRF value", path: activityPath, csrf: strings.Repeat("a", 512), want: 204},
		{name: "activity CSRF value too long", path: activityPath, csrf: strings.Repeat("a", 513), want: 400},
		{name: "fresh password and proof", path: revokePath, body: password("x"), want: 204},
		{name: "wrong current password", path: revokePath, body: password("fixture wrong password"), want: 401, code: "invalid_credentials"},
		{name: "current session missing", path: revokePath, body: password("x"), omit: "Cookie", want: 401, code: "session_required"},
		{name: "current password too long", path: revokePath, body: password(strings.Repeat("a", 257)), want: 400},
		{name: "fresh password missing", path: revokePath, body: `{}`, want: 400},
		{name: "management proof missing", path: revokePath, body: password("x"), omit: "X-Management-Proof", want: 400},
		{name: "CSRF token missing", path: revokePath, body: password("x"), omit: "X-CSRF-Token", want: 400},
		{name: "context missing", path: revokePath, body: password("x"), omit: "X-Context-Version", want: 400},
		{name: "logout after restart without cookie", path: logoutPath, omit: "Cookie", want: 204},
		{name: "logout session instance missing", path: logoutPath, omit: "X-Session-Instance", want: 400},
		{name: "login body at byte limit", path: loginPath, body: login + strings.Repeat(" ", bodyLimit-len(login)), want: 200},
		{name: "login body over byte limit", path: loginPath, body: login + strings.Repeat(" ", bodyLimit+1-len(login)), want: 413},
		{name: "streamed body at byte limit", path: loginPath, body: login + strings.Repeat(" ", bodyLimit-len(login)), want: 200, chunked: true},
		{name: "streamed body over byte limit", path: loginPath, body: login + strings.Repeat(" ", bodyLimit+1-len(login)), want: 413, chunked: true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			req, err := http.NewRequestWithContext(t.Context(), http.MethodPost, server.URL+apiRoot+tc.path, strings.NewReader(tc.body))
			if err != nil {
				t.Fatal(err)
			}
			if tc.body != "" {
				req.Header.Set("Content-Type", "application/json")
			}
			if tc.chunked {
				req.ContentLength = -1
			}
			if tc.context == "" {
				tc.context = version
			}
			if tc.csrf == "" {
				tc.csrf = "fixture-csrf"
			}
			req.AddCookie(&http.Cookie{Name: "__Host-session", Value: "opaque"})
			req.Header.Set("X-Access-Request", "same-origin")
			req.Header.Set("X-CSRF-Token", tc.csrf)
			req.Header.Set("X-Management-Proof", "fixture-proof")
			req.Header.Set("X-Context-Version", tc.context)
			req.Header.Set("X-Session-Instance", instanceID)
			req.Header.Del(tc.omit)
			reply, err := server.Client().Do(req)
			if err != nil {
				t.Fatal(err)
			}
			defer func() { _ = reply.Body.Close() }()
			body, err := io.ReadAll(reply.Body)
			if err != nil {
				t.Fatal(err)
			}
			if reply.StatusCode != tc.want {
				t.Fatalf("status = %d, want %d: %s", reply.StatusCode, tc.want, body)
			}
			if reply.Header.Get("Cache-Control") != private {
				t.Errorf("Cache-Control = %q", reply.Header.Get("Cache-Control"))
			}
			wantCookie := ""
			if tc.want == 200 {
				wantCookie = cookie
				if !strings.Contains(string(body), `"contextVersion":"9007199254740993"`) {
					t.Error("context version did not round-trip as a JSON string")
				}
			}
			if value := reply.Header.Get("Set-Cookie"); value != wantCookie {
				t.Errorf("Set-Cookie = %q, want %q", value, wantCookie)
			}
			if tc.want < 400 {
				return
			}
			if tc.code == "" {
				tc.code = "invalid_request"
			}
			var problem map[string]string
			if reply.Header.Get("Content-Type") != "application/problem+json" ||
				json.Unmarshal(body, &problem) != nil || len(problem) != 1 || problem["code"] != tc.code {
				t.Errorf("want a safe problem response with %q, got %s (%s)", tc.code, body, reply.Header.Get("Content-Type"))
			}
		})
	}
}
