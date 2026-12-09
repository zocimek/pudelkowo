package accesssession

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"strings"
	"testing"
	"time"

	"github.com/labstack/echo/v5"

	api "github.com/zocimek/pudelkowo/backend/internal/individualaccess/generated"
)

func TestManagement(t *testing.T) {
	s := sampleSession()
	proof := newProof(testTime.Add(-time.Minute))
	scope := string(api.AccountSecurity)
	s.proofDigest, s.proofScope, s.proofVersion, s.proofExpires = digest(proof.Proof), &scope, &s.version, &proof.ExpiresAt
	live := []row{{accountID}, joinedRow(s)}
	withCounters := append(append([]row{}, live...), absent, absent)
	withPassword := append(append([]row{}, withCounters...), row{"synthetic"})
	blocked := testTime.Add(time.Minute)
	rate := row{testTime.Add(-time.Minute), 5, &blocked}
	timing := testTime.Add(-30*time.Minute + time.Second)
	nearIdle := s
	nearIdle.issued, nearIdle.lastActivity = timing, timing
	for _, tc := range []struct {
		name                   string
		rows                   []row
		revoke, active         bool
		header, value          string
		password               string
		move                   time.Duration
		failExec, want, writes int
	}{
		{name: "passive confirmation", rows: withPassword, want: 200, writes: 5},
		{name: "active confirmation", rows: withPassword, active: true, want: 200, writes: 6},
		{name: "revoke", rows: withPassword, revoke: true, active: true, want: 204, writes: 6},
		{name: "proof mismatch", rows: live, revoke: true, header: "X-Management-Proof", value: "invalid", want: 403},
		{name: "stale confirmation", rows: live, header: "X-Context-Version", value: "2", want: 409},
		{name: "missing session", rows: []row{absent}, want: 401},
		{name: "account load error", rows: []row{{errFixture}}, want: 503},
		{name: "session load error", rows: []row{{accountID}, {errFixture}}, want: 503},
		{name: "session counter lock error", rows: live, failExec: 1, want: 503, writes: 1},
		{name: "account counter lock error", rows: append(append([]row{}, live...), absent), failExec: 2, want: 503, writes: 2},
		{name: "account cooldown", rows: append(append([]row{}, live...), absent, rate), want: 429, writes: 2},
		{name: "session cooldown", rows: append(append([]row{}, live...), rate, absent), want: 429, writes: 2},
		{name: "missing credential", rows: append(append([]row{}, withCounters...), absent), want: 401, writes: 2},
		{name: "credential load error", rows: append(append([]row{}, withCounters...), row{errFixture}), want: 503, writes: 2},
		{name: "wrong password", rows: withPassword, revoke: true, password: "wrong", want: 401, writes: 4},
		{name: "expiring session fails closed", rows: []row{{accountID}, joinedRow(nearIdle), absent, absent, {"synthetic"}}, move: time.Second, want: 401, writes: 2},
		{name: "expiring proof fails closed", rows: withPassword, revoke: true, move: 4 * time.Minute, want: 403, writes: 2},
		{name: "session counter write error", rows: withPassword, failExec: 3, want: 503, writes: 3},
		{name: "account counter write error", rows: withPassword, failExec: 4, want: 503, writes: 4},
		{name: "activity write error", rows: withPassword, active: true, failExec: 5, want: 503, writes: 5},
		{name: "proof write error", rows: withPassword, failExec: 5, want: 503, writes: 5},
	} {
		t.Run(tc.name, func(t *testing.T) {
			tx := &script{rows: append([]row{}, tc.rows...), failExec: tc.failExec}
			h, router := setup(t, tx)
			now := testTime
			h.config.Clock = func() time.Time { return now }
			h.matches = func(digest, password string) bool {
				now = now.Add(tc.move)
				return digest == password
			}
			headers := sessionHeaders(s)
			path := "/session/management-proof"
			if tc.revoke {
				path = "/session/revoke-others"
				headers["X-Management-Proof"] = proof.Proof
			}
			if tc.active {
				headers["Learner-Activity"] = "interactive"
			}
			if tc.header != "" {
				headers[tc.header] = tc.value
			}
			body := confirmBody
			if tc.password != "" {
				body = strings.ReplaceAll(body, "synthetic", tc.password)
			}
			reply := doRequest(t, router, path, body, tc.want, headers)
			if tc.want == 401 {
				code := "session_required"
				if tc.password != "" {
					code = "invalid_credentials"
				}
				if !strings.Contains(reply.Body.String(), code) {
					t.Fatalf("incorrect unauthorized response: %s", reply.Body)
				}
			}
			if tc.want == 200 {
				var result api.ManagementProof
				if err := json.Unmarshal(reply.Body.Bytes(), &result); err != nil {
					t.Fatal(err)
				}
				if result.Proof == proof.Proof || result.Scope != "account-security" || !result.ExpiresAt.Equal(testTime.Add(5*time.Minute)) {
					t.Fatalf("incorrect replacement proof: %+v", result)
				}
			}
			if tx.execs != tc.writes || len(tx.rows) != 0 || (tx.commits == 1) != (tc.want < 500) {
				t.Fatalf("incorrect transaction outcome: %+v", tx)
			}
		})
	}
}

func TestRequestRejections(t *testing.T) {
	s := sampleSession()
	tests := []struct {
		path, body    string
		withSession   bool
		header, value string
		want          int
	}{
		{"/login", loginBody, false, "Origin", "https://foreign.example", 403},
		{"/login", loginBody, false, "X-Access-Request", "invalid", 403},
		{"/login", loginBody, false, "Content-Type", "text/plain", 400},
		{"/login", `{"email":"e@example.test"}`, false, "", "", 400},
		{"/login", `{"email":"e@example.test","password":"one","password":"two"}`, false, "", "", 400},
		{"/login", `{"email":"e@example.test","password":"test"} {}`, false, "", "", 400},
		{"/login", `{"email":"e@example.test","password":"test","proof":"test"}`, false, "", "", 400},
		{"/login", `{"email":"e@example.test","password":"` + strings.Repeat("x", 1025) + `"}`, false, "", "", 400},
		{"/login", loginBody + strings.Repeat(" ", 16385), false, "", "", 413},
		{"/login", `{"email":"notemail","password":"test"}`, false, "", "", 400},
		{"/login", `{"email":"<e@example.test>","password":"test"}`, false, "", "", 400},
		{"/login", `{"email":"","password":"test"}`, false, "", "", 400},
		{"/login", `{"email":"e @example.test","password":"test"}`, false, "", "", 400},
		{"/login", `{"email":"e@example.test","password":"one","trustDevice":null}`, false, "", "", 400},
		{"/session", "", false, "Learner-Activity", "automatic", 401},
		{"/session", "", false, "", "", 401},
		{"/session", "", false, "Cookie", cookieName + "=" + strings.Repeat("!", 43), 401},
		{"/session/activity", "", false, "", "", 400},
		{"/session/activity", "", true, "Origin", "", 403},
		{"/session/activity", "{}", true, "", "", 400},
		{"/session/activity", "", true, "X-Context-Version", "9223372036854775808", 409},
		{"/session/activity", "", true, "X-Context-Version", "0", 400},
		{"/session/activity", "", true, "X-Context-Version", "01", 400},
		{"/session/activity", "", true, "X-Context-Version", "1a", 400},
		{"/session/activity", "", true, "X-Context-Version", "a", 400},
		{"/session/activity", "", true, "Cookie", "", 401},
		{"/session/logout", "", true, "Origin", "null", 403},
		{"/session/logout", "", true, "X-Access-Request", "invalid", 403},
		{"/session/logout", "{}", true, "", "", 400},
		{"/session/logout", "", true, "Cookie", "", 204},
		{"/session/management-proof", confirmBody, true, "Origin", "https://foreign.example", 403},
		{"/session/management-proof", confirmBody, true, "Learner-Activity", "automatic", 400},
		{"/session/management-proof", confirmBody, true, "X-Context-Version", "01", 400},
		{"/session/management-proof", `{}`, true, "", "", 400},
		{"/session/management-proof", confirmBody, true, "Cookie", "", 401},
		{"/session/management-proof", confirmBody + strings.Repeat(" ", 16385), true, "", "", 413},
	}
	for i, tc := range tests {
		tx := &script{failBegin: true}
		_, router := setup(t, tx)
		headers := map[string]string{}
		if tc.withSession {
			headers = sessionHeaders(s)
		}
		if tc.header != "" {
			headers[tc.header] = tc.value
		}
		t.Logf("case %d", i)
		doRequest(t, router, tc.path, tc.body, tc.want, headers)
	}
	h, router := setup(t, &script{failBegin: true})
	h.config.ClientIP = func(*http.Request) netip.Addr { return netip.Addr{} }
	doRequest(t, router, "/login", loginBody, 400, nil)
}

func TestPeerAndTransactionFailures(t *testing.T) {
	if ip := directPeer(&http.Request{RemoteAddr: "2001:db8::1"}); ip.String() != "2001:db8::1" {
		t.Fatalf("direct address = %s", ip)
	}
	for _, tx := range []*script{
		{failBegin: true},
		{failCommit: true, rows: []row{absent, absent, {accountID, "individual"}, {"synthetic", profileID}}},
	} {
		_, router := setup(t, tx)
		doRequest(t, router, "/login", loginBody, 503, nil)
		if tx.failCommit && tx.rollbacks != 1 {
			t.Fatal("commit failure did not release transaction")
		}
	}
	_, router := setup(t, &script{})
	router.POST("/api/v1/access/fault", func(*echo.Context) error { return errFixture })
	doRequest(t, router, "/fault", "", 503, nil)
}

func TestPasswordAndAddressBoundaries(t *testing.T) {
	for _, tc := range []struct {
		password string
		valid    bool
	}{
		{"ø", true}, {strings.Repeat("💡", 256), true}, {strings.Repeat("ż", 257), false},
		{strings.Repeat("💡", 257), false}, {string([]byte{0xff}), false},
	} {
		if validPassword(tc.password) != tc.valid {
			t.Errorf("incorrect validation for %d bytes", len(tc.password))
		}
	}
	for _, tc := range []struct{ raw, expected string }{
		{"   LEARNER@EXAMPLE.TEST   ", "learner@example.test"},
		{"\tone@example.test", ""}, {"€@example.test", ""}, {"qa@example.invalid", ""},
		{strings.Repeat("x", 255) + "@example.test", ""}, {strings.Repeat("x", 65) + "@example.test", ""},
	} {
		email, ok := normalizeEmail(tc.raw)
		if email != tc.expected || ok != (tc.expected != "") {
			t.Errorf("normalizeEmail gave %q, %t for %q", email, ok, tc.raw)
		}
	}
}

type failedReader struct{}

func (failedReader) Read([]byte) (int, error) {
	return 0, errFixture
}

func TestStreamedBodyBoundaries(t *testing.T) {
	for _, tc := range []struct {
		reader io.Reader
		want   int
	}{
		{strings.NewReader(loginBody + strings.Repeat(" ", 16385)), 413},
		{failedReader{}, 400},
	} {
		_, router := setup(t, &script{failBegin: true})
		req := httptest.NewRequest(http.MethodPost, "/api/v1/access/login", nil)
		req.Header.Set("Origin", "https://local.example")
		req.Header.Set("X-Access-Request", "same-origin")
		req.Header.Set("Content-Type", "application/json")
		req.ContentLength = -1
		req.Body = io.NopCloser(tc.reader)
		reply := httptest.NewRecorder()
		router.ServeHTTP(reply, req)
		if reply.Code != tc.want || !strings.Contains(reply.Body.String(), "invalid_request") {
			t.Fatalf("streamed request returned %d %s, expected %d", reply.Code, reply.Body, tc.want)
		}
	}
}
