package identity

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	json "encoding/json/v2"
	"errors"
	"mime"
	"net/http"
	"net/netip"
	"net/url"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/labstack/echo/v5"
	access "github.com/zocimek/pudelkowo/backend/internal/individualaccess/generated"
)

const (
	maxJSONBytes   = 16 * 1024
	requestTimeout = 3 * time.Second
)

type purpose string

const (
	enrollment    purpose = "enrollment"
	passwordReset purpose = "password_reset"
)

var (
	errChallenge     = errors.New("invalid challenge")
	errThrottled     = errors.New("challenge completion throttled")
	hostName         = regexp.MustCompile(`^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$`)
	syntheticAddress = regexp.MustCompile(`^[a-zA-Z0-9_+-]+(?:\.[a-zA-Z0-9_+-]+)*@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[tT][eE][sS][tT]$`)
)

type challengeStore interface {
	issue(context.Context, purpose, string, string, [32]byte) (bool, error)
	complete(context.Context, purpose, string, [32]byte, string) error
}

// Handler implements the five identity operations in the generated non-strict
// server interface. Service wiring composes it with the session operations.
type Handler struct {
	store   challengeStore
	base    *url.URL
	deliver DeliverFunc
}

func (h *Handler) RequestEnrollment(c *echo.Context, p access.RequestEnrollmentParams) error {
	return h.request(c, string(p.XAccessRequest), enrollment)
}

func (h *Handler) ResendEnrollment(c *echo.Context, p access.ResendEnrollmentParams) error {
	return h.request(c, string(p.XAccessRequest), enrollment)
}

func (h *Handler) ActivateIndividual(c *echo.Context, p access.ActivateIndividualParams) error {
	return h.complete(c, string(p.XAccessRequest), enrollment)
}

func (h *Handler) RequestPasswordReset(c *echo.Context, p access.RequestPasswordResetParams) error {
	return h.request(c, string(p.XAccessRequest), passwordReset)
}

func (h *Handler) CompletePasswordReset(c *echo.Context, p access.CompletePasswordResetParams) error {
	return h.complete(c, string(p.XAccessRequest), passwordReset)
}

func (h *Handler) authorizePOST(c *echo.Context, accessRequest string) (int, access.ProblemCode) {
	c.Response().Header().Set("Cache-Control", "private, no-store")
	if h.base == nil {
		return http.StatusNotFound, access.ProblemCodeEnrollmentClosed
	}
	origins := c.Request().Header.Values("Origin")
	if accessRequest != "same-origin" || len(origins) != 1 || origins[0] != h.base.Scheme+"://"+h.base.Host {
		return http.StatusForbidden, access.ProblemCodeCsrfRejected
	}
	return 0, ""
}

func (h *Handler) request(c *echo.Context, accessRequest string, reason purpose) error {
	if status, code := h.authorizePOST(c, accessRequest); status != 0 {
		return problem(c, status, code)
	}
	// Decode the literal address. The generated Email type accepts RFC 5322
	// display names and extracts a mailbox that the QA form does not accept.
	var body struct {
		Email string `json:"email"`
	}
	if !decodeBody(c, &body) {
		return problem(c, http.StatusBadRequest, access.ProblemCodeInvalidRequest)
	}
	email, ok := NormalizeEmail(body.Email)
	if !ok {
		return problem(c, http.StatusBadRequest, access.ProblemCodeInvalidRequest)
	}
	client, ok := clientIP(c.Request())
	if !ok {
		return problem(c, http.StatusServiceUnavailable, access.ProblemCodeUnavailable)
	}

	var raw [32]byte
	rand.Read(raw[:])
	proof := base64.RawURLEncoding.EncodeToString(raw[:])
	digest := sha256.Sum256(raw[:])
	ctx, cancel := context.WithTimeout(c.Request().Context(), requestTimeout)
	defer cancel()
	send, err := h.store.issue(ctx, reason, email, client, digest)
	if err != nil {
		return problem(c, http.StatusServiceUnavailable, access.ProblemCodeUnavailable)
	}
	if send {
		// Delivery follows commit. Keep the public acknowledgement uniform even
		// if the QA spool fails. An explicit retry can request a fresh challenge.
		_ = h.deliver(base64.RawURLEncoding.EncodeToString(digest[:]), h.message(reason, email, proof))
	}
	return c.NoContent(http.StatusAccepted)
}

func (h *Handler) complete(c *echo.Context, accessRequest string, reason purpose) error {
	if status, code := h.authorizePOST(c, accessRequest); status != 0 {
		return problem(c, status, code)
	}
	var body access.ChallengeCompletion
	if !decodeBody(c, &body) || !validNewPassword(body.NewPassword) ||
		body.ChallengeProof == "" {
		return problem(c, http.StatusBadRequest, access.ProblemCodeInvalidRequest)
	}
	if len(body.ChallengeProof) != base64.RawURLEncoding.EncodedLen(32) {
		return problem(c, http.StatusBadRequest, access.ProblemCodeInvalidChallenge)
	}
	raw, err := base64.RawURLEncoding.Strict().DecodeString(body.ChallengeProof)
	if err != nil || len(raw) != 32 {
		return problem(c, http.StatusBadRequest, access.ProblemCodeInvalidChallenge)
	}
	client, ok := clientIP(c.Request())
	if !ok {
		return problem(c, http.StatusServiceUnavailable, access.ProblemCodeUnavailable)
	}
	ctx, cancel := context.WithTimeout(c.Request().Context(), requestTimeout)
	defer cancel()
	switch err := h.store.complete(ctx, reason, client, sha256.Sum256(raw), body.NewPassword); {
	case errors.Is(err, errChallenge):
		return problem(c, http.StatusBadRequest, access.ProblemCodeInvalidChallenge)
	case errors.Is(err, errThrottled):
		return problem(c, http.StatusTooManyRequests, access.ProblemCodeThrottled)
	case err != nil:
		return problem(c, http.StatusServiceUnavailable, access.ProblemCodeUnavailable)
	default:
		return c.NoContent(http.StatusNoContent)
	}
}

func (h *Handler) message(reason purpose, email, proof string) MailMessage {
	link := *h.base
	route, subject := "/access/activate", "Verify your QA account"
	if reason == passwordReset {
		route, subject = "/access/reset", "Reset your QA account password"
	}
	link.Fragment = route + "?token=" + proof
	return MailMessage{To: email, Subject: subject, Body: link.String()}
}

func decodeBody[T any](c *echo.Context, body *T) bool {
	request := c.Request()
	mediaType, _, err := mime.ParseMediaType(request.Header.Get("Content-Type"))
	if err != nil || mediaType != "application/json" || request.ContentLength > maxJSONBytes {
		return false
	}
	reader := http.MaxBytesReader(c.Response(), request.Body, maxJSONBytes)
	return json.UnmarshalRead(reader, body, json.RejectUnknownMembers(true)) == nil
}

// NormalizeEmail validates an ASCII QA mailbox and canonicalizes its case.
func NormalizeEmail(raw string) (string, bool) {
	email := strings.Trim(raw, " ")
	if len(email) > 254 || strings.IndexByte(email, '@') > 64 || !syntheticAddress.MatchString(email) {
		return "", false
	}
	return strings.ToLower(email), true
}

func validNewPassword(password string) bool {
	length := utf8.RuneCountInString(password)
	return length >= 15 && length <= 128
}

func clientIP(request *http.Request) (string, bool) {
	peer, err := netip.ParseAddrPort(request.RemoteAddr)
	if err != nil || peer.Addr().Zone() != "" {
		return "", false
	}
	return peer.Addr().Unmap().String(), true
}

func problem(c *echo.Context, status int, code access.ProblemCode) error {
	c.Response().Header().Set("Content-Type", "application/problem+json")
	return c.JSON(status, access.Problem{Code: code})
}
