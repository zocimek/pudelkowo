package service

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/labstack/echo/v5"
)

func TestProfilePreferencesAccessBoundary(t *testing.T) {
	const path = "/api/v1/access/profile/preferences"
	for _, test := range []struct {
		name, method, origin, hostOrigin, mediaType, payload string
		wantStatus, wantCalls                                int
		duplicateContext                                     bool
	}{
		{name: "passive read", method: "GET", hostOrigin: qaOrigin, wantStatus: 200, wantCalls: 1},
		{name: "same-origin write", method: "POST", hostOrigin: qaOrigin, origin: qaOrigin, mediaType: "application/json",
			payload: `{"locale":"en"}`, wantStatus: 200, wantCalls: 1},
		{name: "disabled QA", method: "GET", wantStatus: 404},
		{name: "cross-origin write", method: "POST", hostOrigin: qaOrigin, origin: "https://another.test", wantStatus: 403},
		{name: "untyped payload", method: "POST", hostOrigin: qaOrigin, origin: qaOrigin, mediaType: "text/plain", wantStatus: 415},
		{name: "oversized payload", method: "POST", hostOrigin: qaOrigin, origin: qaOrigin, mediaType: "application/json",
			payload: strings.Repeat("x", accessBodyLimit+1), wantStatus: 413},
		{name: "ambiguous read context", method: "GET", hostOrigin: qaOrigin, duplicateContext: true, wantStatus: 400},
		{name: "ambiguous write context", method: "POST", hostOrigin: qaOrigin, origin: qaOrigin, mediaType: "application/json",
			payload: `{"locale":"en"}`, duplicateContext: true, wantStatus: 400},
	} {
		t.Run(test.name, func(t *testing.T) {
			router := echo.New()
			mountAccess(router, test.hostOrigin, nil)
			calls := 0
			mountProfilePreferences(router, func(c *echo.Context, _ uuid.UUID, _, _ string, _ bool,
				_ func(context.Context, pgx.Tx, uuid.UUID, uuid.UUID) (any, error)) error {
				calls++
				return c.JSON(http.StatusOK, map[string]string{})
			})
			request := httptest.NewRequest(test.method, qaOrigin+path, strings.NewReader(test.payload))
			if test.origin != "" {
				request.Header.Set("Origin", test.origin)
			}
			if test.mediaType != "" {
				request.Header.Set("Content-Type", test.mediaType)
			}
			request.Header.Set("X-Session-Instance", uuid.New().String())
			request.Header.Set("X-Context-Version", "1")
			request.Header.Set("X-CSRF-Token", "fixture")
			if test.duplicateContext {
				request.Header.Add("X-Context-Version", "2")
			}
			reply := httptest.NewRecorder()
			router.ServeHTTP(reply, request)
			if reply.Code != test.wantStatus || calls != test.wantCalls || reply.Header().Get("Cache-Control") != "private, no-store" {
				t.Fatalf("unexpected status, callback count or headers: %d %d %v (%s)", reply.Code, calls, reply.Header(), reply.Body)
			}
		})
	}
}
