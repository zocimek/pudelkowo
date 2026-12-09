package profilepreferences

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/labstack/echo/v5"

	api "github.com/zocimek/pudelkowo/backend/internal/profilepreferences/generated"
)

const path = "/api/v1/access/profile/preferences"

var errDatabaseUnavailable = errors.New("fixture failure")

type preferenceTx struct {
	pgx.Tx
	t       *testing.T
	account uuid.UUID
	profile uuid.UUID
	locale  api.Locale
	missing bool
	fail    bool
	read    int
	write   int
}

func (tx *preferenceTx) checkOwner(args []any) {
	tx.t.Helper()
	if args[0] != tx.account || args[1] != tx.profile {
		tx.t.Fatal("query missed the authorized account or profile")
	}
}

func (tx *preferenceTx) QueryRow(_ context.Context, _ string, args ...any) pgx.Row {
	tx.read++
	tx.checkOwner(args)
	return tx
}

func (tx *preferenceTx) Scan(dest ...any) error {
	if tx.fail {
		return errDatabaseUnavailable
	}
	if tx.missing {
		return pgx.ErrNoRows
	}
	*dest[0].(*api.Locale) = tx.locale
	return nil
}

func (tx *preferenceTx) Exec(_ context.Context, _ string, args ...any) (pgconn.CommandTag, error) {
	tx.write++
	tx.checkOwner(args)
	if tx.fail {
		return pgconn.CommandTag{}, errDatabaseUnavailable
	}
	tx.locale = args[2].(api.Locale)
	return pgconn.NewCommandTag("INSERT 0 1"), nil
}

func TestProfilePreferences(t *testing.T) {
	account, profile := uuid.New(), uuid.New()
	instance, sibling := uuid.New(), uuid.New()
	for _, tc := range []struct {
		name, method, body, marker, rawResponse string
		wantStatus, calls, reads, writes        int
		interactive, missing, fail, denied      bool
		wantLocale                              api.Locale
	}{
		{name: "unset passive", method: "GET", rawResponse: "{}", wantStatus: 200, calls: 1, reads: 1, missing: true},
		{name: "read stored Polish interactively", method: "GET", marker: "interactive", rawResponse: `{"locale":"pl"}`,
			wantStatus: 200, calls: 1, reads: 1, interactive: true},
		{name: "save English interactively", method: "POST", body: `{"locale":"en"}`, marker: "interactive", rawResponse: `{"locale":"en"}`,
			wantStatus: 200, calls: 1, writes: 1, interactive: true, wantLocale: api.En},
		{name: "passive Polish retry", method: "POST", body: `{"locale":"pl"}`, rawResponse: `{"locale":"pl"}`,
			wantStatus: 200, calls: 1, writes: 1, wantLocale: api.Pl},
		{name: "invalid marker", method: "GET", marker: "automatic", rawResponse: `{"code":"invalid_request"}`, wantStatus: 400},
		{name: "manual save with malformed marker", method: "POST", marker: "interactive,interactive", body: `{"locale":"en"}`,
			rawResponse: `{"code":"invalid_request"}`, wantStatus: 400},
		{name: "unknown locale", method: "POST", body: `{"locale":"de"}`, rawResponse: `{"code":"invalid_request"}`, wantStatus: 400},
		{name: "null locale", method: "POST", body: `{"locale":null}`, rawResponse: `{"code":"invalid_request"}`, wantStatus: 400},
		{name: "unset write", method: "POST", body: `{}`, rawResponse: `{"code":"invalid_request"}`, wantStatus: 400},
		{name: "duplicate locale", method: "POST", body: `{"locale":"en","locale":"pl"}`, rawResponse: `{"code":"invalid_request"}`, wantStatus: 400},
		{name: "trailing JSON", method: "POST", body: `{"locale":"en"} {}`, rawResponse: `{"code":"invalid_request"}`, wantStatus: 400},
		{name: "foreign target in body", method: "POST", body: `{"locale":"en","profileId":"` + sibling.String() + `"}`,
			rawResponse: `{"code":"invalid_request"}`, wantStatus: 400},
		{name: "database read failure", method: "GET", marker: "interactive", rawResponse: `{"code":"unavailable"}`,
			wantStatus: 503, calls: 1, reads: 1, interactive: true, fail: true},
		{name: "database write failure", method: "POST", body: `{"locale":"en"}`, marker: "interactive", rawResponse: `{"code":"unavailable"}`,
			wantStatus: 503, calls: 1, writes: 1, interactive: true, fail: true},
		{name: "stale write short-circuits", method: "POST", body: `{"locale":"en"}`, marker: "interactive", rawResponse: `{"code":"context_changed"}`,
			wantStatus: 409, calls: 1, interactive: true, denied: true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			tx := &preferenceTx{t: t, account: account, profile: profile, locale: api.Pl, missing: tc.missing, fail: tc.fail}
			calls := 0
			handler := Handler(func(c *echo.Context, gotInstance uuid.UUID, version, csrf string, interactive bool,
				use func(context.Context, pgx.Tx, uuid.UUID, uuid.UUID) (any, error)) error {
				calls++
				if gotInstance != instance || version != "19" || csrf != "fixture-token" || interactive != tc.interactive {
					t.Fatalf("wrong expected context or activity: %v %q %q %v", gotInstance, version, csrf, interactive)
				}
				if tc.denied {
					return c.JSON(409, api.Problem{Code: "context_changed"})
				}
				result, err := use(c.Request().Context(), tx, account, profile)
				if err != nil {
					if !errors.Is(err, errDatabaseUnavailable) {
						t.Fatal(err)
					}
					return c.JSON(503, api.Problem{Code: "unavailable"})
				}
				return c.JSON(200, result)
			})
			router := echo.New()
			api.RegisterHandlers(router, handler)
			req := httptest.NewRequest(tc.method, path+"?profileId="+sibling.String(), strings.NewReader(tc.body))
			req.Header.Set("X-Session-Instance", instance.String())
			req.Header.Set("X-Context-Version", "19")
			req.Header.Set("X-CSRF-Token", "fixture-token")
			if tc.marker != "" {
				req.Header.Set("Learner-Activity", tc.marker)
			}
			reply := httptest.NewRecorder()
			router.ServeHTTP(reply, req)
			if reply.Code != tc.wantStatus || strings.TrimSpace(reply.Body.String()) != tc.rawResponse {
				t.Fatalf("response %d %q, want %d %q", reply.Code, reply.Body.String(), tc.wantStatus, tc.rawResponse)
			}
			if calls != tc.calls || tx.read != tc.reads || tx.write != tc.writes {
				t.Fatalf("authorization, reads and writes = %d, %d, %d", calls, tx.read, tx.write)
			}
			if tc.wantLocale != "" && tx.locale != tc.wantLocale {
				t.Fatalf("saved %q, want %q", tx.locale, tc.wantLocale)
			}
			if reply.Code == http.StatusBadRequest && reply.Header().Get("Content-Type") != "application/problem+json" {
				t.Fatalf("invalid request content type %q", reply.Header().Get("Content-Type"))
			}
		})
	}
}
