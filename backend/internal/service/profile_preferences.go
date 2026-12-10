package service

import (
	"github.com/labstack/echo/v5"

	"github.com/zocimek/pudelkowo/backend/internal/profilepreferences"
	api "github.com/zocimek/pudelkowo/backend/internal/profilepreferences/generated"
)

// This route group shares the access origin and no-store boundary.
func mountProfilePreferences(router *echo.Echo, transaction profilepreferences.Handler) {
	api.RegisterHandlersWithOptions(router, transaction, api.RegisterHandlersOptions{
		OperationMiddlewares: map[string][]echo.MiddlewareFunc{
			"saveProfilePreferences": {accessMutation(true, "X-CSRF-Token", "X-Session-Instance", "X-Context-Version")},
		},
	})
}
