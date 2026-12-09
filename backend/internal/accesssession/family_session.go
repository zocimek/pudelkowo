package accesssession

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	api "github.com/zocimek/pudelkowo/backend/internal/individualaccess/generated"
)

func liveFamilyGrant(ctx context.Context, tx pgx.Tx, account uuid.UUID) (bool, error) {
	var granted bool
	err := tx.QueryRow(ctx, `
SELECT EXISTS (
 SELECT FROM pudelkowo.synthetic_family_authorizations WHERE account_id = $1 AND revoked_at IS NULL
)`, account).Scan(&granted)
	return granted, err
}

func (h *Handler) loadFamilySession(ctx context.Context, tx pgx.Tx, cookie string) (session, error) {
	var account uuid.UUID
	var email string
	err := tx.QueryRow(ctx, `
SELECT a.id, a.normalized_email FROM pudelkowo.accounts a JOIN pudelkowo.sessions s ON s.account_id = a.id
WHERE s.cookie_digest = $1 AND a.kind = 'family' AND a.verified_at IS NOT NULL
FOR UPDATE OF a`, digest(cookie)).Scan(&account, &email)
	if errors.Is(err, pgx.ErrNoRows) {
		return session{}, nil
	}
	if err != nil {
		return session{}, err
	}
	if normalized, ok := normalizeEmail(email); !ok || normalized != email {
		return session{}, nil
	}
	granted, err := liveFamilyGrant(ctx, tx, account)
	if err != nil || !granted {
		return session{}, err
	}
	var s session
	var selected *uuid.UUID
	err = tx.QueryRow(ctx, `
SELECT s.id, s.account_id, s.profile_id, s.context_version, s.trusted_device,
       s.issued_at, s.expires_at, s.last_activity_at, s.last_signal_at, s.revoked_at,
       s.management_proof_digest, s.management_scope, s.management_context_version, s.management_expires_at, p.alias
FROM pudelkowo.sessions s
LEFT JOIN pudelkowo.profiles p ON p.account_id = s.account_id AND p.id = s.profile_id AND p.account_kind = 'family'
WHERE s.cookie_digest = $1 AND s.account_id = $2 AND s.account_kind = 'family'
FOR UPDATE OF s`, digest(cookie), account).Scan(
		&s.id, &s.account, &selected, &s.version, &s.trusted, &s.issued, &s.expires,
		&s.lastActivity, &s.lastSignal, &s.revoked, &s.proofDigest, &s.proofScope, &s.proofVersion, &s.proofExpires, &s.alias)
	if errors.Is(err, pgx.ErrNoRows) {
		return session{}, nil
	}
	if selected != nil {
		s.profile = *selected
	}
	return s, err
}

func (h *Handler) loadSharedSession(ctx context.Context, tx pgx.Tx, cookie string) (session, error) {
	s, err := loadSession(ctx, tx, cookie)
	if err == nil && s.id == uuid.Nil && h.config.SyntheticFamilies {
		return h.loadFamilySession(ctx, tx, cookie)
	}
	return s, err
}

// touched mirrors the SQL activity update GREATEST(last_activity_at, now) for
// interactive requests, so the advertised deadline matches the stored row.
func touched(s session, active bool, now time.Time) session {
	if active && now.After(s.lastActivity) {
		s.lastActivity = now
	}
	return s
}

// Called with the account and session locked, after checking context and password.
func replaceFamilyProof(ctx context.Context, tx pgx.Tx, s session, scope string, now time.Time, active bool) (session, api.ManagementProof, error) {
	proof := api.ManagementProof{Proof: newSecret(), Scope: api.ManagementProofScope(scope), ExpiresAt: now.Add(proofLifetime)}
	if s.profile != uuid.Nil {
		s.version++
		s.profile, s.alias = uuid.Nil, nil
	}
	s = touched(s, active, now)
	_, err := tx.Exec(ctx, `
UPDATE pudelkowo.sessions SET profile_id = NULL, context_version = $2,
       management_proof_digest = $3, management_scope = $4,
       management_context_version = $2, management_expires_at = $5,
       last_activity_at = CASE WHEN $6 THEN GREATEST(last_activity_at, $7) ELSE last_activity_at END
WHERE id = $1`, s.id, s.version, digest(proof.Proof), scope, proof.ExpiresAt, active, now)
	return s, proof, err
}
