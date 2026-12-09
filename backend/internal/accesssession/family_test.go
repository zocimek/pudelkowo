package accesssession

import (
	"context"
	"encoding/json"
	"math"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/labstack/echo/v5"

	family "github.com/zocimek/pudelkowo/backend/internal/familyaccess/generated"
)

const familyCookie = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
const fixtureProof = "AQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
const familyLogin = `{"email":"family@classroom.test","password":"fixture-password"}`
const confirmationBody = `{"currentPassword":"fixture-password"}`
const profileBody = `{"profileId":"30000000-0000-4000-8000-000000000001"}`

func pickerSession(scope string) session {
	s := sampleSession()
	s.profile = uuid.Nil
	s.proofDigest = digest(fixtureProof)
	s.proofScope = &scope
	s.proofVersion = &s.version
	expires := testTime.Add(4 * time.Minute)
	s.proofExpires = &expires
	return s
}

func familyRows(s session) []row {
	values := joinedRow(s)
	values[2] = nil
	if s.profile != uuid.Nil {
		values[2] = &s.profile
	}
	return []row{{s.account, "family@classroom.test"}, {true}, append(values, s.alias)}
}

func familyHeaders(s session) map[string]string {
	return map[string]string{
		"Cookie":             cookieName + "=" + familyCookie,
		"X-Session-Instance": s.id.String(),
		"X-Context-Version":  s.privateContext(familyCookie).ContextVersion,
		"X-CSRF-Token":       s.csrf(familyCookie),
		"X-Management-Proof": fixtureProof,
		"Idempotency-Key":    profileID.String(),
	}
}

func familyRequest(t *testing.T, router *echo.Echo, method, path, body string, status int, code string, headers map[string]string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, "/api/v1/family-access"+path, strings.NewReader(body))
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
		t.Fatalf("%s %s returned %d %v %s, want %d", method, path, reply.Code, reply.Header(), reply.Body, status)
	}
	if code != "" {
		if strings.TrimSpace(reply.Body.String()) != `{"code":"`+code+`"}` || reply.Header().Get("Content-Type") != "application/problem+json" || reply.Header().Get("Set-Cookie") != "" {
			t.Fatalf("unexpected problem: %v %s", reply.Header(), reply.Body)
		}
	}
	return reply
}

func familyHandler(t *testing.T, db *script) (*Handler, *echo.Echo) {
	t.Helper()
	h, router := setup(t, db)
	h.config.SyntheticFamilies = true
	family.RegisterHandlers(router, hWithIdentity{Handler: h})
	return h, router
}

type unusedFamilyIdentity struct{ family.ServerInterface }

type hWithIdentity struct {
	unusedFamilyIdentity
	*Handler
}

func TestFamilyLogin(t *testing.T) {
	absent := row{pgx.ErrNoRows}
	known := []row{absent, absent, {accountID, "family"}}
	for _, tc := range []struct {
		name, body, code string
		status           int
		rows             []row
		disable          bool
	}{
		{name: "disabled", body: familyLogin, status: 404, code: "enrollment_closed", disable: true},
		{name: "invalid JSON", body: `{"trustDevice":null}`, status: 400, code: "invalid_request"},
		{name: "individual-only field", body: `{"requestManagementProof":true}`, status: 400, code: "invalid_request"},
		{name: "grant query failure", body: familyLogin, status: 503, code: "unavailable", rows: append(known, row{errFixture})},
		{name: "unknown email", body: familyLogin, status: 401, code: "invalid_credentials", rows: []row{absent, absent, absent}},
		{name: "no live grant", body: familyLogin, status: 401, code: "invalid_credentials", rows: append(known, row{false})},
		{name: "missing credential", body: familyLogin, status: 401, code: "invalid_credentials", rows: append(known, row{true}, absent)},
		{name: "credential query failure", body: familyLogin, status: 503, code: "unavailable", rows: append(known, row{true}, row{errFixture})},
		{name: "family manager signs in", body: familyLogin, status: 200, rows: append(known, row{true}, row{"fixture-password"})},
		{name: "individual signs in", body: familyLogin, status: 200, rows: []row{absent, absent, {accountID, "individual"}, {"fixture-password", profileID}}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			db := &script{rows: tc.rows}
			h, router := familyHandler(t, db)
			h.config.SyntheticFamilies = !tc.disable
			checks := 0
			matcher := h.matches
			h.matches = func(digest, password string) bool {
				checks++
				return matcher(digest, password)
			}
			reply := familyRequest(t, router, http.MethodPost, "/login", tc.body, tc.status, tc.code, nil)
			if (tc.status == 200 || tc.status == 401) && checks != 1 {
				t.Fatalf("login verified the credential %d times", checks)
			}
			if len(db.rows) != 0 {
				t.Fatal("login did not use expected database state")
			}
			if tc.status != 200 {
				if got := reply.Header().Get("Session-Expires-At"); got != "" {
					t.Fatalf("refused login advertised a deadline %q", got)
				}
				return
			}
			// Both account kinds carry the effective idle deadline the client uses
			// to conceal the view without waiting for another request.
			if got, want := reply.Header().Get("Session-Expires-At"), testTime.Add(30*time.Minute).Format(time.RFC3339); got != want {
				t.Fatalf("Session-Expires-At = %q, want %q", got, want)
			}
			if tc.name == "individual signs in" {
				var payload struct {
					AccountKind     string
					Session         struct{ ProfileId uuid.UUID }
					ManagementProof *family.PickerProof
				}
				if err := json.Unmarshal(reply.Body.Bytes(), &payload); err != nil {
					t.Fatal(err)
				}
				if payload.AccountKind != "individual" || payload.Session.ProfileId != profileID || payload.ManagementProof != nil {
					t.Fatal("unified login did not issue just the authorized individual context")
				}
				return
			}
			var result family.FamilySignInResult
			if err := json.Unmarshal(reply.Body.Bytes(), &result); err != nil {
				t.Fatal(err)
			}
			cookies := reply.Result().Cookies()
			if result.AccountKind != family.FamilySignInResultKind || result.Session.AccountId != accountID || result.Session.ContextVersion != "1" ||
				result.ManagementProof.Scope != family.ProfilePicker || result.ManagementProof.ExpiresAt != testTime.Add(5*time.Minute) ||
				!validSecret(result.ManagementProof.Proof) || len(cookies) != 1 || !cookies[0].HttpOnly ||
				db.lastArgs[2] != nil || db.lastArgs[9] != "profile-picker" {
				t.Fatal("family login did not issue an unselected session with a bounded picker proof")
			}
		})
	}
}

func TestFamilyDiscoveryAndAuthority(t *testing.T) {
	picker := pickerSession(pickerScope)
	selected := sampleSession()
	alias := "Wiewiórka"
	selected.alias = &alias
	for _, tc := range []struct {
		name, method, path, body, header, value, code string
		status                                        int
		rows                                          []row
		disabled                                      bool
	}{
		{name: "disabled", method: "GET", path: "/session", status: 404, code: "enrollment_closed", disabled: true},
		{name: "cookie missing", method: "GET", path: "/session", header: "Cookie", status: 401, code: "session_required"},
		{name: "wrong kind or missing cookie", method: "GET", path: "/session", rows: []row{{pgx.ErrNoRows}}, status: 401, code: "session_required"},
		{name: "account query failed", method: "GET", path: "/session", rows: []row{{errFixture}}, status: 503, code: "unavailable"},
		{name: "malformed stored mailbox", method: "GET", path: "/session", rows: []row{{accountID, "not-valid.test"}}, status: 401, code: "session_required"},
		{name: "grant withdrawn", method: "GET", path: "/session", rows: []row{{accountID, "family@classroom.test"}, {false}}, status: 401, code: "session_required"},
		{name: "grant read failed", method: "GET", path: "/session", rows: []row{{accountID, "family@classroom.test"}, {errFixture}}, status: 503, code: "unavailable"},
		{name: "session disappears", method: "GET", path: "/session", rows: []row{{accountID, "family@classroom.test"}, {true}, {pgx.ErrNoRows}}, status: 401, code: "session_required"},
		{name: "session read failed", method: "GET", path: "/session", rows: []row{{accountID, "family@classroom.test"}, {true}, {errFixture}}, status: 503, code: "unavailable"},
		{name: "unselected discovery", method: "GET", path: "/session", rows: familyRows(picker), status: 200},
		{name: "selected discovery", method: "GET", path: "/session", rows: familyRows(selected), status: 200},
		{name: "unknown activity marker", method: "GET", path: "/profiles", header: "Learner-Activity", value: "poll", status: 400, code: "invalid_request"},
		{name: "invalid version", method: "GET", path: "/profiles", header: "X-Context-Version", value: "01", status: 400, code: "invalid_request"},
		{name: "stale instance precedes proof", method: "GET", path: "/profiles", header: "X-Session-Instance", value: uuid.NewString(), rows: familyRows(picker), status: 409, code: "context_changed"},
		{name: "overflow version", method: "GET", path: "/profiles", header: "X-Context-Version", value: "9223372036854775808", rows: familyRows(picker), status: 409, code: "context_changed"},
		{name: "foreign origin", method: "POST", path: "/session/profile", body: profileBody, header: "Origin", value: "https://other.test", rows: familyRows(picker), status: 403, code: "csrf_rejected"},
		{name: "bad CSRF", method: "POST", path: "/session/profile", body: profileBody, header: "X-CSRF-Token", value: "-", rows: familyRows(picker), status: 403, code: "csrf_rejected"},
		{name: "proof malformed", method: "GET", path: "/profiles", header: "X-Management-Proof", value: "-", rows: familyRows(picker), status: 403, code: "proof_required"},
		{name: "wrong scope", method: "GET", path: "/profiles", rows: familyRows(pickerSession("account-security")), status: 403, code: "proof_required"},
		{name: "selected proof unusable", method: "POST", path: "/session/profile", body: profileBody, rows: familyRows(selected), status: 403, code: "proof_required"},
		{name: "list body rejected", method: "GET", path: "/profiles", body: "{}", status: 400, code: "invalid_request"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			db := &script{rows: tc.rows}
			h, router := familyHandler(t, db)
			h.config.SyntheticFamilies = !tc.disabled
			headers := familyHeaders(picker)
			if tc.header != "" {
				headers[tc.header] = tc.value
			}
			reply := familyRequest(t, router, tc.method, tc.path, tc.body, tc.status, tc.code, headers)
			if len(db.rows) != 0 || db.execs != 0 {
				t.Fatal("passive discovery or denial changed state")
			}
			// Only a successful discovery advertises the session's effective deadline.
			want := ""
			if tc.status == 200 {
				want = h.deadline(familyFixture(tc.name, picker, selected)).UTC().Truncate(time.Second).Format(time.RFC3339)
			}
			if got := reply.Header().Get("Session-Expires-At"); got != want {
				t.Fatalf("Session-Expires-At = %q, want %q", got, want)
			}
			if tc.status == 200 {
				var payload map[string]json.RawMessage
				if err := json.Unmarshal(reply.Body.Bytes(), &payload); err != nil {
					t.Fatal(err)
				}
				_, hasProfile := payload["activeProfile"]
				if hasProfile != (tc.name == "selected discovery") || payload["managementProof"] != nil || payload["profiles"] != nil {
					t.Fatalf("discovery disclosed more than the active context: %q", reply.Body.String())
				}
			}
		})
	}
}

func TestTouchedMirrorsTheStoredActivity(t *testing.T) {
	later := testTime.Add(time.Minute)
	for _, tc := range []struct {
		name   string
		stored time.Time
		active bool
		want   time.Time
	}{
		{"passive request keeps the stored time", testTime.Add(-time.Minute), false, testTime.Add(-time.Minute)},
		{"interactive request moves an earlier time to now", testTime.Add(-time.Minute), true, testTime},
		{"interactive request never moves a later time back", later, true, later},
	} {
		t.Run(tc.name, func(t *testing.T) {
			s := sampleSession()
			s.lastActivity = tc.stored
			if got := touched(s, tc.active, testTime).lastActivity; !got.Equal(tc.want) {
				t.Fatalf("lastActivity = %v, want %v", got, tc.want)
			}
		})
	}
}

// familyFixture names the session a discovery case returned.
func familyFixture(name string, picker, selected session) session {
	if name == "selected discovery" {
		return selected
	}
	return picker
}

func TestFamilyProfileMutations(t *testing.T) {
	picker := pickerSession(pickerScope)
	atLimit := picker
	atLimit.version = math.MaxInt64
	atLimit.proofVersion = &atLimit.version
	alias := "Żółw"
	for _, tc := range []struct {
		name, path, body, code    string
		status, failWrite, writes int
		extra                     []row
		active, overflow          bool
	}{
		{name: "missing selection", path: "/session/profile", body: `{}`, status: 400, code: "invalid_request"},
		{name: "wrong selection type", path: "/session/profile", body: `{"profileId":5}`, status: 400, code: "invalid_request"},
		{name: "selection version at limit", path: "/session/profile", body: profileBody, status: 409, code: "context_changed", overflow: true},
		{name: "unowned selection", path: "/session/profile", body: profileBody, status: 403, code: "profile_denied", extra: []row{{pgx.ErrNoRows}}},
		{name: "profile lookup failed", path: "/session/profile", body: profileBody, status: 503, code: "unavailable", extra: []row{{errFixture}}},
		{name: "selection write failed", path: "/session/profile", body: profileBody, status: 503, code: "unavailable", extra: []row{{&alias}}, failWrite: 1, writes: 1},
		{name: "selected", path: "/session/profile", body: profileBody, status: 200, extra: []row{{&alias}}, writes: 1},
		{name: "selected interactive", path: "/session/profile", body: profileBody, status: 200, extra: []row{{&alias}}, writes: 1, active: true},
		{name: "invalid alias JSON", path: "/profiles", body: `{"alias":7}`, status: 400, code: "invalid_request"},
		{name: "invalid alias", path: "/profiles", body: `{"alias":"  "}`, status: 400, code: "invalid_request"},
		{name: "create", path: "/profiles", body: `{"alias":" Żółw "}`, status: 200, extra: []row{{profileID, alias}}},
		{name: "create interactive", path: "/profiles", body: `{"alias":" Żółw "}`, status: 200, extra: []row{{profileID, alias}}, active: true, writes: 1},
		{name: "create activity write failed", path: "/profiles", body: `{"alias":" Żółw "}`, status: 503, code: "unavailable", extra: []row{{profileID, alias}}, active: true, failWrite: 1, writes: 1},
		{name: "create failed", path: "/profiles", body: `{"alias":" Żółw "}`, status: 503, code: "unavailable", extra: []row{{errFixture}}},
		{name: "replay is passive", path: "/profiles", body: `{"alias":" Żółw "}`, status: 200, extra: []row{{pgx.ErrNoRows}, {profileID, alias}}, active: true},
		{name: "replay query failed", path: "/profiles", body: `{"alias":" Żółw "}`, status: 503, code: "unavailable", extra: []row{{pgx.ErrNoRows}, {errFixture}}},
		{name: "key conflict", path: "/profiles", body: `{"alias":" Żółw "}`, status: 409, code: "idempotency_conflict", extra: []row{{pgx.ErrNoRows}, {profileID, "Wiewiórka"}}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			s := picker
			if tc.overflow {
				s = atLimit
			}
			db := &script{failExec: tc.failWrite}
			if tc.status != 400 {
				db.rows = append(familyRows(s), tc.extra...)
			}
			h, router := familyHandler(t, db)
			headers := familyHeaders(s)
			if tc.active {
				headers["Learner-Activity"] = "interactive"
			}
			reply := familyRequest(t, router, "POST", tc.path, tc.body, tc.status, tc.code, headers)
			// A selection is a new context, so it reports that context's deadline;
			// interactive selection counts as activity and moves it later.
			want := ""
			if tc.path == "/session/profile" && tc.status == 200 {
				selected := s
				if tc.active {
					selected.lastActivity = testTime
				}
				want = h.deadline(selected).UTC().Truncate(time.Second).Format(time.RFC3339)
			}
			if got := reply.Header().Get("Session-Expires-At"); got != want {
				t.Fatalf("Session-Expires-At = %q, want %q", got, want)
			}
			if len(db.rows) != 0 || db.execs != tc.writes || (db.commits == 1) != (tc.status < 500 && tc.status != 400) {
				t.Fatal("mutation did not preserve commit, activity or failure boundaries")
			}
			if tc.status == 200 && (!strings.Contains(reply.Body.String(), alias) || !strings.Contains(reply.Body.String(), profileID.String())) {
				t.Fatal("successful mutation did not return the owned alias and ID")
			}
		})
	}
}

func TestCanonicalAliasAndFamilyVersion(t *testing.T) {
	for _, tc := range []struct {
		raw, want string
		valid     bool
	}{
		{"  Żółw  ", "Żółw", true}, {" . ", ".", true}, {" 1 ", "1", true}, {"🧩", "🧩", true},
		{"a b", "a b", true}, {strings.Repeat("ż", 40), strings.Repeat("ż", 40), true},
		{strings.Repeat("ż", 40) + " ", "", false}, {"", "", false}, {"  ", "", false}, {"\u0301", "\u0301", false},
		{"a\u200d", "", false}, {"a\t", "", false}, {"a\u00a0", "", false}, {"a\u2028", "", false}, {string([]byte{0xff}), "", false},
	} {
		if alias, valid := canonicalAlias(tc.raw); alias != tc.want || valid != tc.valid {
			t.Errorf("canonicalAlias(%q) = %q, %t", tc.raw, alias, valid)
		}
	}
	for value, status := range map[string]int{"1": 0, "9223372036854775807": 0, "9223372036854775808": 409, "10000000000000000000": 409,
		"0": 400, "01": 400, "-1": 400, "01234567890123456789": 400, "1000000000000000000x": 400} {
		if result := validateFamilyVersion(value); result.status != status {
			t.Errorf("version %s gave %d", value, result.status)
		}
	}
}

type rosterRows struct {
	pgx.Rows
	aliases []family.AliasProfile
	err     error
}

func (r *rosterRows) Next() bool                    { return len(r.aliases) > 0 }
func (r *rosterRows) CommandTag() pgconn.CommandTag { return pgconn.NewCommandTag("SELECT 1") }
func (r *rosterRows) Close()                        {}
func (r *rosterRows) Err() error                    { return r.err }
func (r *rosterRows) Scan(dest ...any) error {
	profile := r.aliases[0]
	r.aliases = r.aliases[1:]
	return row{profile.ProfileId, profile.Alias}.Scan(dest...)
}

func TestFamilyRosterAndConfirmation(t *testing.T) {
	picker := pickerSession(pickerScope)
	t.Run("roster", func(t *testing.T) {
		for _, tc := range []struct {
			name, want        string
			rows              *rosterRows
			queryErr          error
			failWrite, status int
			active            bool
		}{
			{name: "empty", want: `{"profiles":[]}`, rows: &rosterRows{}, status: 200},
			{name: "owned alias", want: `{"profiles":[{"alias":"Żółw","profileId":"30000000-0000-4000-8000-000000000001"}]}`,
				rows: &rosterRows{aliases: []family.AliasProfile{{ProfileId: profileID, Alias: "Żółw"}}}, status: 200, active: true},
			{name: "query failure", queryErr: errFixture, status: 503},
			{name: "scan failure", rows: &rosterRows{err: errFixture}, status: 503},
			{name: "interactive write failure", rows: &rosterRows{}, status: 503, active: true, failWrite: 1},
		} {
			t.Run(tc.name, func(t *testing.T) {
				db := &script{rows: familyRows(picker), queryRows: tc.rows, queryError: tc.queryErr, failExec: tc.failWrite}
				_, router := familyHandler(t, db)
				headers := familyHeaders(picker)
				if tc.active {
					headers["Learner-Activity"] = "interactive"
				}
				code := ""
				if tc.status == 503 {
					code = "unavailable"
				}
				reply := familyRequest(t, router, "GET", "/profiles", "", tc.status, code, headers)
				if tc.status == 200 && strings.TrimSpace(reply.Body.String()) != tc.want {
					t.Fatalf("unexpected roster %s", reply.Body)
				}
			})
		}
	})
	t.Run("confirmation", func(t *testing.T) {
		none := row{pgx.ErrNoRows}
		for _, tc := range []struct {
			name, body, code   string
			status             int
			selected, overflow bool
			failWrite          int
			rows               []row
		}{
			{name: "malformed JSON", body: "{", status: 400, code: "invalid_request"},
			{name: "missing password", body: "{}", status: 400, code: "invalid_request"},
			{name: "version limit", body: confirmationBody, status: 409, code: "context_changed", selected: true, overflow: true},
			{name: "failed password preserves learner", body: confirmationBody, status: 401, code: "invalid_credentials", selected: true, rows: []row{none, none, {"wrong"}}},
			{name: "selected to picker", body: confirmationBody, status: 200, selected: true, rows: []row{none, none, {"fixture-password"}}},
			{name: "replace unselected proof", body: confirmationBody, status: 200, rows: []row{none, none, {"fixture-password"}}},
			{name: "proof update failure", body: confirmationBody, status: 503, code: "unavailable", rows: []row{none, none, {"fixture-password"}}, failWrite: 5},
		} {
			t.Run(tc.name, func(t *testing.T) {
				s := picker
				if tc.selected {
					s.profile = profileID
				}
				if tc.overflow {
					s.version = math.MaxInt64
				}
				db := &script{failExec: tc.failWrite}
				if tc.status != 400 {
					db.rows = append(familyRows(s), tc.rows...)
				}
				h, router := familyHandler(t, db)
				reply := familyRequest(t, router, "POST", "/session/picker-proof", tc.body, tc.status, tc.code, familyHeaders(s))
				// The confirmed picker is the context the shell binds next.
				want := ""
				if tc.status == 200 {
					want = h.deadline(s).UTC().Truncate(time.Second).Format(time.RFC3339)
				}
				if got := reply.Header().Get("Session-Expires-At"); got != want {
					t.Fatalf("Session-Expires-At = %q, want %q", got, want)
				}
				if tc.status == 200 {
					var result family.PickerAccess
					if err := json.Unmarshal(reply.Body.Bytes(), &result); err != nil {
						t.Fatal(err)
					}
					wantVersion := "1"
					if tc.selected {
						wantVersion = "2"
					}
					if result.Session.ContextVersion != wantVersion || result.ManagementProof.Proof == fixtureProof ||
						result.ManagementProof.ExpiresAt != testTime.Add(5*time.Minute) {
						t.Fatalf("incorrect picker transition: %v", result.Session)
					}
				}
			})
		}
	})
}

func TestLearnerTransaction(t *testing.T) {
	selected := sampleSession()
	picker := pickerSession(pickerScope)
	for _, tc := range []struct {
		name, origin, version, wireCookie string
		rows                              []row
		status                            int
		active, called                    bool
		body                              any
		failure                           bool
		failWrite                         int
	}{
		{name: "wrong origin", origin: "https://other.test", version: "1", wireCookie: familyCookie, status: 403},
		{name: "bad version", version: "0", wireCookie: familyCookie, status: 400},
		{name: "missing cookie", version: "1", status: 401},
		{name: "picker cannot access records", version: "1", wireCookie: familyCookie, rows: append([]row{{pgx.ErrNoRows}}, familyRows(picker)...), status: 401},
		{name: "individual read", version: "1", wireCookie: familyCookie, rows: []row{joinedRow(selected)}, status: 200, called: true, body: map[string]int{"locale": 1}},
		{name: "callback failure", version: "1", wireCookie: familyCookie, rows: []row{joinedRow(selected)}, status: 503, called: true, active: true, failure: true},
		{name: "touch failure", version: "1", wireCookie: familyCookie, rows: []row{joinedRow(selected)}, status: 503, called: true, active: true, failWrite: 1},
		{name: "interactive write", version: "1", wireCookie: familyCookie, rows: []row{joinedRow(selected)}, status: 204, called: true, active: true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			db := &script{rows: tc.rows, failExec: tc.failWrite}
			h, router := familyHandler(t, db)
			req := httptest.NewRequest("GET", "/api/v1/access/profile/example", nil)
			if tc.origin != "" {
				req.Header.Set("Origin", tc.origin)
			}
			if tc.wireCookie != "" {
				req.AddCookie(&http.Cookie{Name: cookieName, Value: tc.wireCookie})
			}
			reply := httptest.NewRecorder()
			called := false
			err := h.WithLearner(router.NewContext(req, reply), sampleID, tc.version, selected.csrf(familyCookie), tc.active,
				func(_ context.Context, _ pgx.Tx, account, profile uuid.UUID) (any, error) {
					called = true
					if account != accountID || profile != profileID {
						t.Fatal("callback received the wrong learner")
					}
					if tc.failure {
						return nil, errFixture
					}
					return tc.body, nil
				})
			if err != nil || reply.Code != tc.status || called != tc.called || (tc.failure && db.execs != 0) {
				t.Fatalf("learner operation: %d %v", reply.Code, err)
			}
		})
	}
}

func TestFamilyAccountSecurityTransitions(t *testing.T) {
	none := row{pgx.ErrNoRows}
	selected := sampleSession()
	limit := selected
	limit.version = math.MaxInt64
	for _, tc := range []struct {
		name                      string
		session                   session
		state                     []row
		failWrite, status, writes int
	}{
		{name: "selected to security", session: selected, state: append(familyRows(selected), none, none, row{"fixture-password"}), status: 200, writes: 5},
		{name: "version overflow", session: limit, state: familyRows(limit), status: 409},
		{name: "unsuccessful transition rolls back", session: selected, state: append(familyRows(selected), none, none, row{"fixture-password"}), status: 503, failWrite: 5, writes: 5},
		{name: "revoked grant", session: selected, state: []row{{accountID, "family@classroom.test"}, {false}}, status: 401},
	} {
		t.Run(tc.name, func(t *testing.T) {
			db := &script{rows: append([]row{none}, tc.state...), failExec: tc.failWrite}
			_, router := familyHandler(t, db)
			reply := doRequest(t, router, "/session/management-proof", confirmationBody, tc.status, familyHeaders(tc.session))
			if len(db.rows) != 0 || db.execs != tc.writes || (db.commits == 1) != (tc.status < 500) {
				t.Fatal("incorrect account-security transaction boundary")
			}
			if tc.status == 200 {
				var proof struct {
					Scope     string
					ExpiresAt time.Time
				}
				if err := json.Unmarshal(reply.Body.Bytes(), &proof); err != nil {
					t.Fatal(err)
				}
				if proof.Scope != "account-security" || proof.ExpiresAt != testTime.Add(5*time.Minute) ||
					db.lastArgs[1] != int64(2) || db.lastArgs[3] != "account-security" {
					t.Fatal("wrong security scope deadline or transition")
				}
			}
		})
	}
}
