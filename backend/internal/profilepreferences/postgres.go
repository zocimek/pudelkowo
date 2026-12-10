package profilepreferences

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	api "github.com/zocimek/pudelkowo/backend/internal/profilepreferences/generated"
)

func read(ctx context.Context, tx pgx.Tx, account, profile uuid.UUID) (api.ProfilePreferences, error) {
	var locale api.Locale
	err := tx.QueryRow(ctx, `
SELECT locale FROM pudelkowo.profile_preferences
WHERE account_id = $1 AND profile_id = $2`, account, profile).Scan(&locale)
	if errors.Is(err, pgx.ErrNoRows) {
		return api.ProfilePreferences{}, nil
	}
	return api.ProfilePreferences{Locale: &locale}, err
}

func save(ctx context.Context, tx pgx.Tx, account, profile uuid.UUID, locale api.Locale) error {
	_, err := tx.Exec(ctx, `
INSERT INTO pudelkowo.profile_preferences (account_id, profile_id, locale)
VALUES ($1, $2, $3)
ON CONFLICT (account_id, profile_id) DO UPDATE SET locale = EXCLUDED.locale`, account, profile, locale)
	return err
}
