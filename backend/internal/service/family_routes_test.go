package service

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/labstack/echo/v5"

	family "github.com/zocimek/pudelkowo/backend/internal/familyaccess/generated"
)

type familyRouteProbe struct{ family.ServerInterface }

func (familyRouteProbe) ListFamilyProfiles(c *echo.Context, p family.ListFamilyProfilesParams) error {
	return c.String(http.StatusOK, p.XManagementProof)
}

func TestFamilyRouteBoundary(t *testing.T) {
	const origin = "https://127.0.0.1:12345"
	for _, tc := range []struct {
		name, base, version string
		proof               []string
		status              int
		body                string
	}{
		{name: "disabled", base: "", status: 404, body: `{"code":"enrollment_closed"}`},
		{name: "missing proof reaches live authorization", base: origin, version: "1", status: 200, body: "-"},
		{name: "empty proof reaches live authorization", base: origin, version: "1", proof: []string{""}, status: 200, body: "-"},
		{name: "ambiguous proof is unusable", base: origin, version: "1", proof: []string{"one", "two"}, status: 200, body: "-"},
		{name: "valid header preserved", base: origin, version: "1", proof: []string{"opaque-fixture"}, status: 200, body: "opaque-fixture"},
		{name: "binder errors are safe", base: origin, status: 400, body: `{"code":"invalid_request"}`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			router := echo.New()
			var handler family.ServerInterface
			if tc.base != "" {
				handler = familyRouteProbe{}
			}
			mountFamilyAccess(router, tc.base, handler)
			req := httptest.NewRequest("GET", origin+"/api/v1/family-access/profiles", nil)
			req.Header.Set("X-Session-Instance", "a01b8000-992e-4331-8342-0991bcdebf4a")
			if tc.version != "" {
				req.Header.Set("X-Context-Version", tc.version)
			}
			for _, proof := range tc.proof {
				req.Header.Add("X-Management-Proof", proof)
			}
			reply := httptest.NewRecorder()
			router.ServeHTTP(reply, req)
			if reply.Code != tc.status || strings.TrimSpace(reply.Body.String()) != tc.body || reply.Header().Get("Cache-Control") != "private, no-store" {
				t.Fatalf("route returned %d %s", reply.Code, reply.Body)
			}
		})
	}
}
