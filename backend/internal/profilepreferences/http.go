package profilepreferences

import (
	"context"
	"encoding/json/v2"
	"net/http"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/labstack/echo/v5"

	api "github.com/zocimek/pudelkowo/backend/internal/profilepreferences/generated"
)

// Handler delegates authorization, transaction ownership and activity renewal
// to the access service. The callback receives the live account and profile.
type Handler func(c *echo.Context, instance uuid.UUID, version, csrf string, interactive bool,
	use func(context.Context, pgx.Tx, uuid.UUID, uuid.UUID) (any, error)) error

func (h Handler) ReadProfilePreferences(c *echo.Context, params api.ReadProfilePreferencesParams) error {
	return h.withContext(c, params.XSessionInstance, params.XContextVersion, params.XCSRFToken, params.LearnerActivity,
		func(ctx context.Context, tx pgx.Tx, account, profile uuid.UUID) (any, error) {
			return read(ctx, tx, account, profile)
		})
}

func (h Handler) SaveProfilePreferences(c *echo.Context, params api.SaveProfilePreferencesParams) error {
	// The service's access middleware has already bounded the body and checked its media type.
	var input api.SavePreferences
	if err := json.UnmarshalRead(c.Request().Body, &input, json.RejectUnknownMembers(true)); err != nil || !input.Locale.Valid() {
		return invalidRequest(c)
	}
	return h.withContext(c, params.XSessionInstance, params.XContextVersion, params.XCSRFToken, params.LearnerActivity,
		func(ctx context.Context, tx pgx.Tx, account, profile uuid.UUID) (any, error) {
			return api.ProfilePreferences{Locale: &input.Locale}, save(ctx, tx, account, profile, input.Locale)
		})
}

func (h Handler) withContext(c *echo.Context, instance uuid.UUID, version, csrf string, activity *api.LearnerActivity,
	use func(context.Context, pgx.Tx, uuid.UUID, uuid.UUID) (any, error)) error {
	if activity != nil && !activity.Valid() {
		return invalidRequest(c)
	}
	return h(c, instance, version, csrf, activity != nil, use)
}

func invalidRequest(c *echo.Context) error {
	c.Response().Header().Set("Content-Type", "application/problem+json")
	return c.JSON(http.StatusBadRequest, api.Problem{Code: "invalid_request"})
}
