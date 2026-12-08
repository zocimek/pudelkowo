package contractfixture

import (
	"net/http"

	"github.com/labstack/echo/v5"

	"github.com/zocimek/pudelkowo/backend/internal/contractfixture/generated"
)

func fixtureHTTPError(c *echo.Context, err error) {
	if echo.StatusCode(err) != http.StatusBadRequest {
		echo.DefaultHTTPErrorHandler(false)(c, err)
		return
	}
	response, _ := echo.UnwrapResponse(c.Response())
	if response != nil && response.Committed {
		return
	}

	problem := generated.ProbeFixture400ApplicationProblemPlusJSONResponse{
		Type: "urn:pudelkowo:fixture:invalid-request", Title: "Invalid request",
		Status: http.StatusBadRequest, Code: "invalid_request",
	}
	if writeErr := problem.VisitProbeFixtureResponse(c.Response()); writeErr != nil {
		c.Logger().Error("failed to write fixture problem response", "error", writeErr)
	}
}
