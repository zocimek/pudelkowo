package accesssession

import (
	"context"
	"encoding/binary"
	"errors"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5"
)

type attempt struct {
	purpose, dimension string
	key                []byte
	limit              Backoff
	start              time.Time
	count              int
	blocked            *time.Time
}

// Advisory locks serialize admission even before a counter exists. Distinct
// namespaces keep client/session-first acquisition independent of account counters.
func lockAttempt(ctx context.Context, tx pgx.Tx, purpose, dimension, key string, limit Backoff) (attempt, error) {
	lock := digest(purpose + ":" + dimension + ":" + key)
	// Reserve separate namespaces within the bigint advisory lock space.
	lock[0] &= 0x7f
	if dimension == "account" {
		lock[0] |= 0x80
	}
	if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock($1)`, int64(binary.BigEndian.Uint64(lock))); err != nil {
		return attempt{}, err
	}
	a := attempt{purpose: purpose, dimension: dimension, key: digest(key), limit: limit}
	err := tx.QueryRow(ctx, `
SELECT window_started_at, attempt_count, blocked_until
FROM pudelkowo.access_attempts WHERE purpose = $1 AND dimension = $2 AND key_digest = $3`,
		purpose, dimension, a.key).Scan(&a.start, &a.count, &a.blocked)
	if errors.Is(err, pgx.ErrNoRows) {
		err = nil
	}
	return a, err
}

func (a attempt) wait(now time.Time) time.Duration {
	if a.blocked == nil {
		return 0
	}
	return max(0, min(a.blocked.Sub(now), a.limit.Cooldown))
}

func throttled(retry time.Duration) response {
	return response{status: http.StatusTooManyRequests, code: "throttled", retry: retry}
}

func (a attempt) record(ctx context.Context, tx pgx.Tx, now time.Time, clear bool) error {
	if clear {
		_, err := tx.Exec(ctx, `DELETE FROM pudelkowo.access_attempts
WHERE purpose = $1 AND dimension = $2 AND key_digest = $3`, a.purpose, a.dimension, a.key)
		return err
	}
	// A completed cooldown opens a fresh admission window.
	if a.count == 0 || a.blocked != nil || !now.Before(a.start.Add(a.limit.Window)) {
		a.start, a.count = now, 0
	}
	a.count++
	var blocked *time.Time
	if a.count >= a.limit.Attempts {
		deadline := maxTime(a.start, now).Add(a.limit.Cooldown)
		blocked = &deadline
	}
	_, err := tx.Exec(ctx, `
INSERT INTO pudelkowo.access_attempts (purpose, dimension, key_digest, window_started_at, attempt_count, blocked_until)
VALUES ($1, $2, $3, $4, $5, $6)
ON CONFLICT (purpose, dimension, key_digest) DO UPDATE SET
    window_started_at = EXCLUDED.window_started_at, attempt_count = EXCLUDED.attempt_count,
    blocked_until = EXCLUDED.blocked_until`, a.purpose, a.dimension, a.key, a.start, a.count, blocked)
	return err
}

func maxTime(a, b time.Time) time.Time {
	if a.After(b) {
		return a
	}
	return b
}
