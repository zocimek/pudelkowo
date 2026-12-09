package service

import (
	"errors"
	"net/netip"
	"net/url"
	"path/filepath"
)

type accessSettings struct {
	origin                 string
	checkout               string
	familyEnrollmentClosed bool
}

func readAccessSettings(lookup environment, socket netip.AddrPort, lifeline string) (accessSettings, error) {
	if value, ok := lookup("PUDELKOWO_QA_ACCOUNTS"); !ok || value == "0" {
		return accessSettings{}, nil
	} else if value != "1" {
		return accessSettings{}, errors.New("PUDELKOWO_QA_ACCOUNTS must be 0 or 1")
	}
	if lifeline != "1" || socket.Addr().String() != "127.0.0.1" {
		return accessSettings{}, errors.New("PUDELKOWO_QA_ACCOUNTS requires the supervised IPv4 loopback listener")
	}
	origin, _ := lookup("PUDELKOWO_QA_ORIGIN")
	parsed, err := url.Parse(origin)
	if err != nil || origin != "https://"+parsed.Host {
		return accessSettings{}, errors.New("PUDELKOWO_QA_ORIGIN must be the HTTPS IPv4 loopback origin with a port")
	}
	browser, err := netip.ParseAddrPort(parsed.Host)
	if err != nil || browser.Addr().String() != "127.0.0.1" || browser.Port() == 0 || browser.Port() == 443 ||
		origin != "https://"+browser.String() {
		return accessSettings{}, errors.New("PUDELKOWO_QA_ORIGIN must be the HTTPS IPv4 loopback origin with a non-default port")
	}
	checkout, _ := lookup("PUDELKOWO_QA_CHECKOUT")
	if !filepath.IsAbs(checkout) {
		return accessSettings{}, errors.New("PUDELKOWO_QA_CHECKOUT must be an absolute checkout path")
	}
	enrollment, set := lookup("PUDELKOWO_QA_FAMILY_ENROLLMENT")
	if set && enrollment != "0" && enrollment != "1" {
		return accessSettings{}, errors.New("PUDELKOWO_QA_FAMILY_ENROLLMENT must be 0 or 1")
	}
	return accessSettings{origin: origin, checkout: checkout, familyEnrollmentClosed: enrollment == "0"}, nil
}
