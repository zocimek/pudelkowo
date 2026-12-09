package service

import (
	"github.com/labstack/echo/v5"

	family "github.com/zocimek/pudelkowo/backend/internal/familyaccess/generated"
)

func mountFamilyAccess(router *echo.Echo, origin string, access family.ServerInterface) {
	router.Use(accessBoundary(origin, "/api/v1/family-access", true))
	if access == nil {
		return
	}
	jsonAccess := accessMutation(true, "X-Access-Request")
	family.RegisterHandlersWithOptions(router, access, family.RegisterHandlersOptions{
		OperationMiddlewares: map[string][]echo.MiddlewareFunc{
			"activateAccount":     {jsonAccess},
			"signInAccount":       {jsonAccess},
			"confirmFamilyPicker": {familyAuthorityHeaders("X-CSRF-Token")},
			"listFamilyProfiles":  {familyAuthorityHeaders("X-Management-Proof")},
			"createFamilyProfile": {familyAuthorityHeaders("X-CSRF-Token", "X-Management-Proof")},
			"selectFamilyProfile": {familyAuthorityHeaders("X-CSRF-Token", "X-Management-Proof")},
		},
	})
}

// The generated binder requires authority headers. Carry a non-secret sentinel
// into the handler so a stale context still wins over missing authority.
func familyAuthorityHeaders(names ...string) echo.MiddlewareFunc {
	return func(next echo.HandlerFunc) echo.HandlerFunc {
		return func(c *echo.Context) error {
			request := c.Request()
			headers := request.Header.Clone()
			for _, name := range names {
				values := headers.Values(name)
				if len(values) != 1 || values[0] == "" {
					headers.Set(name, "-")
				}
			}
			bound := request.WithContext(request.Context())
			bound.Header = headers
			c.SetRequest(bound)
			defer c.SetRequest(request)
			return next(c)
		}
	}
}
