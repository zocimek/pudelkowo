package identity

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/zocimek/pudelkowo/backend/internal/passwordcredential"
)

type executor interface {
	Exec(context.Context, string, ...any) (pgconn.CommandTag, error)
}

type database interface {
	executor
	Begin(context.Context) (pgx.Tx, error)
}

type postgresStore struct {
	db     database
	config Config
}

// The conflict update serializes each purpose/dimension/key. A denied attempt
// leaves the current window unchanged.
const reserveSQL = `
INSERT INTO pudelkowo.access_attempts AS attempts
    (purpose, dimension, key_digest, window_started_at, attempt_count)
VALUES ($1, $2, sha256(convert_to($3, 'UTF8')), statement_timestamp(), 1)
ON CONFLICT (purpose, dimension, key_digest) DO UPDATE SET
    window_started_at = CASE WHEN attempts.window_started_at <=
        EXCLUDED.window_started_at - $4 * interval '1 microsecond'
        THEN EXCLUDED.window_started_at ELSE attempts.window_started_at END,
    attempt_count = CASE WHEN attempts.window_started_at <=
        EXCLUDED.window_started_at - $4 * interval '1 microsecond'
        THEN 1 ELSE attempts.attempt_count + 1 END
WHERE attempts.window_started_at <= EXCLUDED.window_started_at - $4 * interval '1 microsecond'
   OR attempts.attempt_count < $5`

func (s postgresStore) reserve(ctx context.Context, db executor, reason purpose, dimension, key string, limit int) (bool, error) {
	tag, err := db.Exec(ctx, reserveSQL, reason, dimension, key, float64(s.config.LimitWindow.Microseconds()), limit)
	return tag.RowsAffected() == 1, err
}

func (s postgresStore) issue(ctx context.Context, reason purpose, email, client string, digest [32]byte) (bool, error) {
	send := false
	err := pgx.BeginFunc(ctx, s.db, func(tx pgx.Tx) error {
		allowed, err := s.reserve(ctx, tx, reason, "client", "mail:"+client, s.config.ClientLimit)
		if err != nil || !allowed {
			return err
		}
		allowed, err = s.reserve(ctx, tx, reason, "address", email, s.config.AddressLimit)
		if err != nil || !allowed {
			return err
		}
		if reason == enrollment {
			_, err = tx.Exec(ctx, `
INSERT INTO pudelkowo.accounts (id, normalized_email) VALUES (gen_random_uuid(), $1)
ON CONFLICT (normalized_email) DO NOTHING`, email)
			if err != nil {
				return err
			}
		}
		// Enrollment, reset issuance, completion and session issuance synchronize
		// on the account row before inspecting or mutating account state.
		var accountID string
		var verified bool
		err = tx.QueryRow(ctx, `
SELECT account.id::text, account.verified_at IS NOT NULL FROM pudelkowo.accounts AS account
WHERE account.normalized_email = $1 AND account.kind = 'individual'
  AND (NOT $2 OR EXISTS (
      SELECT FROM pudelkowo.password_credentials WHERE account_id = account.id
  ))
FOR UPDATE`, email, reason == passwordReset).Scan(&accountID, &verified)
		if errors.Is(err, pgx.ErrNoRows) {
			return nil
		}
		if err != nil || verified != (reason == passwordReset) {
			return err
		}
		lifetime := 30
		if reason == passwordReset {
			lifetime = 15
		}
		_, err = tx.Exec(ctx, `
INSERT INTO pudelkowo.email_challenges (token_digest, purpose, account_id, issued_at, expires_at)
VALUES ($1, $2, $3::uuid, statement_timestamp(), statement_timestamp() + $4 * interval '1 minute')`,
			digest[:], reason, accountID, float64(lifetime))
		send = err == nil
		return err
	})
	return send && err == nil, err
}

func (s postgresStore) complete(ctx context.Context, reason purpose, client string, digest [32]byte, password string) error {
	// Keep the completion budget independent of mail and charge invalid or
	// replayed proof attempts even when the challenge transaction rolls back.
	allowed, err := s.reserve(ctx, s.db, reason, "client", "complete:"+client, s.config.ClientLimit)
	if err != nil {
		return err
	}
	if !allowed {
		return errThrottled
	}
	return pgx.BeginFunc(ctx, s.db, func(tx pgx.Tx) error {
		var accountID, email string
		err := tx.QueryRow(ctx, `
SELECT account.id::text, account.normalized_email
FROM pudelkowo.accounts AS account
WHERE account.id = (
    SELECT account_id FROM pudelkowo.email_challenges
    WHERE token_digest = $1 AND purpose = $2 AND consumed_at IS NULL
      AND expires_at > clock_timestamp()
) AND account.kind = 'individual' AND (account.verified_at IS NOT NULL) = $3
  AND (NOT $3 OR EXISTS (
      SELECT FROM pudelkowo.password_credentials WHERE account_id = account.id
  ))
FOR UPDATE`, digest[:], reason, reason == passwordReset).Scan(&accountID, &email)
		if errors.Is(err, pgx.ErrNoRows) {
			return errChallenge
		}
		if err != nil {
			return err
		}
		if normalized, ok := NormalizeEmail(email); !ok || normalized != email {
			return errChallenge
		}
		// Recheck after taking the account lock. A competing completion may
		// have invalidated this proof while the lock was being acquired.
		tag, err := tx.Exec(ctx, `
UPDATE pudelkowo.email_challenges SET consumed_at = greatest(issued_at, clock_timestamp())
WHERE token_digest = $1 AND account_id = $2::uuid AND purpose = $3
  AND consumed_at IS NULL AND expires_at > clock_timestamp()`, digest[:], accountID, reason)
		if err != nil {
			return err
		}
		if tag.RowsAffected() != 1 {
			return errChallenge
		}
		passwordDigest, err := passwordcredential.Hash(password)
		if err != nil {
			return err
		}
		if reason == enrollment {
			err = activate(ctx, tx, accountID, passwordDigest)
		} else {
			err = reset(ctx, tx, accountID, passwordDigest)
		}
		if err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `
UPDATE pudelkowo.email_challenges SET consumed_at = greatest(issued_at, statement_timestamp())
WHERE account_id = $1::uuid AND purpose = $2 AND consumed_at IS NULL`, accountID, reason)
		return err
	})
}

func activate(ctx context.Context, tx executor, accountID, passwordDigest string) error {
	_, err := tx.Exec(ctx, `
WITH verified AS (
    UPDATE pudelkowo.accounts SET verified_at = statement_timestamp()
    WHERE id = $1::uuid RETURNING id
), credential AS (
    INSERT INTO pudelkowo.password_credentials (account_id, password_digest)
    SELECT id, $2 FROM verified
)
INSERT INTO pudelkowo.profiles (id, account_id)
SELECT gen_random_uuid(), id FROM verified`, accountID, passwordDigest)
	return err
}

func reset(ctx context.Context, tx executor, accountID, passwordDigest string) error {
	tag, err := tx.Exec(ctx, `
WITH credential AS (
    UPDATE pudelkowo.password_credentials SET password_digest = $2
    WHERE account_id = $1::uuid RETURNING account_id
), revoked AS (
    UPDATE pudelkowo.sessions
    SET revoked_at = greatest(issued_at, statement_timestamp()), management_proof_digest = NULL,
        management_scope = NULL, management_context_version = NULL, management_expires_at = NULL
    WHERE account_id IN (SELECT account_id FROM credential) AND revoked_at IS NULL
)
SELECT account_id FROM credential`, accountID, passwordDigest)
	if err == nil && tag.RowsAffected() != 1 {
		return errChallenge
	}
	return err
}
