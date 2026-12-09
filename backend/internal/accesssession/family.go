package accesssession

import (
	"context"
	"crypto/subtle"
	"errors"
	"math"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/labstack/echo/v5"

	family "github.com/zocimek/pudelkowo/backend/internal/familyaccess/generated"
)

var (
	enrollmentClosed    = response{status: http.StatusNotFound, code: "enrollment_closed"}
	profileDenied       = response{status: http.StatusForbidden, code: "profile_denied"}
	idempotencyConflict = response{status: http.StatusConflict, code: "idempotency_conflict"}
)

const pickerScope = string(family.ProfilePicker)

func (h *Handler) SignInAccount(c *echo.Context, params family.SignInAccountParams) error {
	if !h.config.SyntheticFamilies {
		return enrollmentClosed.send(c)
	}
	return h.loginRequest(c, string(params.XAccessRequest), true)
}

func (h *Handler) DiscoverFamilySession(c *echo.Context) error {
	return h.familySession(c, nil, nil, func(_ context.Context, _ pgx.Tx, s session, cookie string, _ time.Time, _ bool) (response, error) {
		// Like individual discovery, advertise the effective deadline so the shell
		// can conceal a family view without waiting for another request.
		deadline := h.deadline(s)
		return response{status: http.StatusOK, body: s.familyContext(cookie), deadline: &deadline}, nil
	})
}

func (h *Handler) ConfirmFamilyPicker(c *echo.Context, params family.ConfirmFamilyPickerParams) error {
	var body family.CurrentPassword
	if rejected := readBody(c, &body); rejected.status != 0 {
		return rejected.send(c)
	}
	if !validPassword(body.CurrentPassword) {
		return badRequest.send(c)
	}
	expected := expectedContext{params.XSessionInstance, params.XContextVersion, params.XCSRFToken}
	return h.familySession(c, &expected, nil, func(ctx context.Context, tx pgx.Tx, s session, cookie string, _ time.Time, active bool) (response, error) {
		if s.profile != uuid.Nil && s.version == math.MaxInt64 {
			return conflict, nil
		}
		now, denied, err := h.confirmPassword(ctx, tx, s, body.CurrentPassword, false, "")
		if err != nil || denied.status != 0 {
			return denied, err
		}
		s, proof, err := replaceFamilyProof(ctx, tx, s, pickerScope, now, active)
		deadline := h.deadline(s)
		return response{
			status: http.StatusOK, body: s.pickerAccess(cookie, proof.Proof, proof.ExpiresAt), deadline: &deadline,
		}, err
	})
}

func (h *Handler) ListFamilyProfiles(c *echo.Context, params family.ListFamilyProfilesParams) error {
	if rejected := readBody(c, nil); rejected.status != 0 {
		return rejected.send(c)
	}
	expected := expectedContext{instance: params.XSessionInstance, version: params.XContextVersion}
	return h.familySession(c, &expected, &params.XManagementProof, func(ctx context.Context, tx pgx.Tx, s session, _ string, now time.Time, active bool) (response, error) {
		rows, err := tx.Query(ctx, `
SELECT id, alias FROM pudelkowo.profiles WHERE account_id = $1 AND account_kind = 'family' ORDER BY convert_to(alias, 'UTF8'), id`, s.account)
		if err != nil {
			return response{}, err
		}
		profiles := make([]family.AliasProfile, 0)
		var profile family.AliasProfile
		_, err = pgx.ForEachRow(rows, []any{&profile.ProfileId, &profile.Alias}, func() error {
			profiles = append(profiles, profile)
			return nil
		})
		if err != nil {
			return response{}, err
		}
		if active {
			if err := advanceActivity(ctx, tx, s, now, false); err != nil {
				return response{}, err
			}
		}
		return response{status: http.StatusOK, body: family.ProfileList{Profiles: profiles}}, nil
	})
}

func (h *Handler) CreateFamilyProfile(c *echo.Context, params family.CreateFamilyProfileParams) error {
	var body family.CreateProfileRequest
	if rejected := readBody(c, &body); rejected.status != 0 {
		return rejected.send(c)
	}
	alias, valid := canonicalAlias(body.Alias)
	if !valid {
		return badRequest.send(c)
	}
	expected := expectedContext{params.XSessionInstance, params.XContextVersion, params.XCSRFToken}
	return h.familySession(c, &expected, &params.XManagementProof, func(ctx context.Context, tx pgx.Tx, s session, _ string, now time.Time, active bool) (response, error) {
		key := params.IdempotencyKey
		var profile family.AliasProfile
		err := tx.QueryRow(ctx, `
INSERT INTO pudelkowo.profiles (id, account_id, account_kind, alias, creation_key)
VALUES (gen_random_uuid(), $1, 'family', $2, $3)
ON CONFLICT (account_id, creation_key) DO NOTHING RETURNING id, alias`, s.account, alias, key).Scan(&profile.ProfileId, &profile.Alias)
		if errors.Is(err, pgx.ErrNoRows) {
			err = tx.QueryRow(ctx, `
SELECT id, alias FROM pudelkowo.profiles WHERE account_id = $1 AND creation_key = $2`, s.account, key).Scan(&profile.ProfileId, &profile.Alias)
			if err != nil {
				return response{}, err
			}
			if alias != profile.Alias {
				return idempotencyConflict, nil
			}
		} else {
			if err != nil {
				return response{}, err
			}
			if active {
				if err := advanceActivity(ctx, tx, s, now, false); err != nil {
					return response{}, err
				}
			}
		}
		return response{status: http.StatusOK, body: profile}, nil
	})
}

func (h *Handler) SelectFamilyProfile(c *echo.Context, params family.SelectFamilyProfileParams) error {
	var body struct {
		ProfileId *uuid.UUID `json:"profileId"`
	}
	if rejected := readBody(c, &body); rejected.status != 0 {
		return rejected.send(c)
	}
	if body.ProfileId == nil {
		return badRequest.send(c)
	}
	expected := expectedContext{params.XSessionInstance, params.XContextVersion, params.XCSRFToken}
	return h.familySession(c, &expected, &params.XManagementProof, func(ctx context.Context, tx pgx.Tx, s session, cookie string, now time.Time, active bool) (response, error) {
		if s.version == math.MaxInt64 {
			return conflict, nil
		}
		err := tx.QueryRow(ctx, `
SELECT alias FROM pudelkowo.profiles WHERE account_id = $1 AND account_kind = 'family' AND id = $2`,
			s.account, *body.ProfileId).Scan(&s.alias)
		if errors.Is(err, pgx.ErrNoRows) {
			return profileDenied, nil
		}
		if err != nil {
			return response{}, err
		}
		s.profile = *body.ProfileId
		s.version++
		_, err = tx.Exec(ctx, `
UPDATE pudelkowo.sessions SET profile_id = $2, context_version = $3,
       management_proof_digest = NULL, management_scope = NULL,
       management_context_version = NULL, management_expires_at = NULL,
       last_activity_at = CASE WHEN $4 THEN GREATEST(last_activity_at, $5) ELSE last_activity_at END
WHERE id = $1`, s.id, s.profile, s.version, active, now)
		deadline := h.deadline(touched(s, active, now))
		return response{status: http.StatusOK, body: s.familyContext(cookie), deadline: &deadline}, err
	})
}

type familyOperation func(context.Context, pgx.Tx, session, string, time.Time, bool) (response, error)

func (h *Handler) familySession(c *echo.Context, expected *expectedContext, pickerProof *string, operation familyOperation) error {
	if !h.config.SyntheticFamilies {
		return enrollmentClosed.send(c)
	}
	r := c.Request()
	cookie := requestCookie(r)
	if cookie == "" {
		return unauthenticated.send(c)
	}
	var active bool
	if expected != nil {
		var valid bool
		active, valid = interactive(r)
		if !valid {
			return badRequest.send(c)
		}
		if denied := validateFamilyVersion(expected.version); denied.status == http.StatusBadRequest {
			return denied.send(c)
		}
	}
	return h.transact(c, func(ctx context.Context, tx pgx.Tx) (response, error) {
		s, err := h.loadFamilySession(ctx, tx, cookie)
		if err != nil {
			return response{}, err
		}
		now := h.now()
		if !h.live(s, now) {
			return unauthenticated, nil
		}
		if expected != nil && (s.id != expected.instance || strconv.FormatInt(s.version, 10) != expected.version) {
			return conflict, nil
		}
		if (r.Method != http.MethodGet || len(r.Header.Values("Origin")) != 0) && !h.sameOrigin(r) {
			return badCSRF, nil
		}
		if expected != nil && r.Method != http.MethodGet && subtle.ConstantTimeCompare([]byte(s.csrf(cookie)), []byte(expected.csrf)) != 1 {
			return badCSRF, nil
		}
		if pickerProof != nil && (s.profile != uuid.Nil || !s.allowsProof(*pickerProof, pickerScope, now)) {
			return badProof, nil
		}
		return operation(ctx, tx, s, cookie, now, active)
	})
}

func validateFamilyVersion(version string) response {
	if len(version) > 19 {
		for i := 19; i < len(version); i++ {
			if version[i] < '0' || version[i] > '9' {
				return badRequest
			}
		}
		if validateVersion(version[:19]).status == http.StatusBadRequest {
			return badRequest
		}
		return conflict
	}
	return validateVersion(version)
}

func canonicalAlias(raw string) (string, bool) {
	if !utf8.ValidString(raw) || utf8.RuneCountInString(raw) > 40 {
		return "", false
	}
	alias := strings.Trim(raw, " ")
	printable := false
	for _, r := range alias {
		if unicode.IsControl(r) || unicode.Is(unicode.Cf, r) || (r != ' ' && unicode.IsSpace(r)) {
			return "", false
		}
		printable = printable || unicode.IsLetter(r) || unicode.IsNumber(r) || unicode.IsPunct(r) || unicode.IsSymbol(r)
	}
	return alias, printable
}

func (s session) familyContext(cookie string) family.FamilySession {
	current := family.FamilySession{
		SessionInstanceId: s.id, AccountId: s.account, ContextVersion: strconv.FormatInt(s.version, 10),
		TrustedDevice: s.trusted, CsrfToken: s.csrf(cookie),
	}
	if s.alias != nil {
		current.ActiveProfile = &family.AliasProfile{ProfileId: s.profile, Alias: *s.alias}
	}
	return current
}

func (s session) pickerAccess(cookie, proof string, expires time.Time) family.PickerAccess {
	return family.PickerAccess{
		Session: family.UnselectedSession{
			SessionInstanceId: s.id, AccountId: s.account, ContextVersion: strconv.FormatInt(s.version, 10),
			TrustedDevice: s.trusted, CsrfToken: s.csrf(cookie),
		},
		ManagementProof: family.PickerProof{Proof: proof, Scope: family.ProfilePicker, ExpiresAt: expires},
	}
}
