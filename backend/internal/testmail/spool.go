// Package testmail delivers synthetic messages to a checkout-local QA mailbox.
package testmail

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"os"
	"regexp"
	"strings"
	"unicode/utf8"
)

const spoolPath = ".ai/qa/test-mail"

var (
	// ErrInvalidMessage indicates an invalid delivery ID, recipient or message encoding.
	ErrInvalidMessage = errors.New("invalid test mail message")
	// ErrDeliveryConflict indicates that the delivery ID already holds a different message.
	ErrDeliveryConflict = errors.New("test mail delivery ID already used")
	// ErrUnavailable indicates that the private mailbox could not be opened or written.
	ErrUnavailable = errors.New("test mail mailbox unavailable")
)

var syntheticAddress = regexp.MustCompile(`(?i)^[a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:test|invalid)$`)

// Message holds a single synthetic recipient and plain-text content.
// The body may contain a QA challenge link. Keep it out of logs.
type Message struct {
	To      string `json:"to"`
	Subject string `json:"subject"`
	Body    string `json:"body"`
}

// Spool is a private local mailbox safe for concurrent deliveries.
type Spool struct {
	root *os.Root
}

// Open opens the ignored mailbox in an existing checkout. Call it only from
// explicit QA wiring, with a trusted checkout path and a local POSIX filesystem.
// The caller must close the spool after deliveries finish.
func Open(checkoutPath string) (*Spool, error) {
	checkout, err := os.OpenRoot(checkoutPath)
	if err != nil {
		return nil, ErrUnavailable
	}
	defer func() { _ = checkout.Close() }()

	for _, path := range []string{".ai", ".ai/qa"} {
		info, err := checkout.Lstat(path)
		if err != nil || !info.IsDir() || info.Mode().Perm()&0o022 != 0 {
			return nil, ErrUnavailable
		}
	}
	if err := checkout.Mkdir(spoolPath, 0o700); err != nil && !errors.Is(err, fs.ErrExist) {
		return nil, ErrUnavailable
	}
	root, err := checkout.OpenRoot(spoolPath)
	if err != nil {
		return nil, ErrUnavailable
	}
	info, err := checkout.Lstat(spoolPath)
	if err != nil || !info.IsDir() || info.Mode().Perm() != 0o700 {
		_ = root.Close()
		return nil, ErrUnavailable
	}
	return &Spool{root: root}, nil
}

// Close releases the mailbox directory handle.
func (s *Spool) Close() {
	_ = s.root.Close()
}

// Deliver atomically publishes a message. Reuse the same opaque delivery ID
// (1–128 bytes) and identical message when retrying. Use a new ID for a new
// challenge. Identical retries succeed while the original file is retained.
func (s *Spool) Deliver(id string, message Message) error {
	if id == "" || len(id) > 128 || !validRecipient(message.To) ||
		!utf8.ValidString(message.Subject) || !utf8.ValidString(message.Body) {
		return ErrInvalidMessage
	}

	digest := sha256.Sum256([]byte(id))
	destination := hex.EncodeToString(digest[:]) + ".json"
	staged := ".pending-" + rand.Text()
	file, err := s.root.OpenFile(staged, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o600)
	if err != nil {
		return ErrUnavailable
	}
	return s.stageAndPublish(file, staged, destination, message)
}

func (s *Spool) stageAndPublish(file io.WriteCloser, staged, destination string, message Message) error {
	defer func() { _ = s.root.Remove(staged) }()
	encoder := json.NewEncoder(file)
	encoder.SetEscapeHTML(false)
	err := encoder.Encode(message)
	if errors.Join(err, file.Close()) != nil {
		return ErrUnavailable
	}
	return s.publish(staged, destination, message)
}

func validRecipient(address string) bool {
	return len(address) <= 254 && syntheticAddress.MatchString(address) && strings.IndexByte(address, '@') <= 64
}

func (s *Spool) publish(staged, destination string, message Message) error {
	err := s.root.Link(staged, destination)
	if err == nil {
		return nil
	}
	if !errors.Is(err, fs.ErrExist) {
		return ErrUnavailable
	}
	info, err := s.root.Lstat(destination)
	if err != nil || !info.Mode().IsRegular() || info.Mode().Perm()&0o077 != 0 {
		return ErrUnavailable
	}
	data, err := s.root.ReadFile(destination)
	var existing Message
	if err != nil || json.Unmarshal(data, &existing) != nil {
		return ErrUnavailable
	}
	if existing != message {
		return ErrDeliveryConflict
	}
	return nil
}
