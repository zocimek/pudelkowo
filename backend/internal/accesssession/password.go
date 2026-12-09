package accesssession

import (
	"context"
	"errors"
	"net/http"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	api "github.com/zocimek/pudelkowo/backend/internal/individualaccess/generated"
)

func (h *Handler) login(ctx context.Context, tx pgx.Tx, input loginPayload, ip, previousCookie string) (response, error) {
	const purpose = "login"
	client, err := lockAttempt(ctx, tx, purpose, "client", ip, h.config.LoginClientBackoff)
	if err != nil {
		return response{}, err
	}
	if wait := client.wait(h.now()); wait > 0 {
		return throttled(wait), nil
	}
	accountAttempt, err := lockAttempt(ctx, tx, purpose, "account", input.Email, h.config.LoginAccountBackoff)
	if err != nil {
		return response{}, err
	}
	if wait := accountAttempt.wait(h.now()); wait > 0 {
		return throttled(wait), nil
	}

	var account, profile api.Identifier
	err = tx.QueryRow(ctx, `
SELECT id FROM pudelkowo.accounts
WHERE normalized_email = $1 AND kind = 'individual' AND verified_at IS NOT NULL FOR UPDATE`, input.Email).Scan(&account)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return response{}, err
	}
	passwordDigest := h.config.DummyPasswordDigest
	found := false
	if account != uuid.Nil {
		// Read in a fresh statement after acquiring the lock shared with reset.
		err = tx.QueryRow(ctx, `
SELECT c.password_digest, p.id
FROM pudelkowo.password_credentials c JOIN pudelkowo.profiles p ON p.account_id = c.account_id
WHERE c.account_id = $1`, account).Scan(&passwordDigest, &profile)
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return response{}, err
		}
		found = err == nil
	}
	matched := h.matches(passwordDigest, input.Password) && found
	now := h.now()
	if err := client.record(ctx, tx, now, false); err != nil {
		return response{}, err
	}
	if err := accountAttempt.record(ctx, tx, now, matched); err != nil {
		return response{}, err
	}
	if !matched {
		return badCredentials, nil
	}
	trusted := bool(input.TrustDevice) && h.config.TrustedLifetime > 0
	lifetime := untrustedLifetime
	if trusted {
		lifetime = h.config.TrustedLifetime
	}
	if previousCookie != "" {
		if err := revokeCookie(ctx, tx, previousCookie, now); err != nil {
			return response{}, err
		}
	}
	now = h.now()
	s := session{
		id: uuid.New(), account: account, profile: profile, version: 1,
		trusted: trusted, issued: now, expires: now.Add(lifetime), lastActivity: now,
	}
	cookie := newSecret()
	var proof *api.ManagementProof
	if input.RequestManagementProof {
		proof = newProof(now)
	}
	if err := issueSession(ctx, tx, s, cookie, proof); err != nil {
		return response{}, err
	}
	deadline := h.deadline(s)
	return response{
		status: http.StatusOK, cookie: sessionCookie(s, cookie, lifetime), deadline: &deadline,
		body: api.LoginResult{Session: s.privateContext(cookie), ManagementProof: proof},
	}, nil
}

func (h *Handler) authorizeManagement(ctx context.Context, tx pgx.Tx, cookie string, expected expectedContext, password string, active, revoke bool, proof string) (response, error) {
	var account api.Identifier
	err := tx.QueryRow(ctx, `
SELECT a.id FROM pudelkowo.accounts a JOIN pudelkowo.sessions s ON s.account_id = a.id
WHERE s.cookie_digest = $1 AND s.revoked_at IS NULL AND a.kind = 'individual' AND a.verified_at IS NOT NULL
FOR UPDATE OF a`, digest(cookie)).Scan(&account)
	if errors.Is(err, pgx.ErrNoRows) {
		return unauthenticated, nil
	}
	if err != nil {
		return response{}, err
	}
	s, err := loadSession(ctx, tx, cookie)
	if err != nil {
		return response{}, err
	}
	now := h.now()
	if denied := h.authorize(s, now, cookie, expected); denied.status != 0 {
		return denied, nil
	}
	if revoke && !s.allowsProof(proof, now) {
		return badProof, nil
	}

	const purpose = "password_confirmation"
	sessionAttempt, err := lockAttempt(ctx, tx, purpose, "session", s.id.String(), h.config.ConfirmationSessionBackoff)
	if err != nil {
		return response{}, err
	}
	accountAttempt, err := lockAttempt(ctx, tx, purpose, "account", account.String(), h.config.ConfirmationAccountBackoff)
	if err != nil {
		return response{}, err
	}
	if wait := max(sessionAttempt.wait(h.now()), accountAttempt.wait(h.now())); wait > 0 {
		return throttled(wait), nil
	}

	var passwordDigest string
	err = tx.QueryRow(ctx, `SELECT password_digest FROM pudelkowo.password_credentials WHERE account_id = $1`, account).Scan(&passwordDigest)
	if errors.Is(err, pgx.ErrNoRows) {
		return unauthenticated, nil
	}
	if err != nil {
		return response{}, err
	}
	matched := h.matches(passwordDigest, password)
	now = h.now()
	if !h.live(s, now) {
		return unauthenticated, nil
	}
	if revoke && !s.allowsProof(proof, now) {
		return badProof, nil
	}
	if err := sessionAttempt.record(ctx, tx, now, matched); err != nil {
		return response{}, err
	}
	if err := accountAttempt.record(ctx, tx, now, matched); err != nil {
		return response{}, err
	}
	if !matched {
		return badCredentials, nil
	}
	if active {
		if err := advanceActivity(ctx, tx, s, now, false); err != nil {
			return response{}, err
		}
	}
	if revoke {
		_, err := tx.Exec(ctx, revokeSessions+`account_id = $2 AND id <> $3`, now, account, s.id)
		return completed, err
	}
	replacement := newProof(now)
	_, err = tx.Exec(ctx, `
UPDATE pudelkowo.sessions SET management_proof_digest = $2, management_scope = $3,
       management_context_version = context_version, management_expires_at = $4
WHERE id = $1`, s.id, digest(replacement.Proof), string(replacement.Scope), replacement.ExpiresAt)
	return response{status: http.StatusOK, body: replacement}, err
}
