package service

import (
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/iotest"

	"github.com/labstack/echo/v5"

	"github.com/zocimek/pudelkowo/backend/internal/individualaccess/generated"
)

const qaOrigin = "https://127.0.0.1:34977"

type accessRouteProbe struct {
	generated.ServerInterface
}

func (accessRouteProbe) RequestEnrollment(c *echo.Context, params generated.RequestEnrollmentParams) error {
	if params.XAccessRequest != "same-origin" {
		return errors.New("unexpected binder value")
	}
	return c.NoContent(http.StatusAccepted)
}

func (accessRouteProbe) DiscoverOwnSession(c *echo.Context) error {
	return c.NoContent(http.StatusOK)
}

func (accessRouteProbe) ConfirmAccountSecurity(*echo.Context, generated.ConfirmAccountSecurityParams) error {
	return errors.New("internal-sensitive-value")
}

func TestAccessBoundaryAtGeneratedRoutes(t *testing.T) {
	const sessionPath = accessPrefix + "/session"
	const confirmationPath = sessionPath + "/management-proof"
	postHeaders := http.Header{
		"Origin":           {qaOrigin},
		"Content-Type":     {"application/json; charset=utf-8"},
		"X-Access-Request": {"same-origin"},
	}
	credentialHeaders := http.Header{
		"Origin":             {qaOrigin},
		"Content-Type":       {"application/json"},
		"X-Csrf-Token":       {"synthetic-csrf"},
		"X-Session-Instance": {"d6071aaa-16ef-43bb-91b5-bfe78d288162"},
		"X-Context-Version":  {"1"},
	}

	for _, test := range []struct {
		name, method, url string
		base              http.Header
		header            string
		values            []string
		status            int
		code              string
	}{
		{"unavailable while closed", "POST", qaOrigin + accessPrefix + "/enrollment", nil, "", nil, 404, "enrollment_closed"},
		{"valid enrollment", "POST", qaOrigin + accessPrefix + "/enrollment", postHeaders, "", nil, 202, ""},
		{"missing origin before missing binder fields", "POST", qaOrigin + accessPrefix + "/enrollment", nil, "", nil, 403, "csrf_rejected"},
		{"foreign origin", "POST", qaOrigin + accessPrefix + "/enrollment", postHeaders, "Origin", []string{"https://foreign.test"}, 403, "csrf_rejected"},
		{"duplicate origin", "POST", qaOrigin + accessPrefix + "/enrollment", postHeaders, "Origin", []string{qaOrigin, qaOrigin}, 403, "csrf_rejected"},
		{"missing action header", "POST", qaOrigin + accessPrefix + "/enrollment", postHeaders, "X-Access-Request", nil, 400, "invalid_request"},
		{"empty action header", "POST", qaOrigin + accessPrefix + "/enrollment", postHeaders, "X-Access-Request", []string{""}, 400, "invalid_request"},
		{"merged action header", "POST", qaOrigin + accessPrefix + "/enrollment", postHeaders, "X-Access-Request", []string{"same-origin,same-origin"}, 400, "invalid_request"},
		{"wrong action header", "POST", qaOrigin + accessPrefix + "/enrollment", postHeaders, "X-Access-Request", []string{"invalid"}, 403, "csrf_rejected"},
		{"ambiguous content type", "POST", qaOrigin + accessPrefix + "/enrollment", postHeaders, "Content-Type", []string{"application/json", "text/plain"}, 415, "invalid_request"},
		{"invalid MIME parameter", "POST", qaOrigin + accessPrefix + "/enrollment", postHeaders, "Content-Type", []string{"application/json; charset"}, 415, "invalid_request"},
		{"non-JSON body", "POST", qaOrigin + accessPrefix + "/enrollment", postHeaders, "Content-Type", []string{"text/plain"}, 415, "invalid_request"},
		{"discover with no origin", "GET", qaOrigin + sessionPath, nil, "", nil, 200, ""},
		{"discover with matching origin", "GET", qaOrigin + sessionPath, nil, "Origin", []string{qaOrigin}, 200, ""},
		{"cross-origin discovery", "GET", qaOrigin + sessionPath, nil, "Origin", []string{"https://foreign.test"}, 403, "csrf_rejected"},
		{"wrong request host", "GET", "http://127.0.0.1:3300" + sessionPath, nil, "X-Forwarded-Host", []string{"127.0.0.1:34977"}, 403, "csrf_rejected"},
		{"missing csrf", "POST", qaOrigin + confirmationPath, credentialHeaders, "X-Csrf-Token", nil, 400, "invalid_request"},
		{"repeated csrf", "POST", qaOrigin + confirmationPath, credentialHeaders, "X-Csrf-Token", []string{"one", "two"}, 400, "invalid_request"},
		{"binder rejects invalid session UUID", "POST", qaOrigin + confirmationPath, credentialHeaders, "X-Session-Instance", []string{"internal-sensitive-value"}, 400, "invalid_request"},
		{"handler error is sanitized", "POST", qaOrigin + confirmationPath, credentialHeaders, "", nil, 500, "unavailable"},
		{"unknown access path", "GET", qaOrigin + accessPrefix, nil, "", nil, 404, "invalid_request"},
		{"guest path keeps its error", "GET", qaOrigin + "/guest", nil, "", nil, 404, ""},
	} {
		t.Run(test.name, func(t *testing.T) {
			router := echo.New()
			if test.code == "enrollment_closed" {
				mountAccess(router, "", nil)
			} else {
				mountAccess(router, qaOrigin, accessRouteProbe{})
			}
			req := httptest.NewRequest(test.method, test.url, strings.NewReader("{}"))
			if test.base != nil {
				req.Header = test.base.Clone()
			}
			if test.header != "" {
				req.Header[test.header] = test.values
			}
			response := httptest.NewRecorder()
			router.ServeHTTP(response, req)
			if response.Code != test.status {
				t.Fatalf("status = %d, want %d", response.Code, test.status)
			}
			if strings.Contains(response.Body.String(), "internal-sensitive-value") {
				t.Fatal("response disclosed an error detail")
			}
			if test.url != qaOrigin+"/guest" && response.Header().Get("Cache-Control") != "private, no-store" {
				t.Fatal("access response must not be cached")
			}
			if test.code != "" && (response.Header().Get("Content-Type") != "application/problem+json" ||
				strings.TrimSpace(response.Body.String()) != `{"code":"`+test.code+`"}`) {
				t.Fatalf("unexpected access problem: %s %s", response.Header().Get("Content-Type"), response.Body)
			}
		})
	}
}

func TestAccessBodyLimitPrecedesBindingAndPreservesAcceptedBody(t *testing.T) {
	route := qaOrigin + accessPrefix + "/enrollment"
	payload := strings.Repeat("x", 16*1024)
	router := echo.New()
	probe := &bodyProbe{}
	mountAccess(router, qaOrigin, probe)

	for _, test := range []struct {
		name   string
		body   io.Reader
		length int64
		status int
	}{
		{"at the limit", strings.NewReader(payload), int64(len(payload)), 202},
		{"known oversized", strings.NewReader(payload + "x"), int64(len(payload) + 1), 413},
		{"streamed oversized", strings.NewReader(payload + "x"), -1, 413},
		{"stream read fails", iotest.ErrReader(errors.New("internal-sensitive-value")), -1, 400},
	} {
		t.Run(test.name, func(t *testing.T) {
			probe.body = ""
			req := httptest.NewRequest(http.MethodPost, route, test.body)
			req.ContentLength = test.length
			req.Header.Set("Origin", qaOrigin)
			req.Header.Set("Content-Type", "application/json")
			req.Header.Set("X-Access-Request", "same-origin")
			response := httptest.NewRecorder()
			router.ServeHTTP(response, req)
			if response.Code != test.status || response.Header().Get("Cache-Control") != "private, no-store" {
				t.Fatalf("unexpected status or cache control: %d %v", response.Code, response.Header())
			}
			if test.status == 202 {
				if probe.body != payload {
					t.Fatal("accepted request body was not passed through")
				}
			} else if probe.body != "" || response.Header().Get("Content-Type") != "application/problem+json" ||
				strings.TrimSpace(response.Body.String()) != `{"code":"invalid_request"}` {
				t.Fatal("body failure must return a generic problem before binding")
			}
		})
	}
}

type bodyProbe struct {
	generated.ServerInterface
	body string
}

func (p *bodyProbe) RequestEnrollment(c *echo.Context, _ generated.RequestEnrollmentParams) error {
	body, err := io.ReadAll(c.Request().Body)
	p.body = string(body)
	if err != nil {
		return err
	}
	return c.NoContent(http.StatusAccepted)
}
