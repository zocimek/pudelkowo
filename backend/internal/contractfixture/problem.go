package contractfixture

import (
	"errors"
	"net/http"

	"github.com/labstack/echo/v5"
	"github.com/labstack/echo/v5/middleware"

	"github.com/zocimek/pudelkowo/backend/internal/contractfixture/generated"
)

func fixtureHTTPError(c *echo.Context, err error) {
	response, _ := echo.UnwrapResponse(c.Response())
	if response != nil && response.Committed {
		return
	}

	status := echo.StatusCode(err)
	var recovered *middleware.PanicStackError
	switch {
	case errors.As(err, &recovered):
		status = http.StatusInternalServerError
	case errors.Is(err, echo.ErrStatusRequestEntityTooLarge):
		// The validator wraps streamed read failures in a 400.
		status = http.StatusRequestEntityTooLarge
	}

	const typePrefix = "urn:pudelkowo:fixture:"
	problem := generated.Problem{Status: status}
	switch status {
	case http.StatusBadRequest:
		problem.Type, problem.Title, problem.Code = typePrefix+"invalid-request", "Invalid request", "invalid_request"
	case http.StatusNotFound:
		problem.Type, problem.Title, problem.Code = typePrefix+"not-found", "Not found", "not_found"
	case http.StatusMethodNotAllowed:
		problem.Type, problem.Title, problem.Code = typePrefix+"method-not-allowed", "Method not allowed", "method_not_allowed"
	case http.StatusRequestEntityTooLarge:
		problem.Type, problem.Title, problem.Code = typePrefix+"payload-too-large", "Payload too large", "payload_too_large"
	default:
		problem.Status = http.StatusInternalServerError
		problem.Type, problem.Title, problem.Code = typePrefix+"internal-error", "Internal error", "internal_error"
	}
	c.Response().Header().Set(echo.HeaderContentType, "application/problem+json")
	if writeErr := c.JSON(problem.Status, problem); writeErr != nil {
		c.Logger().Error("failed to write fixture problem response", "error", writeErr)
	}
}
