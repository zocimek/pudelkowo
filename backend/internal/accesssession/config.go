package accesssession

import (
	"context"
	"errors"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	untrustedIdle     = 30 * time.Minute
	minQAIdle         = time.Minute
	untrustedLifetime = 8 * time.Hour
	maxTrustedLife    = 30 * 24 * time.Hour
	proofLifetime     = 5 * time.Minute
	signalInterval    = 5 * time.Minute
)

// Backoff limits admitted password attempts in a window, followed by a fixed cooldown.
// A zero value selects the defaults.
type Backoff struct {
	Attempts int
	Window   time.Duration
	Cooldown time.Duration
}

type Config struct {
	// SyntheticFamilies is set only by the supervised, checkout-owned QA service.
	SyntheticFamilies   bool
	Origin              string
	DummyPasswordDigest string
	Clock               func() time.Time
	// Supply identity.NormalizeEmail to share the address policy across access operations.
	NormalizeEmail func(raw string) (email string, ok bool)

	// QAEnabled marks the supervised loopback QA service. It alone permits QAUntrustedIdle.
	QAEnabled bool
	// QAUntrustedIdle shortens the untrusted idle window for live verification: a whole
	// number of seconds from one to thirty minutes, below the trusted idle.
	// Zero keeps the 30-minute default.
	QAUntrustedIdle time.Duration

	// Both values are zero when persistent sessions are disabled.
	TrustedIdle     time.Duration
	TrustedLifetime time.Duration

	LoginAccountBackoff        Backoff
	LoginClientBackoff         Backoff
	ConfirmationAccountBackoff Backoff
	ConfirmationSessionBackoff Backoff

	// Defaults to the direct peer. Behind a proxy, supply an extractor that
	// validates the proxy and its forwarding information.
	ClientIP func(*http.Request) netip.Addr
}

type Handler struct {
	db interface {
		BeginTx(context.Context, pgx.TxOptions) (pgx.Tx, error)
	}
	config  Config
	matches func(digest, password string) bool
}

func New(pool *pgxpool.Pool, config Config, matches func(digest, password string) bool) (*Handler, error) {
	if pool == nil || matches == nil || config.DummyPasswordDigest == "" {
		return nil, errors.New("access sessions require a pool, password matcher and dummy digest")
	}
	if !validOrigin(config.Origin) {
		return nil, errors.New("access session origin must be an HTTPS origin or an HTTP loopback origin")
	}
	if err := validateIdleOverride(config); err != nil {
		return nil, err
	}
	if config.TrustedIdle != 0 || config.TrustedLifetime != 0 {
		if config.TrustedIdle <= untrustedIdle || config.TrustedLifetime <= untrustedLifetime ||
			config.TrustedLifetime > maxTrustedLife || config.TrustedIdle > config.TrustedLifetime ||
			config.TrustedLifetime%time.Second != 0 {
			return nil, errors.New("trusted session limits must exceed untrusted limits, with idle no longer than lifetime and a whole-second lifetime of at most 30 days")
		}
	}
	for i, limit := range []*Backoff{
		&config.LoginAccountBackoff, &config.LoginClientBackoff,
		&config.ConfirmationAccountBackoff, &config.ConfirmationSessionBackoff,
	} {
		if *limit == (Backoff{}) {
			*limit = Backoff{Attempts: []int{5, 25, 5, 5}[i], Window: 5 * time.Minute, Cooldown: time.Minute}
		}
		if limit.Attempts < 1 || limit.Attempts > 1000 || limit.Window < time.Second ||
			limit.Window > time.Hour || limit.Cooldown < time.Second || limit.Cooldown > time.Hour {
			return nil, errors.New("password backoff requires 1–1000 attempts and a window and cooldown between one second and one hour")
		}
	}
	if config.Clock == nil {
		config.Clock = time.Now
	}
	if config.NormalizeEmail == nil {
		config.NormalizeEmail = normalizeEmail
	}
	if config.ClientIP == nil {
		config.ClientIP = directPeer
	}
	return &Handler{db: pool, config: config, matches: matches}, nil
}

func validateIdleOverride(config Config) error {
	idle := config.QAUntrustedIdle
	if idle == 0 {
		return nil
	}
	if !config.QAEnabled {
		return errors.New("an untrusted idle override is allowed only in QA mode")
	}
	if idle < minQAIdle || idle > untrustedIdle || idle%time.Second != 0 ||
		(config.TrustedIdle != 0 && idle >= config.TrustedIdle) {
		return errors.New("the QA untrusted idle must be a whole number of seconds from 60 to 1800 and below the trusted idle")
	}
	return nil
}

func validOrigin(origin string) bool {
	parsed, err := url.Parse(origin)
	if err != nil || parsed.Hostname() == "" || origin != parsed.Scheme+"://"+parsed.Host {
		return false
	}
	ip, _ := netip.ParseAddr(parsed.Hostname())
	return parsed.Scheme == "https" ||
		(parsed.Scheme == "http" && (parsed.Hostname() == "localhost" || ip.IsLoopback()))
}

func directPeer(req *http.Request) netip.Addr {
	host, _, err := net.SplitHostPort(req.RemoteAddr)
	if err != nil {
		host = req.RemoteAddr
	}
	ip, _ := netip.ParseAddr(host)
	return ip
}

func (h *Handler) now() time.Time {
	return h.config.Clock().UTC().Truncate(time.Microsecond)
}
