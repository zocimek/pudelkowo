package familyaccess_test

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/labstack/echo/v5"

	family "github.com/zocimek/pudelkowo/backend/internal/familyaccess/generated"
	individual "github.com/zocimek/pudelkowo/backend/internal/individualaccess/generated"
)

const (
	familySessionPath     = root + "/session"
	individualSessionPath = "/api/v1/access/session"
)

func TestUnknownCookieDiscovery(t *testing.T) {
	id, learner := uuid.MustParse(instance), uuid.MustParse(profile)
	familyContext := family.FamilySession{
		SessionInstanceId: id, AccountId: id, ContextVersion: "1", CsrfToken: "fixture-csrf",
	}
	writeFamily := func(w http.ResponseWriter) error {
		return (family.DiscoverFamilySession200JSONResponse{SessionJSONResponse: family.SessionJSONResponse{
			Headers: family.SessionResponseHeaders{CacheControl: noStore}, Body: familyContext,
		}}).VisitDiscoverFamilySessionResponse(w)
	}
	missingFamily := family.DiscoverFamilySession401ApplicationProblemPlusJSONResponse{
		ProblemApplicationProblemPlusJSONResponse: family.ProblemApplicationProblemPlusJSONResponse{
			Headers: family.ProblemResponseHeaders{CacheControl: noStore},
			Body:    family.Problem{Code: "session_required"},
		},
	}
	missingIndividual := individual.DiscoverOwnSession401ApplicationProblemPlusJSONResponse{
		ProblemApplicationProblemPlusJSONResponse: individual.ProblemApplicationProblemPlusJSONResponse{
			Headers: individual.ProblemResponseHeaders{CacheControl: noStore},
			Body:    individual.Problem{Code: "session_required"},
		},
	}
	var probes []string
	router := echo.New()
	// Scripted wire fixtures. FAM-2 tests the real session loading and denial paths.
	router.GET(familySessionPath, func(c *echo.Context) error {
		probes = append(probes, familySessionPath)
		cookie, _ := c.Request().Cookie("__Host-session")
		switch cookie.Value {
		case "family":
			return writeFamily(c.Response())
		case "denied":
			c.Response().Header().Set("Cache-Control", noStore)
			return c.Blob(403, "application/problem+json", []byte(`{"code":"csrf_rejected"}`))
		case "closed":
			c.Response().Header().Set("Cache-Control", noStore)
			return c.Blob(404, "application/problem+json", []byte(`{"code":"enrollment_closed"}`))
		case "other-401":
			c.Response().Header().Set("Cache-Control", noStore)
			return c.Blob(401, "application/problem+json", []byte(`{"code":"invalid_credentials"}`))
		case "broken-401":
			c.Response().Header().Set("Cache-Control", noStore)
			return c.Blob(401, "application/problem+json", []byte(`{"code":"session_required"`))
		case "broken-200":
			c.Response().Header().Set("Cache-Control", noStore)
			return c.Blob(200, "application/json", []byte(`{}`))
		default:
			return missingFamily.VisitDiscoverFamilySessionResponse(c.Response())
		}
	})
	discoverIndividual := func(c *echo.Context) error {
		probes = append(probes, individualSessionPath)
		cookie, _ := c.Request().Cookie("__Host-session")
		if cookie.Value == "individual" {
			return (individual.DiscoverOwnSession200JSONResponse{
				Headers: individual.DiscoverOwnSession200ResponseHeaders{CacheControl: noStore},
				Body: individual.OwnSession{SessionInstanceId: id, AccountId: id, ProfileId: &learner,
					ContextVersion: "1", CsrfToken: "fixture-individual-csrf"},
			}).VisitDiscoverOwnSessionResponse(c.Response())
		}
		return missingIndividual.VisitDiscoverOwnSessionResponse(c.Response())
	}
	router.GET(individualSessionPath, discoverIndividual)
	var service http.Handler = router
	get := func(t *testing.T, path, cookie string) *httptest.ResponseRecorder {
		t.Helper()
		req := httptest.NewRequest(http.MethodGet, path, nil)
		req.AddCookie(&http.Cookie{Name: "__Host-session", Value: cookie})
		res := httptest.NewRecorder()
		service.ServeHTTP(res, req)
		if (res.Code != 404 && res.Header().Get("Cache-Control") != noStore) || res.Header().Get("Set-Cookie") != "" {
			t.Fatalf("discovery changed cache or cookie state: %v", res.Header())
		}
		return res
	}
	requireSessionRequired := func(t *testing.T, reply *httptest.ResponseRecorder) {
		t.Helper()
		if reply.Code != 401 || reply.Header().Get("Content-Type") != "application/problem+json" ||
			strings.TrimSpace(reply.Body.String()) != `{"code":"session_required"}` {
			t.Fatalf("discovery disclosed data or changed its denial: %d %s", reply.Code, reply.Body)
		}
	}
	requireSessionRequired(t, get(t, familySessionPath, "individual"))
	requireSessionRequired(t, get(t, individualSessionPath, "family"))

	schema := contract(t).Components.Schemas["FamilySession"].Value
	// Exercise the documented consumer decision against the generated responses.
	discover := func(t *testing.T, cookie string) string {
		t.Helper()
		reply := get(t, familySessionPath, cookie)
		if reply.Code == 200 {
			var value any
			if json.Unmarshal(reply.Body.Bytes(), &value) == nil && schema.VisitJSON(value) == nil {
				return "family"
			}
			return "unavailable"
		}
		if reply.Code != 401 || reply.Header().Get("Content-Type") != "application/problem+json" {
			return "unavailable"
		}
		var problem map[string]string
		if json.Unmarshal(reply.Body.Bytes(), &problem) != nil || len(problem) != 1 || problem["code"] != "session_required" {
			return "unavailable"
		}
		reply = get(t, individualSessionPath, cookie)
		if reply.Code == 200 {
			var context individual.OwnSession
			if err := json.Unmarshal(reply.Body.Bytes(), &context); err != nil || context.ProfileId == nil || *context.ProfileId != learner {
				t.Fatalf("fallback did not bind the individual projection: %s (%v)", reply.Body, err)
			}
			return "individual"
		}
		requireSessionRequired(t, reply)
		return "guest"
	}
	for _, tc := range []struct {
		cookie, result string
		fallback       bool
	}{
		{"family", "family", false},
		{"individual", "individual", true},
		{"expired", "guest", true},
		{"ineligible", "guest", true},
		{"revoked", "guest", true},
		{"denied", "unavailable", false},
		{"other-401", "unavailable", false},
		{"broken-401", "unavailable", false},
		{"broken-200", "unavailable", false},
		{"closed", "unavailable", false},
	} {
		t.Run(tc.cookie, func(t *testing.T) {
			probes = nil
			want := []string{familySessionPath}
			if tc.fallback {
				want = append(want, individualSessionPath)
			}
			if result := discover(t, tc.cookie); result != tc.result || !slices.Equal(probes, want) {
				t.Fatalf("discovery = %q via %v, want %q via %v", result, probes, tc.result, want)
			}
		})
	}

	t.Run("rollback switches the shell before retiring compatible routes", func(t *testing.T) {
		legacy := echo.New()
		legacy.GET(individualSessionPath, discoverIndividual)
		defer func() { service = router }()
		// In the drain phase, open family-aware pages still need the probe route.
		probes = nil
		if result := discover(t, "individual"); result != "individual" ||
			!slices.Equal(probes, []string{familySessionPath, individualSessionPath}) {
			t.Fatalf("draining family-aware shell could not discover the individual: %s via %v", result, probes)
		}
		// Reverting the service first leaves a mounted shell without its contract.
		service = legacy
		probes = nil
		if result := discover(t, "individual"); result != "unavailable" || len(probes) != 0 {
			t.Fatalf("retired route did not fail closed: %s via %v", result, probes)
		}
		// Deploy the individual-only shell while the compatible service is still live.
		service = router
		before := get(t, individualSessionPath, "individual")
		// Once the family-aware shell has drained, withdraw the compatible routes.
		service = legacy
		after := get(t, individualSessionPath, "individual")
		if before.Code != 200 || after.Code != 200 || before.Body.String() != after.Body.String() {
			t.Fatalf("ordered rollback changed individual discovery: %d %s -> %d %s",
				before.Code, before.Body, after.Code, after.Body)
		}
	})

	t.Run("two documents with the same cookie", func(t *testing.T) {
		discoverTab := func(reply *httptest.ResponseRecorder, version string, wantAlias bool) {
			t.Helper()
			data := reply.Body.Bytes()
			var value map[string]any
			if err := json.Unmarshal(data, &value); err != nil {
				t.Fatal(err)
			}
			_, hasAlias := value["activeProfile"]
			if reply.Code != 200 || schema.VisitJSON(value) != nil || value["contextVersion"] != version ||
				hasAlias != wantAlias || value["sessionInstanceId"] != instance ||
				(wantAlias && !strings.Contains(string(data), `"alias":"Żółw"`)) {
				t.Fatalf("unexpected tab projection at %s: %s", version, data)
			}
		}
		a, b := get(t, familySessionPath, "family"), get(t, familySessionPath, "family")
		discoverTab(a, "1", false)
		discoverTab(b, "1", false)
		familyContext.ContextVersion = "2"
		familyContext.ActiveProfile = &family.AliasProfile{ProfileId: learner, Alias: "Żółw"}
		discoverTab(get(t, familySessionPath, "family"), "2", true)
		discoverTab(get(t, familySessionPath, "family"), "2", true)
	})
}
