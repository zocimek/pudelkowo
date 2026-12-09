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
	send := func(service http.Handler, path, cookie string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(http.MethodGet, path, nil)
		req.AddCookie(&http.Cookie{Name: "__Host-session", Value: cookie})
		res := httptest.NewRecorder()
		service.ServeHTTP(res, req)
		return res
	}
	getPrivate := func(t *testing.T, service http.Handler, path, cookie string) *httptest.ResponseRecorder {
		t.Helper()
		res := send(service, path, cookie)
		if res.Header().Get("Cache-Control") != noStore || res.Header().Get("Set-Cookie") != "" {
			t.Fatalf("discovery changed cache or cookie state: %v", res.Header())
		}
		return res
	}
	get := func(t *testing.T, path, cookie string) *httptest.ResponseRecorder {
		t.Helper()
		return getPrivate(t, router, path, cookie)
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
	discover := func(t *testing.T, get func(*testing.T, string, string) *httptest.ResponseRecorder, cookie string) string {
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
			if result := discover(t, get, tc.cookie); result != tc.result || !slices.Equal(probes, want) {
				t.Fatalf("discovery = %q via %v, want %q via %v", result, probes, tc.result, want)
			}
		})
	}

	t.Run("rollback switches the shell before retiring compatible routes", func(t *testing.T) {
		legacy := http.NewServeMux()
		legacy.HandleFunc("GET "+individualSessionPath, func(w http.ResponseWriter, r *http.Request) {
			probes = append(probes, r.URL.Path)
			cookie, err := r.Cookie("__Host-session")
			if err != nil || cookie.Value != "individual" {
				t.Fatalf("legacy discovery did not receive the individual cookie: %v", err)
			}
			w.Header().Set("Cache-Control", noStore)
			w.Header().Set("Content-Type", "application/json")
			const legacyReply = `{"accountId":"` + instance + `","profileId":"` + profile +
				`","sessionInstanceId":"` + instance + `","contextVersion":"1","csrfToken":"legacy-csrf","trustedDevice":false}`
			if _, err := w.Write([]byte(legacyReply)); err != nil {
				t.Fatal(err)
			}
		})

		probes = nil
		if result := discover(t, get, "individual"); result != "individual" ||
			!slices.Equal(probes, []string{familySessionPath, individualSessionPath}) {
			t.Fatalf("draining family-aware shell could not discover the individual: %s via %v", result, probes)
		}

		// The retired family route is the only request outside a mounted access boundary.
		probes = nil
		retired := func(t *testing.T, path, cookie string) *httptest.ResponseRecorder {
			t.Helper()
			if path != familySessionPath {
				t.Fatalf("discovery fell back after the service retired %s", familySessionPath)
			}
			probes = append(probes, path)
			res := send(legacy, path, cookie)
			if res.Code != 404 || res.Header().Get("Set-Cookie") != "" {
				t.Fatalf("unexpected retired-route response: %d %v", res.Code, res.Header())
			}
			return res
		}
		if result := discover(t, retired, "individual"); result != "unavailable" ||
			!slices.Equal(probes, []string{familySessionPath}) {
			t.Fatalf("retired route did not fail closed: %s via %v", result, probes)
		}

		// The individual-only consumer goes directly to its discovery endpoint in both phases.
		for _, phase := range []struct {
			service http.Handler
			csrf    string
		}{
			{router, "fixture-individual-csrf"},
			{legacy, "legacy-csrf"},
		} {
			probes = nil
			reply := getPrivate(t, phase.service, individualSessionPath, "individual")
			var session individual.OwnSession
			if err := json.Unmarshal(reply.Body.Bytes(), &session); err != nil {
				t.Fatal(err)
			}
			if !slices.Equal(probes, []string{individualSessionPath}) || reply.Code != 200 ||
				reply.Header().Get("Content-Type") != "application/json" || session.AccountId != id ||
				session.SessionInstanceId != id || session.ProfileId == nil || *session.ProfileId != learner ||
				session.ContextVersion != "1" || session.CsrfToken != phase.csrf {
				t.Fatalf("individual-only discovery via %v at %s: %d %s", probes, phase.csrf, reply.Code, reply.Body)
			}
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
