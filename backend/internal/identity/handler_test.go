package identity

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/labstack/echo/v5"
	family "github.com/zocimek/pudelkowo/backend/internal/familyaccess/generated"
	access "github.com/zocimek/pudelkowo/backend/internal/individualaccess/generated"
)

const (
	testBase     = "https://qa.example.test/learning/"
	testOrigin   = "https://qa.example.test"
	testPassword = "synthetic password"
)

func TestConfig(t *testing.T) {
	t.Parallel()
	delivery := func(string, MailMessage) error { return nil }
	pool := &pgxpool.Pool{}
	for _, tc := range []struct {
		name    string
		pool    *pgxpool.Pool
		config  Config
		deliver DeliverFunc
	}{
		{"missing DB", nil, Config{QAEnabled: true, PublicBaseURL: testBase}, delivery},
		{"missing spool", pool, Config{QAEnabled: true, PublicBaseURL: testBase}, nil},
		{"negative address count", pool, Config{QAEnabled: true, PublicBaseURL: testBase, AddressLimit: -1}, delivery},
		{"oversized address count", pool, Config{QAEnabled: true, PublicBaseURL: testBase, AddressLimit: 101}, delivery},
		{"negative client count", pool, Config{QAEnabled: true, PublicBaseURL: testBase, ClientLimit: -1}, delivery},
		{"oversized client count", pool, Config{QAEnabled: true, PublicBaseURL: testBase, ClientLimit: 1001}, delivery},
		{"short window", pool, Config{QAEnabled: true, PublicBaseURL: testBase, LimitWindow: time.Millisecond}, delivery},
		{"long window", pool, Config{QAEnabled: true, PublicBaseURL: testBase, LimitWindow: time.Hour + time.Second}, delivery},
		{"bad base", pool, Config{QAEnabled: true, PublicBaseURL: "https://qa.test/#fragment"}, delivery},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if handler, err := NewHandler(tc.pool, tc.config, tc.deliver); handler != nil || err == nil {
				t.Fatal("invalid configuration accepted")
			}
		})
	}
	handler, err := NewHandler(pool, Config{QAEnabled: true, PublicBaseURL: testBase}, delivery)
	if err != nil {
		t.Fatal(err)
	}
	config := handler.store.(postgresStore).config
	if config.AddressLimit != 3 || config.ClientLimit != 20 || config.LimitWindow != 15*time.Minute {
		t.Fatal("default limits differ from the documented scope")
	}
	handler, err = NewHandler(pool, Config{
		QAEnabled: true, PublicBaseURL: testBase, AddressLimit: 100, ClientLimit: 1000, LimitWindow: time.Hour,
	}, delivery)
	if err != nil {
		t.Fatal(err)
	}
	config = handler.store.(postgresStore).config
	if config.AddressLimit != 100 || config.ClientLimit != 1000 || config.LimitWindow != time.Hour {
		t.Fatal("explicit limits were replaced")
	}
}

func TestPublicBase(t *testing.T) {
	t.Parallel()
	for raw, expected := range map[string]string{
		"https://QA.EXAMPLE.TEST:443/learning": testBase,
		"http://localhost:80":                  "http://localhost/",
		"http://127.0.0.1:8080/a/b/":           "http://127.0.0.1:8080/a/b/",
		"http://[::1]:4000":                    "http://[::1]:4000/",
	} {
		base, err := publicBase(raw)
		if err != nil || base.String() != expected {
			t.Errorf("publicBase(%q) = %v, %v", raw, base, err)
		}
	}
	for _, raw := range []string{
		"%", "https:opaque", "https://person@qa.test", "", "https://qa.test?",
		"https://qa.test/?x=1", testBase + "#", testBase + "%2fpath",
		testBase + "\\path", "http://qa.test", "ftp://qa.test", "https://[x:y]",
		"https://[fe80::1%25lo0]", "https://qa_test", "https://qa.test:0", "https://qa.test:99999",
	} {
		if base, err := publicBase(raw); err == nil || base != nil {
			t.Errorf("accepted invalid public base %q", raw)
		}
	}
}

type stubStore struct {
	onIssue          func(context.Context, purpose, string, string, [32]byte) (bool, error)
	onComplete       func(context.Context, purpose, string, [32]byte, string) error
	onFamilyComplete func(bool) error
}

func (s stubStore) issue(ctx context.Context, reason purpose, email, client string, digest [32]byte) (bool, error) {
	return s.onIssue(ctx, reason, email, client, digest)
}

func (s stubStore) complete(ctx context.Context, reason purpose, client string, digest [32]byte, password string, isFamily bool) error {
	if s.onFamilyComplete != nil {
		return s.onFamilyComplete(isFamily)
	}
	return s.onComplete(ctx, reason, client, digest, password)
}

type endpoint func(*Handler, *echo.Context, string) error

func enroll(h *Handler, c *echo.Context, header string) error {
	return h.RequestEnrollment(c, access.RequestEnrollmentParams{XAccessRequest: access.RequestEnrollmentParamsXAccessRequest(header)})
}

func resend(h *Handler, c *echo.Context, header string) error {
	return h.ResendEnrollment(c, access.ResendEnrollmentParams{XAccessRequest: access.ResendEnrollmentParamsXAccessRequest(header)})
}

func activateRequest(h *Handler, c *echo.Context, header string) error {
	return h.ActivateIndividual(c, access.ActivateIndividualParams{XAccessRequest: access.ActivateIndividualParamsXAccessRequest(header)})
}

func requestReset(h *Handler, c *echo.Context, header string) error {
	return h.RequestPasswordReset(c, access.RequestPasswordResetParams{XAccessRequest: access.RequestPasswordResetParamsXAccessRequest(header)})
}

func completeReset(h *Handler, c *echo.Context, header string) error {
	return h.CompletePasswordReset(c, access.CompletePasswordResetParams{XAccessRequest: access.CompletePasswordResetParamsXAccessRequest(header)})
}

func requestContext(body string) (*echo.Context, *httptest.ResponseRecorder) {
	request := httptest.NewRequest(http.MethodPost, "/", strings.NewReader(body))
	request.Header.Set("Origin", testOrigin)
	request.Header.Set("Content-Type", "application/json")
	request.RemoteAddr = "[::ffff:192.0.2.1]:12345"
	response := httptest.NewRecorder()
	return echo.New().NewContext(request, response), response
}

func assertHTTP(t *testing.T, response *httptest.ResponseRecorder, status int, code string) {
	t.Helper()
	if response.Code != status || response.Header().Get("Cache-Control") != "private, no-store" ||
		response.Header().Get("Set-Cookie") != "" {
		t.Fatalf("unexpected status or response headers: %d %v", response.Code, response.Header())
	}
	if code == "" {
		if response.Body.Len() != 0 {
			t.Fatal("expected an empty response")
		}
	} else if response.Header().Get("Content-Type") != "application/problem+json" ||
		strings.TrimSpace(response.Body.String()) != `{"code":"`+code+`"}` {
		t.Fatal("expected a safe problem response")
	}
}

func TestQAGateAndAccessHeaders(t *testing.T) {
	t.Parallel()
	disabled, err := NewHandler(nil, Config{PublicBaseURL: testBase}, nil)
	if err != nil {
		t.Fatal(err)
	}
	enabledBase, err := url.Parse(testBase)
	if err != nil {
		t.Fatal(err)
	}
	for _, endpoint := range []endpoint{enroll, resend, activateRequest, requestReset, completeReset} {
		c, response := requestContext("invalid")
		if err := endpoint(disabled, c, "same-origin"); err != nil {
			t.Fatal(err)
		}
		assertHTTP(t, response, http.StatusNotFound, "enrollment_closed")
		for _, tc := range []struct {
			header  string
			origins []string
		}{
			{"", []string{testOrigin}},
			{"same-origin", nil},
			{"same-origin", []string{testOrigin, testOrigin}},
			{"same-origin", []string{testOrigin + ".attacker.test"}},
			{"same-origin", []string{testBase}},
		} {
			c, response := requestContext("invalid")
			c.Request().Header["Origin"] = tc.origins
			if err := endpoint(&Handler{base: enabledBase}, c, tc.header); err != nil {
				t.Fatal(err)
			}
			assertHTTP(t, response, http.StatusForbidden, "csrf_rejected")
		}
	}
}

func TestMailRequestValidation(t *testing.T) {
	t.Parallel()
	base, err := url.Parse(testBase)
	if err != nil {
		t.Fatal(err)
	}
	h := &Handler{base: base}
	for _, tc := range []struct {
		body, contentType string
		unknownLength     bool
	}{
		{`{"email":"learner@class.test"}`, "text/plain", false},
		{`{"email":"learner@class.test"}`, "application/json; invalid", false},
		{`{"email":"learner@class.test","email":"other@class.test"}`, "application/json", false},
		{`{"email":"learner@class.test","password":"synthetic"}`, "application/json", false},
		{`{"email":"learner@class.test"}{}`, "application/json", false},
		{`{"email":null}`, "application/json", false},
		{`{"email":"K@example.test"}`, "application/json", false},
		{`{"email":"learner@example.invalid"}`, "application/json", false},
		{`{"email":"QA <learner@class.test>"}`, "application/json", false},
		{`{"email":"learner@class.test\n"}`, "application/json", false},
		{`{"email":"` + strings.Repeat("a", 65) + `@class.test"}`, "application/json", false},
		{`{"email":"` + strings.Repeat("a", 255) + `"}`, "application/json", false},
		{`{"email":"learner@class.test"}` + strings.Repeat(" ", 16384), "application/json", false},
		{`{"email":"learner@class.test"}` + strings.Repeat(" ", 16384), "application/json", true},
	} {
		c, response := requestContext(tc.body)
		c.Request().Header.Set("Content-Type", tc.contentType)
		if tc.unknownLength {
			c.Request().ContentLength = -1
		}
		if err := enroll(h, c, "same-origin"); err != nil {
			t.Fatal(err)
		}
		status := http.StatusBadRequest
		if len(tc.body) > 16*1024 {
			status = http.StatusRequestEntityTooLarge
		}
		assertHTTP(t, response, status, "invalid_request")
	}
	c, response := requestContext(`{"email":"learner@class.test"}`)
	c.Request().RemoteAddr = "invalid"
	c.Request().Header.Set("X-Forwarded-For", "192.0.2.5")
	if err := requestReset(h, c, "same-origin"); err != nil {
		t.Fatal(err)
	}
	assertHTTP(t, response, http.StatusServiceUnavailable, "unavailable")
}

func TestMailAcknowledgementAndDelivery(t *testing.T) {
	t.Parallel()
	base, err := url.Parse(testBase)
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		endpoint  endpoint
		purpose   purpose
		route     string
		send      bool
		dbError   error
		mailError error
	}{
		{enroll, enrollment, "/access/activate", true, nil, nil},
		{resend, enrollment, "/access/activate", true, nil, errors.New("private spool diagnostics")},
		{requestReset, passwordReset, "/access/reset", true, nil, nil},
		{requestReset, passwordReset, "", false, nil, nil},
		{requestReset, passwordReset, "", false, errors.New("private database diagnostics"), nil},
	} {
		var expectedDigest [32]byte
		deliveries := 0
		h := &Handler{base: base, store: stubStore{onIssue: func(ctx context.Context, reason purpose, email, client string, digest [32]byte) (bool, error) {
			deadline, ok := ctx.Deadline()
			if !ok || time.Until(deadline) > 3*time.Second || reason != tc.purpose || email != "learner@class.test" || client != "192.0.2.1" {
				t.Fatal("unexpected issuance input")
			}
			expectedDigest = digest
			return tc.send, tc.dbError
		}}, deliver: func(id string, message MailMessage) error {
			deliveries++
			link, err := url.Parse(message.Body)
			if err != nil || link.Scheme != "https" || link.Host != "qa.example.test" || link.Path != "/learning/" ||
				link.RawQuery != "" || !strings.HasPrefix(link.Fragment, tc.route+"?token=") || message.To != "learner@class.test" {
				t.Fatal("unexpected synthetic mail")
			}
			proof := strings.TrimPrefix(link.Fragment, tc.route+"?token=")
			raw, err := base64.RawURLEncoding.DecodeString(proof)
			if err != nil || len(raw) != 32 || sha256.Sum256(raw) != expectedDigest ||
				id != base64.RawURLEncoding.EncodeToString(expectedDigest[:]) {
				t.Fatal("incorrect digest binding")
			}
			return tc.mailError
		}}
		c, response := requestContext(`{"email":" Learner@CLASS.test "}`)
		c.Request().Header.Set("X-Forwarded-For", "198.51.100.1")
		if err := tc.endpoint(h, c, "same-origin"); err != nil {
			t.Fatal(err)
		}
		if tc.dbError == nil {
			assertHTTP(t, response, http.StatusAccepted, "")
		} else {
			assertHTTP(t, response, http.StatusServiceUnavailable, "unavailable")
		}
		if (deliveries == 1) != tc.send || deliveries > 1 {
			t.Fatal("unexpected delivery count")
		}
	}
}

func TestCompletionValidationAndOutcomes(t *testing.T) {
	t.Parallel()
	base, err := url.Parse(testBase)
	if err != nil {
		t.Fatal(err)
	}
	proof := strings.Repeat("A", 43)
	completeBody := func(proof, password string) string {
		return `{"challengeProof":"` + proof + `","newPassword":"` + password + `"}`
	}
	for _, tc := range []struct {
		body, remote, code string
		status             int
	}{
		{"{}", "", "invalid_request", 400},
		{`{"challengeProof":"` + proof + `","newPassword":null}`, "", "invalid_request", 400},
		{completeBody(proof, ""), "", "password_rejected", 400},
		{completeBody(proof, strings.Repeat("ą", 129)), "", "password_rejected", 400},
		{completeBody(strings.Repeat("ą", 512), testPassword), "", "invalid_challenge", 400},
		{completeBody(strings.Repeat("ą", 513), testPassword), "", "invalid_request", 400},
		{completeBody("", testPassword), "", "invalid_request", 400},
		{completeBody("short", testPassword), "", "invalid_challenge", 400},
		{completeBody(strings.Repeat("A", 42)+"B", testPassword), "", "invalid_challenge", 400},
		{completeBody(strings.Repeat("A", 40)+`\nAA`, testPassword), "", "invalid_challenge", 400},
		{completeBody(proof, testPassword), "[fe80::1%lo0]:12345", "unavailable", 503},
	} {
		c, response := requestContext(tc.body)
		if tc.remote != "" {
			c.Request().RemoteAddr = tc.remote
		}
		if err := activateRequest(&Handler{base: base}, c, "same-origin"); err != nil {
			t.Fatal(err)
		}
		assertHTTP(t, response, tc.status, tc.code)
	}
	for _, tc := range []struct {
		endpoint endpoint
		purpose  purpose
		err      error
		code     string
		status   int
	}{
		{activateRequest, enrollment, nil, "", 204},
		{completeReset, passwordReset, nil, "", 204},
		{completeReset, passwordReset, errChallenge, "invalid_challenge", 400},
		{completeReset, passwordReset, errThrottled, "throttled", 429},
		{completeReset, passwordReset, errors.New("private DB error"), "unavailable", 503},
	} {
		h := &Handler{base: base, store: stubStore{onComplete: func(ctx context.Context, reason purpose, client string, digest [32]byte, password string) error {
			deadline, ok := ctx.Deadline()
			if !ok || time.Until(deadline) > 3*time.Second || reason != tc.purpose || client != "192.0.2.1" ||
				digest != sha256.Sum256(make([]byte, 32)) || password != testPassword {
				t.Fatal("unexpected completion input")
			}
			return tc.err
		}}}
		c, response := requestContext(completeBody(proof, testPassword))
		if err := tc.endpoint(h, c, "same-origin"); err != nil {
			t.Fatal(err)
		}
		assertHTTP(t, response, tc.status, tc.code)
	}
}

func TestNewPasswordLengthUsesUnicodeCodePoints(t *testing.T) {
	t.Parallel()
	for length, want := range map[int]bool{14: false, 15: true, 128: true, 129: false} {
		if got := validNewPassword(strings.Repeat("🔑", length)); got != want {
			t.Fatalf("new password with %d code points accepted = %t", length, got)
		}
	}
}

type failingBody struct{}

func (failingBody) Read([]byte) (int, error) { return 0, io.ErrUnexpectedEOF }
func (failingBody) Close() error             { return nil }

func TestCompletionRejectsIncompleteAndOversizedBody(t *testing.T) {
	t.Parallel()
	base, err := url.Parse(testBase)
	if err != nil {
		t.Fatal(err)
	}
	h := &Handler{base: base}
	c, response := requestContext("")
	c.Request().Body = failingBody{}
	if err := completeReset(h, c, "same-origin"); err != nil {
		t.Fatal(err)
	}
	assertHTTP(t, response, http.StatusBadRequest, "invalid_request")
	c, response = requestContext("{" + strings.Repeat(" ", 16*1024))
	c.Request().ContentLength = -1
	if err := completeReset(h, c, "same-origin"); err != nil {
		t.Fatal(err)
	}
	assertHTTP(t, response, http.StatusRequestEntityTooLarge, "invalid_request")
}

func TestExplicitAccountActivation(t *testing.T) {
	base, err := url.Parse(testBase)
	if err != nil {
		t.Fatal(err)
	}
	const prefix = `{"challengeProof":"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA","newPassword":"A disposable synthetic password", "accountKind":`
	for _, tc := range []struct {
		name, body, code string
		status           int
		enabled, family  bool
		expectCall       bool
		storeError       error
	}{
		{name: "disabled", body: prefix + `"family"}`, status: 404, code: "enrollment_closed"},
		{name: "malformed", body: "{", enabled: true, status: 400, code: "invalid_request"},
		{name: "no kind", body: strings.TrimSuffix(prefix, `,"newPassword":"A disposable synthetic password", "accountKind":`) + "}", enabled: true, status: 400, code: "invalid_request"},
		{name: "unknown kind", body: prefix + `"other"}`, enabled: true, status: 400, code: "invalid_request"},
		{name: "individual choice", body: prefix + `"individual"}`, enabled: true, expectCall: true, status: 204},
		{name: "family choice", body: prefix + `"family"}`, enabled: true, family: true, expectCall: true, status: 204},
		{name: "closed family enrollment", body: prefix + `"family"}`, enabled: true, family: true, expectCall: true, status: 404, code: "enrollment_closed", storeError: errFamilyEnrollmentClosed},
		{name: "grant denial", body: prefix + `"family"}`, enabled: true, family: true, expectCall: true, status: 403, code: "family_not_authorized", storeError: errFamilyGrant},
		{name: "enrollment backoff", body: prefix + `"family"}`, enabled: true, family: true, expectCall: true, status: 429, code: "throttled", storeError: errThrottled},
	} {
		t.Run(tc.name, func(t *testing.T) {
			called := false
			h := &Handler{base: base, syntheticFamilies: tc.enabled, retryAfter: 1500 * time.Millisecond, store: stubStore{onFamilyComplete: func(familyAccount bool) error {
				called = true
				if familyAccount != tc.family {
					t.Fatal("wrong activation kind")
				}
				return tc.storeError
			}}}
			c, reply := requestContext(tc.body)
			if err := h.ActivateAccount(c, family.ActivateAccountParams{XAccessRequest: "same-origin"}); err != nil {
				t.Fatal(err)
			}
			assertHTTP(t, reply, tc.status, tc.code)
			if called != tc.expectCall || (tc.status == 429 && reply.Header().Get("Retry-After") != "2") {
				t.Fatal("wrong activation attempt or cooldown")
			}
		})
	}
}
