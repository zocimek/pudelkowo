package accesssession

import (
	"context"
	"errors"
	"math"
	"net/http"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	family "github.com/zocimek/pudelkowo/backend/internal/familyaccess/generated"
	api "github.com/zocimek/pudelkowo/backend/internal/individualaccess/generated"
)

func (h *Handler) login(ctx context.Context, tx pgx.Tx, input loginPayload, ip, previousCookie string, familyAware bool) (response, error) {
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
	var kind string
	// A successful login may replace another account's cookie. Lock both
	// accounts in ID order before touching either session to avoid a cycle.
	err = tx.QueryRow(ctx, `
WITH locked AS MATERIALIZED (
 SELECT id, normalized_email, kind, verified_at FROM pudelkowo.accounts
 WHERE (normalized_email = $1 AND (kind = 'individual' OR ($2 AND kind = 'family')) AND verified_at IS NOT NULL)
    OR id = (SELECT account_id FROM pudelkowo.sessions WHERE cookie_digest = $3)
 ORDER BY id FOR UPDATE
)
SELECT id, kind FROM locked WHERE normalized_email = $1
 AND (kind = 'individual' OR ($2 AND kind = 'family')) AND verified_at IS NOT NULL`,
		input.Email, familyAware, digest(previousCookie)).Scan(&account, &kind)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return response{}, err
	}
	familyAccount := kind == "family"
	passwordDigest := h.config.DummyPasswordDigest
	found := false
	if account != uuid.Nil {
		// Read credentials and fixture authority in fresh statements after locking.
		if familyAccount {
			granted, err := liveFamilyGrant(ctx, tx, account)
			if err != nil {
				return response{}, err
			}
			if granted {
				err = tx.QueryRow(ctx, `SELECT password_digest FROM pudelkowo.password_credentials WHERE account_id = $1`, account).Scan(&passwordDigest)
				if err != nil && !errors.Is(err, pgx.ErrNoRows) {
					return response{}, err
				}
				found = err == nil
			}
		} else {
			err = tx.QueryRow(ctx, `
SELECT c.password_digest, p.id
FROM pudelkowo.password_credentials c JOIN pudelkowo.profiles p ON p.account_id = c.account_id
WHERE c.account_id = $1`, account).Scan(&passwordDigest, &profile)
			if err != nil && !errors.Is(err, pgx.ErrNoRows) {
				return response{}, err
			}
			found = err == nil
		}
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
	if familyAccount {
		proof = &api.ManagementProof{Proof: newSecret(), Scope: api.ProfilePicker, ExpiresAt: now.Add(proofLifetime)}
	} else if input.RequestManagementProof {
		proof = newProof(now)
	}
	if err := issueSession(ctx, tx, s, cookie, proof, familyAccount); err != nil {
		return response{}, err
	}
	deadline := h.deadline(s)
	result := response{status: http.StatusOK, cookie: sessionCookie(s, cookie, lifetime), deadline: &deadline}
	switch {
	case !familyAware:
		result.body = api.LoginResult{Session: s.privateContext(cookie), ManagementProof: proof}
	case familyAccount:
		picker := s.pickerAccess(cookie, proof.Proof, proof.ExpiresAt)
		result.body = family.FamilySignInResult{
			AccountKind: family.FamilySignInResultKind, Session: picker.Session, ManagementProof: picker.ManagementProof,
		}
	default:
		current := s.privateContext(cookie)
		result.body = family.IndividualSignInResult{
			AccountKind: family.IndividualSignInResultKind,
			Session: family.IndividualSignInSession{
				AccountId: current.AccountId, ProfileId: s.profile, SessionInstanceId: current.SessionInstanceId,
				ContextVersion: current.ContextVersion, CsrfToken: current.CsrfToken, TrustedDevice: current.TrustedDevice,
			},
		}
	}
	return result, nil
}

func (h *Handler) authorizeManagement(ctx context.Context, tx pgx.Tx, cookie string, expected expectedContext, password string, active, revoke bool, proof string) (response, error) {
	var account api.Identifier
	err := tx.QueryRow(ctx, `
SELECT a.id FROM pudelkowo.accounts a JOIN pudelkowo.sessions s ON s.account_id = a.id
WHERE s.cookie_digest = $1 AND s.revoked_at IS NULL AND a.kind = 'individual' AND a.verified_at IS NOT NULL
FOR UPDATE OF a`, digest(cookie)).Scan(&account)
	familyAccount := errors.Is(err, pgx.ErrNoRows) && h.config.SyntheticFamilies
	if err != nil && !familyAccount {
		if errors.Is(err, pgx.ErrNoRows) {
			return unauthenticated, nil
		}
		return response{}, err
	}
	var s session
	if familyAccount {
		s, err = h.loadFamilySession(ctx, tx, cookie)
	} else {
		s, err = loadSession(ctx, tx, cookie)
	}
	if err != nil {
		return response{}, err
	}
	now := h.now()
	if denied := h.authorize(s, now, cookie, expected); denied.status != 0 {
		return denied, nil
	}
	if revoke && !s.allowsProof(proof, string(api.AccountSecurity), now) {
		return badProof, nil
	}

	if familyAccount && s.profile != uuid.Nil && s.version == math.MaxInt64 {
		return conflict, nil
	}
	now, denied, err := h.confirmPassword(ctx, tx, s, password, revoke, proof)
	if err != nil || denied.status != 0 {
		return denied, err
	}
	if familyAccount && !revoke {
		_, replacement, err := replaceFamilyProof(ctx, tx, s, string(api.AccountSecurity), now, active)
		return response{status: http.StatusOK, body: replacement}, err
	}
	if active {
		if err := advanceActivity(ctx, tx, s, now, false); err != nil {
			return response{}, err
		}
	}
	if revoke {
		_, err := tx.Exec(ctx, revokeSessions+`account_id = $2 AND id <> $3`, now, s.account, s.id)
		return completed, err
	}
	replacement := newProof(now)
	_, err = tx.Exec(ctx, `
UPDATE pudelkowo.sessions SET management_proof_digest = $2, management_scope = $3,
       management_context_version = context_version, management_expires_at = $4
WHERE id = $1`, s.id, digest(replacement.Proof), string(replacement.Scope), replacement.ExpiresAt)
	return response{status: http.StatusOK, body: replacement}, err
}

func (h *Handler) confirmPassword(ctx context.Context, tx pgx.Tx, s session, password string, revoke bool, proof string) (time.Time, response, error) {
	const purpose = "password_confirmation"
	sessionAttempt, err := lockAttempt(ctx, tx, purpose, "session", s.id.String(), h.config.ConfirmationSessionBackoff)
	if err != nil {
		return time.Time{}, response{}, err
	}
	accountAttempt, err := lockAttempt(ctx, tx, purpose, "account", s.account.String(), h.config.ConfirmationAccountBackoff)
	if err != nil {
		return time.Time{}, response{}, err
	}
	if wait := max(sessionAttempt.wait(h.now()), accountAttempt.wait(h.now())); wait > 0 {
		return time.Time{}, throttled(wait), nil
	}

	var passwordDigest string
	err = tx.QueryRow(ctx, `SELECT password_digest FROM pudelkowo.password_credentials WHERE account_id = $1`, s.account).Scan(&passwordDigest)
	if errors.Is(err, pgx.ErrNoRows) {
		return time.Time{}, unauthenticated, nil
	}
	if err != nil {
		return time.Time{}, response{}, err
	}
	matched := h.matches(passwordDigest, password)
	now := h.now()
	if !h.live(s, now) {
		return time.Time{}, unauthenticated, nil
	}
	if revoke && !s.allowsProof(proof, string(api.AccountSecurity), now) {
		return time.Time{}, badProof, nil
	}
	if err := sessionAttempt.record(ctx, tx, now, matched); err != nil {
		return time.Time{}, response{}, err
	}
	if err := accountAttempt.record(ctx, tx, now, matched); err != nil {
		return time.Time{}, response{}, err
	}
	if !matched {
		return time.Time{}, badCredentials, nil
	}
	return now, response{}, nil
}
