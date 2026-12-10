package service

import (
	"strings"
	"testing"
	"time"
)

func qaValues(t *testing.T) map[string]string {
	t.Helper()
	return map[string]string{
		"DATABASE_URL": testDatabase, "HTTP_ADDR": "127.0.0.1:0",
		"PUDELKOWO_QA_ACCOUNTS": "1", "PUDELKOWO_QA_LIFELINE": "1",
		"PUDELKOWO_QA_ORIGIN": qaOrigin, "PUDELKOWO_QA_CHECKOUT": t.TempDir(),
	}
}

func TestQASessionIdleOverrideIsReadOnlyInSupervisedAccountQA(t *testing.T) {
	const name = "PUDELKOWO_QA_SESSION_IDLE_SECONDS"
	for _, tc := range []struct {
		name, value string
		mutate      func(map[string]string)
		want        time.Duration
		wantError   bool
	}{
		{"absent keeps the default", "", nil, 0, false},
		{"accepted", "120", nil, 2 * time.Minute, false},
		{"lower bound", "60", nil, time.Minute, false},
		{"upper bound", "1800", nil, 30 * time.Minute, false},
		{"below range", "59", nil, 0, true},
		{"above range", "1801", nil, 0, true},
		{"not an integer", "1.5", nil, 0, true},
		{"signed", "+120", nil, 0, true},
		{"empty", " ", nil, 0, true},
		{"account QA disabled", "120", func(v map[string]string) { v["PUDELKOWO_QA_ACCOUNTS"] = "0" }, 0, true},
		{"account QA absent", "120", func(v map[string]string) {
			delete(v, "PUDELKOWO_QA_ACCOUNTS")
		}, 0, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			values := qaValues(t)
			if tc.value != "" {
				values[name] = tc.value
			}
			if tc.mutate != nil {
				tc.mutate(values)
			}
			config, err := readSettings(settingsEnv(values))
			if tc.wantError {
				if err == nil || !strings.HasPrefix(err.Error(), name+" ") {
					t.Fatalf("want %s diagnostic, got %v", name, err)
				}
				return
			}
			if err != nil || config.access.untrustedIdle != tc.want {
				t.Fatalf("untrustedIdle = %v, %v; want %v", config.access.untrustedIdle, err, tc.want)
			}
		})
	}
}
