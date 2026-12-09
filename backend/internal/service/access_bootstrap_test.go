package service

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/zocimek/pudelkowo/backend/internal/identity"
	"github.com/zocimek/pudelkowo/backend/internal/testmail"
)

func qaCheckout(t *testing.T) string {
	t.Helper()
	root := t.TempDir()
	if err := os.MkdirAll(filepath.Join(root, ".ai", "qa"), 0o700); err != nil {
		t.Fatal(err)
	}
	return root
}

func TestOpenAccountRoutes(t *testing.T) {
	pool, err := pgxpool.New(t.Context(), testDatabase)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()

	for _, test := range []struct {
		name      string
		checkout  string
		origin    string
		digest    string
		hashError error
		wantError string
	}{
		{name: "QA mailbox and mounted handlers", checkout: qaCheckout(t), origin: qaOrigin, digest: "fixture-digest"},
		{name: "invalid QA mailbox", checkout: t.TempDir(), origin: qaOrigin, digest: "fixture-digest", wantError: "mailbox unavailable"},
		{name: "invalid identity configuration", checkout: qaCheckout(t), origin: "invalid://origin", digest: "fixture-digest", wantError: "invalid QA identity configuration"},
		{name: "failed dummy digest", checkout: qaCheckout(t), origin: qaOrigin, hashError: errors.New("secret"), wantError: "password timing control"},
		{name: "invalid session configuration", checkout: qaCheckout(t), origin: qaOrigin, wantError: "dummy digest"},
	} {
		t.Run(test.name, func(t *testing.T) {
			hash := func(string) (string, error) { return test.digest, test.hashError }
			routes, closeMailbox, err := openAccountRoutes(pool, accessSettings{origin: test.origin, checkout: test.checkout}, hash)
			if test.wantError != "" {
				if err == nil || !strings.Contains(err.Error(), test.wantError) || strings.Contains(err.Error(), "secret") ||
					routes != nil || closeMailbox != nil {
					t.Fatalf("unexpected failed startup: %v", err)
				}
				return
			}
			if err != nil || routes == nil || closeMailbox == nil {
				t.Fatalf("could not initialize access routes: %v", err)
			}
			closeMailbox()
		})
	}
}

func TestQADeliveryPreservesSpoolContentsAndRetry(t *testing.T) {
	checkout := qaCheckout(t)
	spool, err := testmail.Open(checkout)
	if err != nil {
		t.Fatal(err)
	}
	defer spool.Close()
	deliver := qaDelivery(spool)
	message := identity.MailMessage{
		To: "learner@classroom.test", Subject: "Activation", Body: "Synthetic proof link",
	}
	if err := deliver("qa-delivery-1", message); err != nil {
		t.Fatal(err)
	}
	if err := deliver("qa-delivery-1", message); err != nil {
		t.Fatal("identical retry failed:", err)
	}
	message.Subject = "Changed activation"
	if err := deliver("qa-delivery-1", message); !errors.Is(err, testmail.ErrDeliveryConflict) {
		t.Fatalf("want conflict for changed message: %v", err)
	}
	mailbox := filepath.Join(checkout, ".ai", "qa", "test-mail")
	files, err := os.ReadDir(mailbox)
	if err != nil || len(files) != 1 {
		t.Fatal("want one completed test delivery:", err)
	}
	raw, err := os.ReadFile(filepath.Join(mailbox, files[0].Name()))
	if err != nil {
		t.Fatal(err)
	}
	var saved testmail.Message
	if err := json.Unmarshal(raw, &saved); err != nil {
		t.Fatal(err)
	}
	if saved != (testmail.Message{To: "learner@classroom.test", Subject: "Activation", Body: "Synthetic proof link"}) {
		t.Fatal("mail contents did not survive the adapter and retry")
	}
}
