// Package identity serves the individual QA enrollment and password recovery flows.
package identity

import (
	"errors"
	"net/netip"
	"net/url"
	"path"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// Config enables synthetic QA identity and configures the public deployment URL.
// Zero rate settings select 3 requests per address and 20 per client per 15 minutes.
type Config struct {
	QAEnabled         bool
	SyntheticFamilies bool
	// FamilyEnrollmentClosed stops new family activation while preserving QA access for existing accounts.
	FamilyEnrollmentClosed bool
	PublicBaseURL          string
	AddressLimit           int
	ClientLimit            int
	LimitWindow            time.Duration
}

// MailMessage contains a private synthetic recipient and plain-text challenge link.
type MailMessage struct {
	To, Subject, Body string
}

// DeliverFunc publishes to a local QA mailbox. The adapter must be safe for
// concurrent calls and return promptly. Treat the message and delivery ID as private.
type DeliverFunc func(deliveryID string, message MailMessage) error

var errConfig = errors.New("invalid QA identity configuration")

// NewHandler constructs the identity subset of the generated Echo server interface.
// With QA disabled, every identity endpoint is closed and no dependencies are required.
func NewHandler(db *pgxpool.Pool, config Config, deliver DeliverFunc) (*Handler, error) {
	if !config.QAEnabled {
		return &Handler{}, nil
	}
	if db == nil || deliver == nil {
		return nil, errConfig
	}
	base, err := publicBase(config.PublicBaseURL)
	if err != nil {
		return nil, err
	}
	if config.AddressLimit == 0 {
		config.AddressLimit = 3
	}
	if config.ClientLimit == 0 {
		config.ClientLimit = 20
	}
	if config.LimitWindow == 0 {
		config.LimitWindow = 15 * time.Minute
	}
	if config.AddressLimit < 1 || config.AddressLimit > 100 ||
		config.ClientLimit < 1 || config.ClientLimit > 1000 ||
		config.LimitWindow < time.Second || config.LimitWindow > time.Hour {
		return nil, errConfig
	}
	return &Handler{
		base: base, deliver: deliver, retryAfter: config.LimitWindow, syntheticFamilies: config.SyntheticFamilies,
		store: postgresStore{db: db, config: config},
	}, nil
}

func publicBase(raw string) (*url.URL, error) {
	base, err := url.Parse(raw)
	if err != nil || base.Opaque != "" || base.User != nil || base.Hostname() == "" ||
		base.ForceQuery || base.RawQuery != "" || strings.Contains(raw, "#") ||
		base.RawPath != "" || strings.Contains(base.Path, "\\") {
		return nil, errConfig
	}
	switch base.Scheme {
	case "https":
	case "http":
		addr, _ := netip.ParseAddr(base.Hostname())
		if base.Hostname() != "localhost" && !addr.IsLoopback() {
			return nil, errConfig
		}
	default:
		return nil, errConfig
	}

	// Serialize the authority as a browser Origin does, including default ports.
	host := strings.ToLower(base.Hostname())
	if strings.Contains(host, ":") {
		addr, err := netip.ParseAddr(host)
		if err != nil || addr.Zone() != "" {
			return nil, errConfig
		}
		host = "[" + addr.String() + "]"
	} else if !hostName.MatchString(host) {
		return nil, errConfig
	}
	port := base.Port()
	if port != "" {
		number, err := strconv.ParseUint(port, 10, 16)
		if err != nil || number == 0 {
			return nil, errConfig
		}
		defaultPort := map[string]uint64{"http": 80, "https": 443}
		if number != defaultPort[base.Scheme] {
			host += ":" + strconv.FormatUint(number, 10)
		}
	}
	base.Host = host
	base.Path = strings.TrimSuffix(path.Clean("/"+base.Path), "/") + "/"
	return base, nil
}
