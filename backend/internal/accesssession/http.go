package accesssession

import (
	"context"
	jsonv2 "encoding/json/v2"
	"errors"
	"io"
	"mime"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/labstack/echo/v5"

	api "github.com/zocimek/pudelkowo/backend/internal/individualaccess/generated"
)

const (
	cookieName     = "__Host-session"
	maxRequestBody = 16 << 10

	sessionExpiresHeader = "Session-Expires-At"
)

type response struct {
	status int
	code   api.ProblemCode
	body   any
	cookie *http.Cookie
	retry  time.Duration
	// deadline, when set, is advertised in Session-Expires-At.
	deadline *time.Time
}

var (
	badRequest      = response{status: http.StatusBadRequest, code: "invalid_request"}
	tooLarge        = response{status: http.StatusRequestEntityTooLarge, code: "invalid_request"}
	unauthenticated = response{status: http.StatusUnauthorized, code: "session_required"}
	badCredentials  = response{status: http.StatusUnauthorized, code: "invalid_credentials"}
	badProof        = response{status: http.StatusForbidden, code: "proof_required"}
	badCSRF         = response{status: http.StatusForbidden, code: "csrf_rejected"}
	conflict        = response{status: http.StatusConflict, code: "context_changed"}
	unavailable     = response{status: http.StatusServiceUnavailable, code: "unavailable"}
	completed       = response{status: http.StatusNoContent}
)

// PrivateResponses wraps the generated access routes, including failures before
// the generated wrapper calls a Handler method.
func PrivateResponses(next echo.HandlerFunc) echo.HandlerFunc {
	return func(c *echo.Context) error {
		noStore(c)
		if err := next(c); err != nil {
			var status echo.HTTPStatusCoder
			if errors.As(err, &status) && status.StatusCode() == http.StatusBadRequest {
				return badRequest.send(c)
			}
			return unavailable.send(c)
		}
		return nil
	}
}

func noStore(c *echo.Context) {
	c.Response().Header().Set("Cache-Control", "private, no-store")
}

func (r response) send(c *echo.Context) error {
	noStore(c)
	if r.cookie != nil {
		c.SetCookie(r.cookie)
	}
	if r.deadline != nil {
		// Floor to the second so the advertised deadline is never later than the real one.
		c.Response().Header().Set(sessionExpiresHeader, r.deadline.UTC().Truncate(time.Second).Format(time.RFC3339))
	}
	if r.retry > 0 {
		seconds := (r.retry + time.Second - 1) / time.Second
		c.Response().Header().Set("Retry-After", strconv.FormatInt(int64(seconds), 10))
	}
	if r.code != "" {
		c.Response().Header().Set("Content-Type", "application/problem+json")
		return c.JSON(r.status, api.Problem{Code: r.code})
	}
	if r.body == nil {
		return c.NoContent(r.status)
	}
	return c.JSON(r.status, r.body)
}

func (h *Handler) transact(c *echo.Context, operation func(context.Context, pgx.Tx) (response, error)) error {
	ctx, cancel := context.WithTimeout(c.Request().Context(), 5*time.Second)
	defer cancel()
	var result response
	err := pgx.BeginTxFunc(ctx, h.db, pgx.TxOptions{IsoLevel: pgx.ReadCommitted}, func(tx pgx.Tx) error {
		var err error
		result, err = operation(ctx, tx)
		return err
	})
	if err != nil {
		return unavailable.send(c)
	}
	return result.send(c)
}

func (h *Handler) sameOrigin(r *http.Request) bool {
	origins := r.Header.Values("Origin")
	return len(origins) == 1 && origins[0] == h.config.Origin
}

func readBody(c *echo.Context, dst any) response {
	r := c.Request()
	if r.ContentLength > maxRequestBody {
		return tooLarge
	}
	data, err := io.ReadAll(http.MaxBytesReader(c.Response(), r.Body, maxRequestBody))
	var limit *http.MaxBytesError
	if errors.As(err, &limit) {
		return tooLarge
	}
	if err != nil {
		return badRequest
	}
	if dst == nil {
		if len(data) != 0 {
			return badRequest
		}
		return response{}
	}
	mediaType, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if err != nil || mediaType != "application/json" {
		return badRequest
	}
	if jsonv2.Unmarshal(data, dst, jsonv2.RejectUnknownMembers(true)) != nil {
		return badRequest
	}
	return response{}
}

type requestBool bool

func (b *requestBool) UnmarshalJSON(data []byte) error {
	switch string(data) {
	case "true":
		*b = true
	case "false":
		*b = false
	default:
		return errors.New("expected a JSON boolean")
	}
	return nil
}

type loginPayload struct {
	Email                  string      `json:"email"`
	Password               string      `json:"password"`
	TrustDevice            requestBool `json:"trustDevice"`
	RequestManagementProof requestBool `json:"requestManagementProof"`
}

var syntheticAddress = regexp.MustCompile(`^[a-zA-Z0-9_+-]+(?:\.[a-zA-Z0-9_+-]+)*@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[tT][eE][sS][tT]$`)

func normalizeEmail(raw string) (string, bool) {
	address := strings.Trim(raw, " ")
	if len(address) > 254 || strings.IndexByte(address, '@') > 64 || !syntheticAddress.MatchString(address) {
		return "", false
	}
	return strings.ToLower(address), true
}

func validPassword(password string) bool {
	return len(password) > 0 && len(password) <= 1024 &&
		utf8.ValidString(password) && utf8.RuneCountInString(password) <= 256
}

func interactive(r *http.Request) (bool, bool) {
	values := r.Header.Values("Learner-Activity")
	if len(values) == 0 {
		return false, true
	}
	active := len(values) == 1 && values[0] == "interactive"
	return active, active
}

func requestCookie(r *http.Request) string {
	cookies := r.CookiesNamed(cookieName)
	if len(cookies) == 1 && validSecret(cookies[0].Value) {
		return cookies[0].Value
	}
	return ""
}

func (h *Handler) LoginIndividual(c *echo.Context, params api.LoginIndividualParams) error {
	return h.loginRequest(c, string(params.XAccessRequest), false)
}

func (h *Handler) loginRequest(c *echo.Context, accessRequest string, familyAware bool) error {
	r := c.Request()
	if !h.sameOrigin(r) || accessRequest != "same-origin" {
		return badCSRF.send(c)
	}
	var input loginPayload
	if familyAware {
		// The shared sign-in accepts credentials and trust opt-in only.
		var body struct {
			Email       string      `json:"email"`
			Password    string      `json:"password"`
			TrustDevice requestBool `json:"trustDevice"`
		}
		if rejected := readBody(c, &body); rejected.status != 0 {
			return rejected.send(c)
		}
		input = loginPayload{Email: body.Email, Password: body.Password, TrustDevice: body.TrustDevice}
	} else if rejected := readBody(c, &input); rejected.status != 0 {
		return rejected.send(c)
	}
	if !validPassword(input.Password) {
		return badRequest.send(c)
	}
	email, ok := h.config.NormalizeEmail(input.Email)
	input.Email = email
	ip := h.config.ClientIP(r)
	if !ok || !ip.IsValid() {
		return badRequest.send(c)
	}
	return h.transact(c, func(ctx context.Context, tx pgx.Tx) (response, error) {
		return h.login(ctx, tx, input, ip.Unmap().WithZone("").String(), requestCookie(r), familyAware)
	})
}

func (h *Handler) DiscoverOwnSession(c *echo.Context) error {
	cookie := requestCookie(c.Request())
	if cookie == "" {
		return unauthenticated.send(c)
	}
	return h.transact(c, func(ctx context.Context, tx pgx.Tx) (response, error) {
		s, err := loadSession(ctx, tx, cookie)
		if err != nil {
			return response{}, err
		}
		if !h.live(s, h.now()) {
			return unauthenticated, nil
		}
		deadline := h.deadline(s)
		return response{status: http.StatusOK, body: s.privateContext(cookie), deadline: &deadline}, nil
	})
}

type expectedContext struct {
	instance api.Identifier
	version  api.ContextVersion
	csrf     string
}

func (h *Handler) SignalOwnActivity(c *echo.Context, params api.SignalOwnActivityParams) error {
	if !h.sameOrigin(c.Request()) {
		return badCSRF.send(c)
	}
	if rejected := readBody(c, nil); rejected.status != 0 {
		return rejected.send(c)
	}
	if rejected := validateVersion(params.XContextVersion); rejected.status != 0 {
		return rejected.send(c)
	}
	cookie := requestCookie(c.Request())
	if cookie == "" {
		return unauthenticated.send(c)
	}
	expected := expectedContext{params.XSessionInstance, params.XContextVersion, params.XCSRFToken}
	return h.transact(c, func(ctx context.Context, tx pgx.Tx) (response, error) {
		s, now, denied, err := h.authorizeLearner(ctx, tx, cookie, expected)
		if err != nil || denied.status != 0 {
			return denied, err
		}
		if s.lastSignal != nil && now.Before(s.lastSignal.Add(signalInterval)) {
			return completed, nil
		}
		return completed, advanceActivity(ctx, tx, s, now, true)
	})
}

func (h *Handler) LogoutOwnSession(c *echo.Context, params api.LogoutOwnSessionParams) error {
	r := c.Request()
	if !h.sameOrigin(r) || params.XAccessRequest != "same-origin" {
		return badCSRF.send(c)
	}
	if rejected := readBody(c, nil); rejected.status != 0 {
		return rejected.send(c)
	}
	cookie := requestCookie(r)
	if cookie == "" {
		return completed.send(c)
	}
	return h.transact(c, func(ctx context.Context, tx pgx.Tx) (response, error) {
		s, err := h.loadSharedSession(ctx, tx, cookie)
		if err != nil {
			return response{}, err
		}
		now := h.now()
		if s.id != uuid.Nil && s.id == params.XSessionInstance && s.revoked == nil {
			return completed, revokeCookie(ctx, tx, cookie, now)
		}
		if h.live(s, now) {
			return conflict, nil
		}
		return completed, nil
	})
}

func (h *Handler) ConfirmAccountSecurity(c *echo.Context, params api.ConfirmAccountSecurityParams) error {
	expected := expectedContext{params.XSessionInstance, params.XContextVersion, params.XCSRFToken}
	return h.manage(c, expected, false, "")
}

func (h *Handler) RevokeOtherSessions(c *echo.Context, params api.RevokeOtherSessionsParams) error {
	expected := expectedContext{params.XSessionInstance, params.XContextVersion, params.XCSRFToken}
	return h.manage(c, expected, true, params.XManagementProof)
}

func (h *Handler) manage(c *echo.Context, expected expectedContext, revoke bool, proof string) error {
	r := c.Request()
	if !h.sameOrigin(r) {
		return badCSRF.send(c)
	}
	active, valid := interactive(r)
	var input api.CurrentPassword
	if rejected := readBody(c, &input); rejected.status != 0 {
		return rejected.send(c)
	}
	if rejected := validateVersion(expected.version); rejected.status != 0 {
		return rejected.send(c)
	}
	if !valid || !validPassword(input.CurrentPassword) {
		return badRequest.send(c)
	}
	cookie := requestCookie(r)
	if cookie == "" {
		return unauthenticated.send(c)
	}
	return h.transact(c, func(ctx context.Context, tx pgx.Tx) (response, error) {
		return h.authorizeManagement(ctx, tx, cookie, expected, input.CurrentPassword, active, revoke, proof)
	})
}

// WithLearner runs a learner-scoped operation under the same authorization and
// locks as activity. The callback must constrain its records to both IDs.
func (h *Handler) WithLearner(c *echo.Context, instance uuid.UUID, version, csrf string, active bool, use func(context.Context, pgx.Tx, uuid.UUID, uuid.UUID) (any, error)) error {
	r := c.Request()
	if (r.Method != http.MethodGet || len(r.Header.Values("Origin")) != 0) && !h.sameOrigin(r) {
		return badCSRF.send(c)
	}
	if denied := validateFamilyVersion(version); denied.status != 0 {
		return denied.send(c)
	}
	cookie := requestCookie(r)
	if cookie == "" {
		return unauthenticated.send(c)
	}
	return h.transact(c, func(ctx context.Context, tx pgx.Tx) (response, error) {
		s, now, denied, err := h.authorizeLearner(ctx, tx, cookie, expectedContext{instance, version, csrf})
		if err != nil || denied.status != 0 {
			return denied, err
		}
		data, err := use(ctx, tx, s.account, s.profile)
		if err != nil {
			return response{}, err
		}
		if active {
			if err := advanceActivity(ctx, tx, s, now, false); err != nil {
				return response{}, err
			}
		}
		if data == nil {
			return completed, nil
		}
		return response{status: http.StatusOK, body: data}, nil
	})
}

func (h *Handler) authorizeLearner(ctx context.Context, tx pgx.Tx, cookie string, expected expectedContext) (session, time.Time, response, error) {
	s, err := h.loadSharedSession(ctx, tx, cookie)
	if err != nil {
		return session{}, time.Time{}, response{}, err
	}
	now := h.now()
	if denied := h.authorize(s, now, cookie, expected); denied.status != 0 {
		return session{}, now, denied, nil
	}
	if s.profile == uuid.Nil {
		return session{}, now, unauthenticated, nil
	}
	return s, now, response{}, nil
}
