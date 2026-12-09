package accesssession

import (
	"encoding/json"
	"strings"
	"testing"
	"time"

	api "github.com/zocimek/pudelkowo/backend/internal/individualaccess/generated"
)

const expiryHeader = "Session-Expires-At"

func expiryLogin(t *testing.T, trusted bool) (*script, string, api.LoginResult) {
	t.Helper()
	tx := &script{rows: []row{absent, absent, {accountID, "individual"}, {"synthetic", profileID}}}
	h, router := setup(t, tx)
	if trusted {
		h.config.TrustedIdle, h.config.TrustedLifetime = time.Hour, 24*time.Hour
	}
	body := loginBody[:len(loginBody)-1] + `,"trustDevice":` + map[bool]string{true: "true", false: "false"}[trusted] + `,"requestManagementProof":false}`
	reply := doRequest(t, router, "/login", body, 200, nil)
	var result api.LoginResult
	if err := json.Unmarshal(reply.Body.Bytes(), &result); err != nil {
		t.Fatal(err)
	}
	return tx, reply.Header().Get(expiryHeader), result
}

func TestLoginAdvertisesEffectiveDeadline(t *testing.T) {
	for _, tc := range []struct {
		name    string
		trusted bool
		want    time.Time
	}{
		{"untrusted idle", false, testTime.Add(30 * time.Minute)},
		{"trusted idle", true, testTime.Add(time.Hour)},
	} {
		t.Run(tc.name, func(t *testing.T) {
			_, header, result := expiryLogin(t, tc.trusted)
			if header != tc.want.Format(time.RFC3339) {
				t.Fatalf("Session-Expires-At = %q, want %q", header, tc.want.Format(time.RFC3339))
			}
			if result.Session.TrustedDevice != tc.trusted || result.Session.ContextVersion != "1" {
				t.Fatalf("response body changed: %+v", result)
			}
		})
	}
}

func TestDiscoveryAdvertisesEffectiveDeadline(t *testing.T) {
	idleFirst := sampleSession()
	absoluteFirst := sampleSession()
	absoluteFirst.expires = testTime.Add(10 * time.Minute)
	trusted := sampleSession()
	trusted.trusted, trusted.expires = true, testTime.Add(24*time.Hour)
	subSecond := sampleSession()
	subSecond.lastActivity = testTime.Add(-time.Minute + 900*time.Millisecond)
	for _, tc := range []struct {
		name string
		s    session
		idle time.Duration
		want time.Time
	}{
		{"idle earlier", idleFirst, 0, idleFirst.lastActivity.Add(30 * time.Minute)},
		{"absolute earlier", absoluteFirst, 0, absoluteFirst.expires},
		{"trusted idle", trusted, 2 * time.Hour, trusted.lastActivity.Add(2 * time.Hour)},
		{"never later than the true deadline", subSecond, 0, testTime.Add(29 * time.Minute)},
	} {
		t.Run(tc.name, func(t *testing.T) {
			tx := &script{rows: []row{joinedRow(tc.s)}}
			h, router := setup(t, tx)
			if tc.idle > 0 {
				h.config.TrustedIdle, h.config.TrustedLifetime = tc.idle, 24*time.Hour
			}
			reply := doRequest(t, router, "/session", "", 200, sessionHeaders(tc.s))
			if got := reply.Header().Get(expiryHeader); got != tc.want.UTC().Format(time.RFC3339) {
				t.Fatalf("Session-Expires-At = %q, want %q", got, tc.want.UTC().Format(time.RFC3339))
			}
			if tx.execs != 0 {
				t.Fatal("discovery wrote state")
			}
			if strings.Contains(reply.Body.String(), "expires") || strings.Contains(reply.Body.String(), "Expires") {
				t.Fatalf("deadline leaked into the body: %s", reply.Body)
			}
		})
	}
}

func TestDiscoveryDeadlineMovesOnlyWithAcceptedActivity(t *testing.T) {
	s := sampleSession()
	discover := func(s session) string {
		tx := &script{rows: []row{joinedRow(s)}}
		_, router := setup(t, tx)
		return doRequest(t, router, "/session", "", 200, sessionHeaders(s)).Header().Get(expiryHeader)
	}
	first, again := discover(s), discover(s)
	if first != again {
		t.Fatalf("repeated discovery moved the deadline: %q then %q", first, again)
	}
	renewed := s
	renewed.lastActivity = testTime
	if later := discover(renewed); later == first || later != testTime.Add(30*time.Minute).Format(time.RFC3339) {
		t.Fatalf("deadline after activity = %q, previously %q", later, first)
	}
	capped := renewed
	capped.expires = testTime.Add(5 * time.Minute)
	if got := discover(capped); got != capped.expires.Format(time.RFC3339) {
		t.Fatalf("deadline passed the absolute expiry: %q", got)
	}
}

func TestSessionDeadlineAbsentOnFailures(t *testing.T) {
	s := sampleSession()
	for _, tc := range []struct {
		name string
		path string
		rows []row
		want int
	}{
		{"discovery unauthenticated", "/session", []row{absent}, 401},
		{"discovery expired", "/session", []row{joinedRow(func() session { e := s; e.lastActivity = testTime.Add(-time.Hour); return e }())}, 401},
		{"login rejected", "/login", []row{absent, absent, absent}, 401},
	} {
		t.Run(tc.name, func(t *testing.T) {
			tx := &script{rows: tc.rows}
			_, router := setup(t, tx)
			body := ""
			if tc.path == "/login" {
				body = loginBody
			}
			reply := doRequest(t, router, tc.path, body, tc.want, sessionHeaders(s))
			if got := reply.Header().Get(expiryHeader); got != "" {
				t.Fatalf("failure response carried Session-Expires-At %q", got)
			}
		})
	}
}
