package accesssession

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/labstack/echo/v5"

	api "github.com/zocimek/pudelkowo/backend/internal/individualaccess/generated"
)

var (
	testTime   = time.Date(2026, 12, 9, 12, 0, 0, 0, time.UTC)
	sampleID   = uuid.MustParse("10000000-0000-4000-8000-000000000001")
	accountID  = uuid.MustParse("20000000-0000-4000-8000-000000000001")
	profileID  = uuid.MustParse("30000000-0000-4000-8000-000000000001")
	errFixture = errors.New("private database failure")
)

type row []any

func (r row) Scan(dst ...any) error {
	if len(r) == 1 {
		if err, ok := r[0].(error); ok {
			return err
		}
	}
	for i, value := range dst {
		out := reflect.ValueOf(value).Elem()
		if r[i] != nil {
			out.Set(reflect.ValueOf(r[i]))
		}
	}
	return nil
}

type script struct {
	pgx.Tx
	t                                   *testing.T
	rows                                []row
	queryRows                           pgx.Rows
	queryError                          error
	failExec, execs, commits, rollbacks int
	lastArgs                            []any
	failBegin, failCommit               bool
}

func (s *script) BeginTx(_ context.Context, opts pgx.TxOptions) (pgx.Tx, error) {
	if opts.IsoLevel != pgx.ReadCommitted {
		s.t.Fatal("session transaction requires a fresh snapshot after account lock")
	}
	if s.failBegin {
		return nil, errFixture
	}
	return s, nil
}

func (s *script) QueryRow(_ context.Context, query string, _ ...any) pgx.Row {
	if len(s.rows) == 0 {
		s.t.Fatalf("unexpected query %s", query)
	}
	r := s.rows[0]
	s.rows = s.rows[1:]
	return r
}

func (s *script) Query(context.Context, string, ...any) (pgx.Rows, error) {
	return s.queryRows, s.queryError
}

func (s *script) Exec(_ context.Context, _ string, args ...any) (pgconn.CommandTag, error) {
	s.execs++
	s.lastArgs = args
	if s.execs == s.failExec {
		return pgconn.CommandTag{}, errFixture
	}
	return pgconn.NewCommandTag("UPDATE 1"), nil
}

func (s *script) Commit(context.Context) error {
	if s.failCommit {
		return errFixture
	}
	s.commits++
	return nil
}

func (s *script) Rollback(context.Context) error {
	s.rollbacks++
	return pgx.ErrTxClosed
}

type unusedIdentity struct{ api.ServerInterface }
type testServer struct {
	unusedIdentity
	*Handler
}

func setup(t *testing.T, tx *script) (*Handler, *echo.Echo) {
	t.Helper()
	h, err := New(new(pgxpool.Pool), Config{Origin: "https://local.example", DummyPasswordDigest: "fixture-dummy",
		Clock: func() time.Time { return testTime }}, func(digest, password string) bool { return digest == password })
	if err != nil {
		t.Fatal(err)
	}
	tx.t = t
	h.db = tx
	router := echo.New()
	router.Use(PrivateResponses)
	api.RegisterHandlers(router, testServer{Handler: h})
	return h, router
}

func joinedRow(s session) row {
	return row{s.id, s.account, s.profile, s.version, s.trusted, s.issued, s.expires,
		s.lastActivity, s.lastSignal, s.revoked, s.proofDigest, s.proofScope, s.proofVersion, s.proofExpires}
}

func sampleSession() session {
	return session{id: sampleID, account: accountID, profile: profileID, version: 1,
		issued: testTime.Add(-time.Minute), expires: testTime.Add(time.Hour), lastActivity: testTime.Add(-time.Minute)}
}

func doRequest(t *testing.T, router *echo.Echo, path, body string, status int, headers map[string]string) *httptest.ResponseRecorder {
	t.Helper()
	method := http.MethodPost
	if path == "/session" {
		method = http.MethodGet
	}
	req := httptest.NewRequest(method, "/api/v1/access"+path, strings.NewReader(body))
	req.Header.Set("Origin", "https://local.example")
	req.Header.Set("X-Access-Request", "same-origin")
	if body != "" {
		req.Header.Set("Content-Type", "application/json")
	}
	for key, value := range headers {
		req.Header.Set(key, value)
	}
	reply := httptest.NewRecorder()
	router.ServeHTTP(reply, req)
	if reply.Code != status || reply.Header().Get("Cache-Control") != "private, no-store" {
		t.Fatalf("%s returned %d %v %s, want %d and private, no-store", path, reply.Code, reply.Header(), reply.Body, status)
	}
	if status >= 400 && (!strings.HasPrefix(reply.Header().Get("Content-Type"), "application/problem+json") || strings.Contains(reply.Body.String(), "private database failure")) {
		t.Fatalf("unsafe problem response: %v %s", reply.Header(), reply.Body)
	}
	if (path != "/login" || status != 200) && reply.Header().Get("Set-Cookie") != "" {
		t.Fatalf("%s unexpectedly set a cookie", path)
	}
	return reply
}

func TestSettings(t *testing.T) {
	tests := []struct {
		name   string
		change func(*Config)
		valid  bool
	}{
		{"defaults", func(*Config) {}, true},
		{"invalid origin", func(c *Config) { c.Origin = "https://local.example/" }, false},
		{"invalid port", func(c *Config) { c.Origin = "https://local.example:c" }, false},
		{"external HTTP", func(c *Config) { c.Origin = "http://local.example" }, false},
		{"IPv6 loopback", func(c *Config) { c.Origin = "http://[::1]:8080" }, true},
		{"localhost", func(c *Config) { c.Origin = "http://localhost:8080" }, true},
		{"no dummy", func(c *Config) { c.DummyPasswordDigest = "" }, false},
		{"trusted", func(c *Config) { c.TrustedIdle, c.TrustedLifetime = time.Hour, 24*time.Hour }, true},
		{"short idle", func(c *Config) { c.TrustedIdle, c.TrustedLifetime = 30*time.Minute, 24*time.Hour }, false},
		{"short life", func(c *Config) { c.TrustedIdle, c.TrustedLifetime = time.Hour, 8*time.Hour }, false},
		{"excess life", func(c *Config) { c.TrustedIdle, c.TrustedLifetime = time.Hour, 31*24*time.Hour }, false},
		{"idle exceeds life", func(c *Config) { c.TrustedIdle, c.TrustedLifetime = 48*time.Hour, 24*time.Hour }, false},
		{"fractional life", func(c *Config) { c.TrustedIdle, c.TrustedLifetime = time.Hour, 24*time.Hour+1 }, false},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			config := Config{Origin: "https://local.example", DummyPasswordDigest: "dummy"}
			tc.change(&config)
			_, err := New(new(pgxpool.Pool), config, func(string, string) bool { return false })
			if (err == nil) != tc.valid {
				t.Fatalf("New returned %v", err)
			}
		})
	}
	for _, b := range []Backoff{{Window: time.Second}, {Attempts: 1001}, {Attempts: 1},
		{Attempts: 1, Window: 2 * time.Hour}, {Attempts: 1, Window: time.Second},
		{Attempts: 1, Window: time.Second, Cooldown: 2 * time.Hour}} {
		if _, err := New(new(pgxpool.Pool), Config{Origin: "https://local.example", DummyPasswordDigest: "dummy",
			LoginClientBackoff: b}, func(string, string) bool { return false }); err == nil {
			t.Fatalf("New accepted invalid backoff %+v", b)
		}
	}
	if _, err := New(nil, Config{}, nil); err == nil {
		t.Fatal("New accepted a missing pool")
	}
	if _, err := New(new(pgxpool.Pool), Config{DummyPasswordDigest: "dummy"}, nil); err == nil {
		t.Fatal("New accepted a missing matcher")
	}
}

const (
	loginBody   = `{"email":"ONE@example.test","password":"synthetic"}`
	confirmBody = `{"currentPassword":"synthetic"}`
)

var absent = row{pgx.ErrNoRows}

func TestLogin(t *testing.T) {
	credential := row{"synthetic", profileID}
	blocked := testTime.Add(1250 * time.Millisecond)
	clientBlocked := row{testTime.Add(-time.Minute), 25, &blocked}
	accountBlocked := row{testTime.Add(-time.Minute), 5, &blocked}
	cases := []struct {
		name                     string
		rows                     []row
		failedWrite              int
		want                     int
		proof, trusted, previous bool
		writes                   int
	}{
		{name: "login", rows: []row{absent, absent, {accountID, "individual"}, credential}, want: 200, writes: 5},
		{name: "trusted replacement", rows: []row{absent, absent, {accountID, "individual"}, credential},
			want: 200, proof: true, trusted: true, previous: true, writes: 6},
		{name: "unknown", rows: []row{absent, absent, absent}, want: 401, writes: 4},
		{name: "without profile", rows: []row{absent, absent, {accountID, "individual"}, absent}, want: 401, writes: 4},
		{name: "bad password", rows: []row{absent, absent, {accountID, "individual"}, {"other-password", profileID}}, want: 401, writes: 4},
		{name: "blocked client", rows: []row{clientBlocked}, want: 429, writes: 1},
		{name: "blocked account", rows: []row{absent, accountBlocked}, want: 429, writes: 2},
		{name: "client lock failure", failedWrite: 1, want: 503, writes: 1},
		{name: "client counter failure", rows: []row{{errFixture}}, want: 503, writes: 1},
		{name: "account counter failure", rows: []row{absent, {errFixture}}, want: 503, writes: 2},
		{name: "account query failure", rows: []row{absent, absent, {errFixture}}, want: 503, writes: 2},
		{name: "credential failure", rows: []row{absent, absent, {accountID, "individual"}, {errFixture}}, want: 503, writes: 2},
		{name: "client write failure", rows: []row{absent, absent, {accountID, "individual"}, credential}, failedWrite: 3, want: 503, writes: 3},
		{name: "account write failure", rows: []row{absent, absent, {accountID, "individual"}, credential}, failedWrite: 4, want: 503, writes: 4},
		{name: "rotation failure", rows: []row{absent, absent, {accountID, "individual"}, credential}, failedWrite: 5, previous: true, want: 503, writes: 5},
		{name: "issuance failure", rows: []row{absent, absent, {accountID, "individual"}, credential}, failedWrite: 5, want: 503, writes: 5},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			script := &script{rows: tc.rows, failExec: tc.failedWrite}
			h, router := setup(t, script)
			headers := map[string]string{}
			if tc.previous {
				headers["Cookie"] = cookieName + "=" + newSecret()
			}
			body := loginBody[:len(loginBody)-1] + `,"trustDevice":true,"requestManagementProof":false}`
			if tc.proof {
				body = strings.ReplaceAll(body, "false", "true")
			}
			if tc.trusted {
				h.config.TrustedIdle, h.config.TrustedLifetime = time.Hour, 24*time.Hour
			}
			reply := doRequest(t, router, "/login", body, tc.want, headers)
			if script.execs != tc.writes || len(script.rows) != 0 || (script.commits == 1) != (tc.want < 500) {
				t.Fatalf("incorrect transaction outcome: %+v", script)
			}
			if tc.want == 429 && reply.Header().Get("Retry-After") != "2" {
				t.Fatalf("incorrect retry value: %v", reply.Header())
			}
			if tc.want == 200 {
				var result api.LoginResult
				if err := json.Unmarshal(reply.Body.Bytes(), &result); err != nil {
					t.Fatal(err)
				}
				cookies := reply.Result().Cookies()
				if len(cookies) != 1 || !cookies[0].Secure || !cookies[0].HttpOnly || cookies[0].SameSite != http.SameSiteLaxMode ||
					cookies[0].Path != "/" || cookies[0].Domain != "" || (cookies[0].MaxAge == 86400) != tc.trusted ||
					!cookies[0].Expires.IsZero() != tc.trusted || result.Session.TrustedDevice != tc.trusted ||
					result.Session.AccountId != accountID || (result.Session.ProfileId == nil || *result.Session.ProfileId != profileID) ||
					result.Session.ContextVersion != "1" || (result.ManagementProof != nil) != tc.proof {
					t.Fatalf("invalid successful login: %+v %v", result, cookies)
				}
			}
		})
	}
}

func sessionHeaders(s session) map[string]string {
	cookie := newSecret()
	return map[string]string{"Cookie": cookieName + "=" + cookie, "X-CSRF-Token": s.csrf(cookie),
		"X-Session-Instance": s.id.String(), "X-Context-Version": "1"}
}

func TestLearnerEndpoints(t *testing.T) {
	s := sampleSession()
	revoked := s
	revoked.revoked = &testTime
	recent := s
	earlier := testTime.Add(-4 * time.Minute)
	recent.lastSignal = &earlier
	expired := s
	expired.lastActivity = testTime.Add(-30 * time.Minute)
	future := s
	future.issued = testTime.Add(time.Second)
	for _, tc := range []struct {
		name, path    string
		result        row
		header, value string
		want, writes  int
		failedWrite   int
	}{
		{"passive discovery", "/session", joinedRow(s), "", "", 200, 0, 0},
		{"discovery ignores interactive marker", "/session", joinedRow(s), "Learner-Activity", "interactive", 200, 0, 0},
		{"discovery ignores unknown marker", "/session", joinedRow(s), "Learner-Activity", "automatic", 200, 0, 0},
		{"read failure", "/session", row{errFixture}, "", "", 503, 0, 0},
		{"unknown session", "/session", absent, "", "", 401, 0, 0},
		{"idle boundary", "/session", joinedRow(expired), "", "", 401, 0, 0},
		{"future issuance", "/session", joinedRow(future), "", "", 401, 0, 0},
		{"activity", "/session/activity", joinedRow(s), "", "", 204, 1, 0},
		{"activity store failure", "/session/activity", joinedRow(s), "", "", 503, 1, 1},
		{"activity data unavailable", "/session/activity", row{errFixture}, "", "", 503, 0, 0},
		{"activity throttled", "/session/activity", joinedRow(recent), "", "", 204, 0, 0},
		{"activity stale context", "/session/activity", joinedRow(s), "X-Context-Version", "2", 409, 0, 0},
		{"activity stale instance", "/session/activity", joinedRow(s), "X-Session-Instance", profileID.String(), 409, 0, 0},
		{"activity bad CSRF", "/session/activity", joinedRow(s), "X-CSRF-Token", "wrong", 403, 0, 0},
		{"activity revoked", "/session/activity", joinedRow(revoked), "", "", 401, 0, 0},
		{"logout", "/session/logout", joinedRow(s), "", "", 204, 1, 0},
		{"logout expired", "/session/logout", joinedRow(expired), "", "", 204, 1, 0},
		{"logout absent", "/session/logout", absent, "", "", 204, 0, 0},
		{"logout retry", "/session/logout", joinedRow(revoked), "", "", 204, 0, 0},
		{"logout database failure", "/session/logout", row{errFixture}, "", "", 503, 0, 0},
		{"logout wrong session", "/session/logout", joinedRow(s), "X-Session-Instance", profileID.String(), 409, 0, 0},
	} {
		t.Run(tc.name, func(t *testing.T) {
			tx := &script{rows: []row{tc.result}, failExec: tc.failedWrite}
			_, router := setup(t, tx)
			headers := sessionHeaders(s)
			if tc.header != "" {
				headers[tc.header] = tc.value
			}
			reply := doRequest(t, router, tc.path, "", tc.want, headers)
			if tx.execs != tc.writes || len(tx.rows) != 0 {
				t.Fatalf("unexpected transaction activity: %+v", tx)
			}
			if tc.want == 200 && (strings.Contains(reply.Body.String(), "managementProof") ||
				!strings.Contains(reply.Body.String(), profileID.String())) {
				t.Fatalf("discovery disclosed the wrong context: %s", reply.Body)
			}
		})
	}
}

func TestTrustAndTokenBoundaries(t *testing.T) {
	h, router := setup(t, &script{})
	s := sampleSession()
	s.trusted = true
	if h.live(s, testTime) {
		t.Fatal("disabled trust accepted a persistent session")
	}
	h.config.TrustedIdle = time.Hour
	s.lastActivity = testTime.Add(-time.Hour)
	if h.live(s, testTime) || !h.live(s, testTime.Add(-time.Microsecond)) {
		t.Fatal("trusted idle boundary was not exclusive")
	}
	s.lastActivity = testTime
	if h.live(s, s.expires) {
		t.Fatal("absolute boundary is exclusive")
	}
	doRequest(t, router, "/session", "", 401, map[string]string{"Cookie": cookieName + "=short"})
}

func TestBackoffWindowAndCooldown(t *testing.T) {
	limit := Backoff{Attempts: 2, Window: time.Minute, Cooldown: time.Second}
	start := testTime.Add(-10 * time.Second)
	for _, tc := range []struct {
		start, now   time.Time
		blocked      *time.Time
		wantWait     time.Duration
		wantCount    int
		wantDeadline *time.Time
	}{
		{start: start, now: testTime, wantCount: 2, wantDeadline: new(testTime.Add(time.Second))},
		{start: start, now: testTime.Add(-20 * time.Second), wantCount: 2, wantDeadline: new(start.Add(time.Second))},
		{start: start, now: start.Add(time.Minute), wantCount: 1},
		{start: start, now: testTime, blocked: &testTime, wantCount: 1},
		{start: start, now: testTime.Add(-5 * time.Second), blocked: &testTime, wantWait: time.Second},
	} {
		a := attempt{purpose: "login", dimension: "account", key: []byte("fixture"), limit: limit,
			start: tc.start, count: 1, blocked: tc.blocked}
		if wait := a.wait(tc.now); wait != tc.wantWait {
			t.Fatalf("wait = %s, expected %s", wait, tc.wantWait)
		}
		if tc.wantWait > 0 {
			continue
		}
		tx := &script{t: t}
		if err := a.record(t.Context(), tx, tc.now, false); err != nil {
			t.Fatal(err)
		}
		if tx.lastArgs[4] != tc.wantCount || !reflect.DeepEqual(tx.lastArgs[5], tc.wantDeadline) {
			t.Fatalf("incorrect saved counter: %v", tx.lastArgs)
		}
	}
}
