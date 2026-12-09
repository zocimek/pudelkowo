package accesssession

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"errors"
	"net/http"
	"strconv"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	api "github.com/zocimek/pudelkowo/backend/internal/individualaccess/generated"
)

type session struct {
	id, account, profile api.Identifier
	version              int64
	alias                *string
	trusted              bool
	issued, expires      time.Time
	lastActivity         time.Time
	lastSignal, revoked  *time.Time
	proofDigest          []byte
	proofScope           *string
	proofVersion         *int64
	proofExpires         *time.Time
}

func newSecret() string {
	var bytes [32]byte
	rand.Read(bytes[:])
	return base64.RawURLEncoding.EncodeToString(bytes[:])
}

func digest(value string) []byte {
	sum := sha256.Sum256([]byte(value))
	return sum[:]
}

func validSecret(value string) bool {
	if len(value) != base64.RawURLEncoding.EncodedLen(32) {
		return false
	}
	_, err := base64.RawURLEncoding.Strict().DecodeString(value)
	return err == nil
}

func validateVersion(version string) response {
	if len(version) == 0 || len(version) > 19 || version[0] < '1' || version[0] > '9' {
		return badRequest
	}
	for i := 1; i < len(version); i++ {
		if version[i] < '0' || version[i] > '9' {
			return badRequest
		}
	}
	if _, err := strconv.ParseInt(version, 10, 64); err != nil {
		return conflict
	}
	return response{}
}

func (s session) csrf(cookie string) string {
	mac := hmac.New(sha256.New, []byte(cookie))
	mac.Write([]byte("csrf:" + s.id.String() + ":" + strconv.FormatInt(s.version, 10)))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

func (s session) privateContext(cookie string) api.OwnSession {
	return api.OwnSession{
		SessionInstanceId: s.id, AccountId: s.account, ProfileId: &s.profile,
		ContextVersion: strconv.FormatInt(s.version, 10), TrustedDevice: s.trusted, CsrfToken: s.csrf(cookie),
	}
}

func (h *Handler) idle(s session) time.Duration {
	if s.trusted {
		return h.config.TrustedIdle
	}
	if h.config.QAUntrustedIdle > 0 {
		return h.config.QAUntrustedIdle
	}
	return untrustedIdle
}

// deadline is the earlier of the idle and absolute deadlines that live enforces.
func (h *Handler) deadline(s session) time.Time {
	return earlier(s.lastActivity.Add(h.idle(s)), s.expires)
}

func earlier(a, b time.Time) time.Time {
	if b.Before(a) {
		return b
	}
	return a
}

func (h *Handler) live(s session, now time.Time) bool {
	idle := h.idle(s)
	return s.id != uuid.Nil && s.revoked == nil && idle > 0 &&
		!now.Before(s.issued) && now.Before(s.expires) &&
		now.Before(s.lastActivity.Add(idle))
}

func (h *Handler) authorize(s session, now time.Time, cookie string, want expectedContext) response {
	if !h.live(s, now) {
		return unauthenticated
	}
	if s.id != want.instance || strconv.FormatInt(s.version, 10) != want.version {
		return conflict
	}
	if subtle.ConstantTimeCompare([]byte(s.csrf(cookie)), []byte(want.csrf)) != 1 {
		return badCSRF
	}
	return response{}
}

func (s session) allowsProof(proof, scope string, now time.Time) bool {
	return validSecret(proof) && s.proofScope != nil && *s.proofScope == scope &&
		s.proofVersion != nil && *s.proofVersion == s.version &&
		s.proofExpires != nil && !now.Before(s.proofExpires.Add(-proofLifetime)) &&
		now.Before(*s.proofExpires) && subtle.ConstantTimeCompare(s.proofDigest, digest(proof)) == 1
}

func newProof(now time.Time) *api.ManagementProof {
	return &api.ManagementProof{Proof: newSecret(), Scope: api.AccountSecurity, ExpiresAt: now.Add(proofLifetime)}
}

func loadSession(ctx context.Context, tx pgx.Tx, cookie string) (session, error) {
	var s session
	err := tx.QueryRow(ctx, `
SELECT s.id, s.account_id, s.profile_id, s.context_version, s.trusted_device,
       s.issued_at, s.expires_at, s.last_activity_at, s.last_signal_at, s.revoked_at,
       s.management_proof_digest, s.management_scope, s.management_context_version, s.management_expires_at
FROM pudelkowo.sessions s
JOIN pudelkowo.accounts a ON a.id = s.account_id AND a.kind = 'individual' AND a.verified_at IS NOT NULL
JOIN pudelkowo.profiles p ON p.account_id = s.account_id AND p.id = s.profile_id
WHERE s.cookie_digest = $1 FOR UPDATE OF s`, digest(cookie)).Scan(
		&s.id, &s.account, &s.profile, &s.version, &s.trusted, &s.issued, &s.expires,
		&s.lastActivity, &s.lastSignal, &s.revoked, &s.proofDigest, &s.proofScope, &s.proofVersion, &s.proofExpires)
	if errors.Is(err, pgx.ErrNoRows) {
		err = nil
	}
	return s, err
}

func advanceActivity(ctx context.Context, tx pgx.Tx, s session, now time.Time, signal bool) error {
	_, err := tx.Exec(ctx, `
UPDATE pudelkowo.sessions SET last_activity_at = GREATEST(last_activity_at, $2),
       last_signal_at = CASE WHEN $3 THEN $2 ELSE last_signal_at END
WHERE id = $1`, s.id, now, signal)
	return err
}

const revokeSessions = `
UPDATE pudelkowo.sessions SET revoked_at = GREATEST(last_activity_at, $1),
       management_proof_digest = NULL, management_scope = NULL,
       management_context_version = NULL, management_expires_at = NULL
WHERE revoked_at IS NULL AND `

func revokeCookie(ctx context.Context, tx pgx.Tx, cookie string, now time.Time) error {
	_, err := tx.Exec(ctx, revokeSessions+`cookie_digest = $2`, now, digest(cookie))
	return err
}

func issueSession(ctx context.Context, tx pgx.Tx, s session, cookie string, proof *api.ManagementProof, familyAccount bool) error {
	var proofDigest []byte
	var scope, proofVersion, proofExpiry any
	if proof != nil {
		proofDigest = digest(proof.Proof)
		scope, proofVersion, proofExpiry = string(proof.Scope), s.version, proof.ExpiresAt
	}
	const columns = `
INSERT INTO pudelkowo.sessions
    (id, account_id, profile_id, cookie_digest, context_version, trusted_device, issued_at, expires_at, last_activity_at,
     management_proof_digest, management_scope, management_context_version, management_expires_at`
	const values = `VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $7, $9, $10, $11, $12`
	query := columns + ") " + values + ")"
	var profile any = s.profile
	if familyAccount {
		query = columns + ", account_kind) " + values + ", 'family')"
		profile = nil
	}
	_, err := tx.Exec(ctx, query,
		s.id, s.account, profile, digest(cookie), s.version, s.trusted, s.issued, s.expires,
		proofDigest, scope, proofVersion, proofExpiry)
	return err
}

func sessionCookie(s session, cookie string, lifetime time.Duration) *http.Cookie {
	result := &http.Cookie{
		Name: cookieName, Value: cookie, Path: "/", Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode,
	}
	if s.trusted {
		result.MaxAge = int(lifetime / time.Second)
		result.Expires = s.expires
	}
	return result
}
