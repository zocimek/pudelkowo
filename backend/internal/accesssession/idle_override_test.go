package accesssession

import (
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

func TestUntrustedIdleOverrideSettings(t *testing.T) {
	for _, tc := range []struct {
		name   string
		change func(*Config)
		valid  bool
	}{
		{"accepted in QA mode", func(c *Config) { c.QAEnabled, c.QAUntrustedIdle = true, 2*time.Minute }, true},
		{"lower bound", func(c *Config) { c.QAEnabled, c.QAUntrustedIdle = true, time.Minute }, true},
		{"upper bound", func(c *Config) { c.QAEnabled, c.QAUntrustedIdle = true, 30*time.Minute }, true},
		{"rejected outside QA mode", func(c *Config) { c.QAUntrustedIdle = 2 * time.Minute }, false},
		{"below one minute", func(c *Config) { c.QAEnabled, c.QAUntrustedIdle = true, 59*time.Second }, false},
		{"above thirty minutes", func(c *Config) { c.QAEnabled, c.QAUntrustedIdle = true, 30*time.Minute+time.Second }, false},
		{"negative", func(c *Config) { c.QAEnabled, c.QAUntrustedIdle = true, -time.Minute }, false},
		{"fractional second", func(c *Config) { c.QAEnabled, c.QAUntrustedIdle = true, 90*time.Second+time.Millisecond }, false},
		{"below trusted idle", func(c *Config) {
			c.QAEnabled, c.QAUntrustedIdle = true, 2*time.Minute
			c.TrustedIdle, c.TrustedLifetime = time.Hour, 24*time.Hour
		}, true},
		{"QA mode without override", func(c *Config) { c.QAEnabled = true }, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			config := Config{Origin: "https://local.example", DummyPasswordDigest: "dummy"}
			tc.change(&config)
			_, err := New(new(pgxpool.Pool), config, func(string, string) bool { return false })
			if (err == nil) != tc.valid {
				t.Fatalf("New returned %v, want valid=%t", err, tc.valid)
			}
		})
	}
}

func TestUntrustedIdleOverrideControlsDeadlineAndLiveness(t *testing.T) {
	const window = 2 * time.Minute
	s := sampleSession()
	s.lastActivity = testTime
	s.expires = testTime.Add(8 * time.Hour)
	trusted := s
	trusted.trusted = true

	h, _ := setup(t, &script{})
	if h.deadline(s) != testTime.Add(30*time.Minute) {
		t.Fatalf("default deadline = %v", h.deadline(s))
	}
	h.config.QAEnabled, h.config.QAUntrustedIdle = true, window
	h.config.TrustedIdle, h.config.TrustedLifetime = time.Hour, 24*time.Hour

	if got := h.deadline(s); !got.Equal(testTime.Add(window)) {
		t.Fatalf("untrusted deadline = %v, want %v", got, testTime.Add(window))
	}
	if got := h.deadline(trusted); !got.Equal(testTime.Add(time.Hour)) {
		t.Fatalf("trusted deadline changed: %v", got)
	}
	for _, tc := range []struct {
		name string
		at   time.Duration
		want bool
	}{
		{"just before", window - time.Second, true},
		{"at the deadline", window, false},
		{"after the deadline", window + time.Second, false},
	} {
		if got := h.live(s, testTime.Add(tc.at)); got != tc.want {
			t.Fatalf("%s: live = %t, want %t", tc.name, got, tc.want)
		}
	}
	if !h.live(trusted, testTime.Add(10*window)) {
		t.Fatal("trusted session expired at the untrusted window")
	}
}

func TestLoginAdvertisesOverriddenDeadline(t *testing.T) {
	tx := &script{rows: []row{absent, absent, {accountID, "individual"}, {"synthetic", profileID}}}
	h, router := setup(t, tx)
	h.config.QAEnabled, h.config.QAUntrustedIdle = true, 90*time.Second
	reply := doRequest(t, router, "/login", loginBody[:len(loginBody)-1]+`,"trustDevice":false,"requestManagementProof":false}`, 200, nil)
	if got, want := reply.Header().Get(expiryHeader), testTime.Add(90*time.Second).Format(time.RFC3339); got != want {
		t.Fatalf("Session-Expires-At = %q, want %q", got, want)
	}
}

func TestUntrustedIdleOverrideMustStayBelowTrustedIdle(t *testing.T) {
	config := Config{QAEnabled: true, QAUntrustedIdle: 10 * time.Minute, TrustedIdle: 10 * time.Minute}
	if err := validateIdleOverride(config); err == nil {
		t.Fatal("override equal to the trusted idle was accepted")
	}
	config.TrustedIdle = 10*time.Minute + time.Second
	if err := validateIdleOverride(config); err != nil {
		t.Fatalf("override below the trusted idle rejected: %v", err)
	}
}
