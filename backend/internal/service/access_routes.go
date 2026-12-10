package service

import (
	"bytes"
	"io"
	"mime"
	"net/http"
	"strings"

	"github.com/labstack/echo/v5"

	"github.com/zocimek/pudelkowo/backend/internal/individualaccess/generated"
)

const (
	accessPrefix    = "/api/v1/access"
	accessBodyLimit = 16 * 1024
)

func mountAccess(router *echo.Echo, origin string, access generated.ServerInterface) {
	router.Use(accessBoundary(origin, accessPrefix, false))
	if access == nil {
		return
	}

	jsonAccess := accessMutation(true, "X-Access-Request")
	csrf := accessMutation(false, "X-CSRF-Token", "X-Session-Instance", "X-Context-Version")
	confirm := accessMutation(true, "X-CSRF-Token", "X-Session-Instance", "X-Context-Version")
	revoke := accessMutation(true, "X-CSRF-Token", "X-Session-Instance", "X-Context-Version", "X-Management-Proof")
	logout := accessMutation(false, "X-Access-Request", "X-Session-Instance")
	generated.RegisterHandlersWithOptions(router, access, generated.RegisterHandlersOptions{
		OperationMiddlewares: map[string][]echo.MiddlewareFunc{
			"requestEnrollment":      {jsonAccess},
			"activateIndividual":     {jsonAccess},
			"resendEnrollment":       {jsonAccess},
			"loginIndividual":        {jsonAccess},
			"requestPasswordReset":   {jsonAccess},
			"completePasswordReset":  {jsonAccess},
			"signalOwnActivity":      {csrf},
			"logoutOwnSession":       {logout},
			"confirmAccountSecurity": {confirm},
			"revokeOtherSessions":    {revoke},
		},
	})
}

func accessBoundary(origin, prefix string, deferOrigin bool) echo.MiddlewareFunc {
	return func(next echo.HandlerFunc) echo.HandlerFunc {
		return func(c *echo.Context) error {
			request := c.Request()
			path := request.URL.Path
			if path != prefix && !strings.HasPrefix(path, prefix+"/") {
				return next(c)
			}
			c.Response().Header().Set("Cache-Control", "private, no-store")
			if origin == "" {
				return accessProblem(c, http.StatusNotFound, "enrollment_closed")
			}
			origins := request.Header.Values("Origin")
			if "https://"+request.Host != origin ||
				(!deferOrigin && (request.Method == http.MethodPost || len(origins) > 0) &&
					(len(origins) != 1 || origins[0] != origin)) {
				return accessProblem(c, http.StatusForbidden, "csrf_rejected")
			}
			if err := next(c); err != nil {
				// The binder can put header values in errors. Serialize only a problem code.
				status := echo.StatusCode(err)
				if status >= 400 && status < 500 {
					return accessProblem(c, status, "invalid_request")
				}
				return accessProblem(c, http.StatusInternalServerError, "unavailable")
			}
			return nil
		}
	}
}

// Check header presence and cardinality before the generated parameter binder.
// The session handlers verify the CSRF token and management proof against live state.
func accessMutation(jsonBody bool, requiredHeaders ...string) echo.MiddlewareFunc {
	return func(next echo.HandlerFunc) echo.HandlerFunc {
		return func(c *echo.Context) error {
			request := c.Request()
			headers := request.Header
			for _, name := range requiredHeaders {
				values := headers.Values(name)
				if len(values) != 1 || values[0] == "" || strings.Contains(values[0], ",") {
					return accessProblem(c, http.StatusBadRequest, "invalid_request")
				}
				if name == "X-Access-Request" && values[0] != "same-origin" {
					return accessProblem(c, http.StatusForbidden, "csrf_rejected")
				}
			}
			if jsonBody {
				contentTypes := headers.Values("Content-Type")
				mediaType, _, err := mime.ParseMediaType(headers.Get("Content-Type"))
				if len(contentTypes) != 1 || err != nil || mediaType != "application/json" {
					return accessProblem(c, http.StatusUnsupportedMediaType, "invalid_request")
				}
			}
			if request.ContentLength > accessBodyLimit {
				return accessProblem(c, http.StatusRequestEntityTooLarge, "invalid_request")
			}
			// Check streamed bodies too, before the binder or any account operation.
			body, err := io.ReadAll(io.LimitReader(request.Body, accessBodyLimit+1))
			if err != nil {
				return accessProblem(c, http.StatusBadRequest, "invalid_request")
			}
			if len(body) > accessBodyLimit {
				return accessProblem(c, http.StatusRequestEntityTooLarge, "invalid_request")
			}
			request.Body = io.NopCloser(bytes.NewReader(body))
			return next(c)
		}
	}
}

func accessProblem(c *echo.Context, status int, code generated.ProblemCode) error {
	c.Response().Header().Set("Content-Type", "application/problem+json")
	return c.JSON(status, generated.Problem{Code: code})
}
