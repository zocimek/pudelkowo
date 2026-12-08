package contractfixture

import (
	"context"
	"fmt"

	"github.com/getkin/kin-openapi/openapi3"
	"github.com/labstack/echo/v5"
	"github.com/labstack/echo/v5/middleware"
	echovalidator "github.com/oapi-codegen/echo-v5-middleware"

	"github.com/zocimek/pudelkowo/backend/internal/contractfixture/generated"
)

// New builds the isolated interoperability router from the authoritative file.
// afterValidation middleware runs only after a request passes schema validation.
func New(specPath string, handler generated.StrictServerInterface, afterValidation ...echo.MiddlewareFunc) (*echo.Echo, error) {
	spec, err := openapi3.NewLoader().LoadFromFile(specPath)
	if err != nil {
		return nil, fmt.Errorf("load fixture contract: %w", err)
	}

	router := echo.New()
	router.HTTPErrorHandler = fixtureHTTPError
	router.Use(middleware.Recover())
	generated.RegisterHandlersWithOptions(router, generated.NewStrictHandler(handler, nil), generated.RegisterHandlersOptions{
		OperationMiddlewares: map[string][]echo.MiddlewareFunc{
			"probeFixture": append([]echo.MiddlewareFunc{middleware.BodyLimit(4096), echovalidator.OapiRequestValidator(spec)}, afterValidation...),
		},
	})
	return router, nil
}

type Probe struct{}

func (Probe) ProbeFixture(_ context.Context, request generated.ProbeFixtureRequestObject) (generated.ProbeFixtureResponseObject, error) {
	body := request.Body
	result := generated.ProbeFixture200JSONResponse{
		Probe: request.Probe, Mode: body.Mode, Labels: body.Labels, CountState: generated.Absent,
	}
	switch {
	case body.Count.IsNull():
		result.CountState = generated.ExplicitNull
	case body.Count.IsSpecified():
		value := body.Count.MustGet()
		result.CountState = generated.Value
		result.CountValue = &value
	}
	return result, nil
}
