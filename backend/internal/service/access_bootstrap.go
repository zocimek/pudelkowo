package service

import (
	"errors"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/zocimek/pudelkowo/backend/internal/accesssession"
	"github.com/zocimek/pudelkowo/backend/internal/identity"
	"github.com/zocimek/pudelkowo/backend/internal/passwordcredential"
	"github.com/zocimek/pudelkowo/backend/internal/testmail"
)

// The generated non-strict interface is implemented by the promoted methods.
type enrollmentHandler = identity.Handler
type sessionHandler = accesssession.Handler

type accountRoutes struct {
	*enrollmentHandler
	*sessionHandler
}

func openAccountRoutes(pool *pgxpool.Pool, config accessSettings, hash func(string) (string, error)) (*accountRoutes, func(), error) {
	spool, err := testmail.Open(config.checkout)
	if err != nil {
		return nil, nil, err
	}
	handlers, err := newAccountRoutes(pool, config, hash, qaDelivery(spool))
	if err != nil {
		spool.Close()
		return nil, nil, err
	}
	return handlers, spool.Close, nil
}

func qaDelivery(spool *testmail.Spool) identity.DeliverFunc {
	return func(id string, message identity.MailMessage) error {
		return spool.Deliver(id, testmail.Message{To: message.To, Subject: message.Subject, Body: message.Body})
	}
}

func newAccountRoutes(pool *pgxpool.Pool, config accessSettings, hash func(string) (string, error), deliver identity.DeliverFunc) (*accountRoutes, error) {
	enrollment, err := identity.NewHandler(pool, identity.Config{
		QAEnabled: true, PublicBaseURL: config.origin, SyntheticFamilies: true,
		FamilyEnrollmentClosed: config.familyEnrollmentClosed,
	}, deliver)
	if err != nil {
		return nil, err
	}
	dummyDigest, err := hash("synthetic QA password timing control")
	if err != nil {
		return nil, errors.New("could not initialize the QA password timing control")
	}
	sessions, err := accesssession.New(pool, accesssession.Config{
		Origin:              config.origin,
		SyntheticFamilies:   true,
		DummyPasswordDigest: dummyDigest,
		NormalizeEmail:      identity.NormalizeEmail,
		// Finite synthetic QA limits for explicit trusted-device opt-in.
		TrustedIdle:     time.Hour,
		TrustedLifetime: 24 * time.Hour,
		QAEnabled:       true,
		QAUntrustedIdle: config.untrustedIdle,
	}, passwordcredential.Matches)
	if err != nil {
		return nil, err
	}
	return &accountRoutes{enrollmentHandler: enrollment, sessionHandler: sessions}, nil
}
