package familyaccess_test

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/getkin/kin-openapi/openapi3filter"
	"github.com/google/uuid"
	"github.com/labstack/echo/v5"
	echovalidator "github.com/oapi-codegen/echo-v5-middleware"

	api "github.com/zocimek/pudelkowo/backend/internal/familyaccess/generated"
)

type signInProbe struct {
	api.StrictServerInterface
	t      *testing.T
	result api.SignInAccountResponseObject
	calls  int
}

func (p *signInProbe) SignInAccount(_ context.Context, req api.SignInAccountRequestObject) (api.SignInAccountResponseObject, error) {
	p.t.Helper()
	p.calls++
	if req.Params.XAccessRequest != api.SignInAccountParamsXAccessRequestSameOrigin ||
		req.Body.Email != "fixture@example.test" || req.Body.Password != "fixture-password" ||
		req.Body.TrustDevice == nil || *req.Body.TrustDevice {
		p.t.Fatalf("unexpected generated sign-in request: %+v", req)
	}
	return p.result, nil
}

func TestGeneratedAccountSignIn(t *testing.T) {
	id, learner := uuid.MustParse(instance), uuid.MustParse(profile)
	familySession := api.UnselectedSession{
		SessionInstanceId: id, AccountId: id, ContextVersion: "1", CsrfToken: "fixture-csrf",
	}
	picker := api.PickerProof{
		Scope: "profile-picker", Proof: "fixture-picker", ExpiresAt: time.Unix(1_800_000_000, 0).UTC(),
	}
	var individual, family api.AccountSignInResult
	if err := individual.FromIndividualSignInResult(api.IndividualSignInResult{Session: api.IndividualSignInSession{
		SessionInstanceId: id, AccountId: id, ContextVersion: "1", CsrfToken: "fixture-csrf", ProfileId: learner,
	}}); err != nil {
		t.Fatal(err)
	}
	if err := family.FromFamilySignInResult(api.FamilySignInResult{Session: familySession, ManagementProof: picker}); err != nil {
		t.Fatal(err)
	}
	headers := api.SignInAccount200ResponseHeaders{
		CacheControl: noStore, SetCookie: "__Host-session=fixture; Path=/; Secure; HttpOnly; SameSite=Lax",
	}
	denied := api.SignInAccount401ApplicationProblemPlusJSONResponse{
		ProblemApplicationProblemPlusJSONResponse: api.ProblemApplicationProblemPlusJSONResponse{
			Headers: api.ProblemResponseHeaders{CacheControl: noStore},
			Body:    api.Problem{Code: "invalid_credentials"},
		},
	}
	const body = `"email":"fixture@example.test","password":"fixture-password","trustDevice":false`
	spec := contract(t)

	for _, tc := range []struct {
		name, fields, accessHeader, kind string
		result                           api.SignInAccountResponseObject
		status, calls                    int
	}{
		{"individual", body, "same-origin", "individual", api.SignInAccount200JSONResponse{Body: individual, Headers: headers}, 200, 1},
		{"family", body, "same-origin", "family", api.SignInAccount200JSONResponse{Body: family, Headers: headers}, 200, 1},
		{"generic credential denial", body, "same-origin", "", denied, 401, 1},
		{"reject kind hint", body + `,"accountKind":"family"`, "same-origin", "", nil, 400, 0},
		{"require same-origin header", body, "", "", nil, 400, 0},
	} {
		t.Run(tc.name, func(t *testing.T) {
			probe := &signInProbe{t: t, result: tc.result}
			router := echo.New()
			router.Use(echovalidator.OapiRequestValidatorWithOptions(spec, &echovalidator.Options{
				Options: openapi3filter.Options{AuthenticationFunc: openapi3filter.NoopAuthenticationFunc},
			}))
			api.RegisterHandlers(router, api.NewStrictHandler(probe, nil))
			request := httptest.NewRequest(http.MethodPost, root+"/login", strings.NewReader("{"+tc.fields+"}"))
			request.Header.Set("Content-Type", "application/json")
			if tc.accessHeader != "" {
				request.Header.Set("X-Access-Request", tc.accessHeader)
			}
			reply := httptest.NewRecorder()
			router.ServeHTTP(reply, request)
			if reply.Code != tc.status || probe.calls != tc.calls {
				t.Fatalf("reply = %d (%s), handler calls = %d, want %d and %d", reply.Code, reply.Body, probe.calls, tc.status, tc.calls)
			}
			if tc.status != 200 {
				if reply.Header().Get("Set-Cookie") != "" {
					t.Fatalf("denial set a cookie: %v %s", reply.Header(), reply.Body)
				}
				if tc.status == 401 && (reply.Header().Get("Cache-Control") != noStore ||
					reply.Header().Get("Content-Type") != "application/problem+json" ||
					strings.TrimSpace(reply.Body.String()) != `{"code":"invalid_credentials"}`) {
					t.Fatalf("unexpected credential denial: %v %s", reply.Header(), reply.Body)
				}
				return
			}
			if reply.Header().Get("Set-Cookie") != headers.SetCookie || reply.Header().Get("Cache-Control") != noStore {
				t.Fatalf("unexpected success headers: %v", reply.Header())
			}
			var value map[string]any
			if err := json.Unmarshal(reply.Body.Bytes(), &value); err != nil {
				t.Fatal(err)
			}
			if err := spec.Components.Schemas["AccountSignInResult"].Value.VisitJSON(value); err != nil || value["accountKind"] != tc.kind {
				t.Fatalf("bad tagged success: %s (%v)", reply.Body, err)
			}
			session := value["session"].(map[string]any)
			if tc.kind == "individual" && session["profileId"] != profile {
				t.Fatalf("individual lost the sole profile: %s", reply.Body)
			}
			if tc.kind == "family" && value["managementProof"].(map[string]any)["proof"] != picker.Proof {
				t.Fatalf("family lost the document-local picker proof: %s", reply.Body)
			}
		})
	}
}

func TestAccountSignInRejectsMixedSuccess(t *testing.T) {
	const session = `{"sessionInstanceId":"` + instance + `","accountId":"` + instance + `","contextVersion":"1","csrfToken":"fixture","trustedDevice":false`
	const individual = session + `,"profileId":"` + profile + `"}`
	const picker = `,"managementProof":{"scope":"profile-picker","proof":"fixture","expiresAt":"2026-12-09T01:05:00Z"}`
	schema := contract(t).Components.Schemas["AccountSignInResult"].Value
	for _, body := range []string{
		`{"session":` + individual + `}`,
		`{"accountKind":"individual","session":` + session + `}}`,
		`{"accountKind":"individual","session":` + individual + picker + `}`,
		`{"accountKind":"family","session":` + session + `}}`,
		`{"accountKind":"family","session":` + individual + picker + `}`,
	} {
		var value any
		if err := json.Unmarshal([]byte(body), &value); err != nil {
			t.Fatal(err)
		}
		if err := schema.VisitJSON(value); err == nil {
			t.Errorf("accepted mixed success shape: %s", body)
		}
	}
}
