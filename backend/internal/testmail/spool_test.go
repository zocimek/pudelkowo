package testmail

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const mailbox = ".ai/qa/test-mail"

func checkout(t *testing.T) string {
	t.Helper()
	path := t.TempDir()
	if err := os.MkdirAll(filepath.Join(path, ".ai", "qa"), 0o700); err != nil {
		t.Fatal(err)
	}
	return path
}

func openMailbox(t *testing.T, path string) *Spool {
	t.Helper()
	spool, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(spool.Close)
	return spool
}

func sample() Message {
	return Message{
		To:      "learner+enrollment@classroom.test",
		Subject: "Verify your QA account",
		Body:    "Open the verification link in the QA browser.",
	}
}

func TestMailbox(t *testing.T) {
	first := checkout(t)
	second := checkout(t)
	left := openMailbox(t, first)
	right := openMailbox(t, second)
	message := sample()
	if err := left.Deliver("enrollment-1", message); err != nil {
		t.Fatal(err)
	}
	const qaLink = "http://127.0.0.1:8080/#reset?fixture=reset&lang=pl"
	reset := Message{To: "learner@classroom.invalid", Subject: "Reset", Body: "Reset text\nŻółć\n" + qaLink}
	if err := right.Deliver("enrollment-1", reset); err != nil {
		t.Fatal(err)
	}

	for _, test := range []struct {
		checkout string
		want     Message
	}{
		{first, message},
		{second, reset},
	} {
		dir := filepath.Join(test.checkout, mailbox)
		assertMode(t, dir, 0o700)
		names := entries(t, dir)
		if len(names) != 1 || !strings.HasSuffix(names[0], ".json") ||
			strings.Contains(names[0], "learner") || strings.Contains(names[0], "enrollment") {
			t.Fatal("expected one opaque JSON filename")
		}
		file := filepath.Join(dir, names[0])
		assertMode(t, file, 0o600)
		assertMessage(t, file, test.want)
	}
	dir := filepath.Join(second, mailbox)
	data, err := os.ReadFile(filepath.Join(dir, onlyEntry(t, dir)))
	if err != nil || !bytes.Contains(data, []byte(qaLink)) {
		t.Fatal("expected the QA link to be directly copyable from the JSON")
	}
}

func TestConcurrentRetriesAcrossSpools(t *testing.T) {
	path := checkout(t)
	first := openMailbox(t, path)
	second := openMailbox(t, path)
	message := sample()

	results := make(chan error, 20)
	for i := range cap(results) {
		spool := []*Spool{first, second}[i%2]
		go func() { results <- spool.Deliver("same-delivery", message) }()
	}
	for range cap(results) {
		if err := <-results; err != nil {
			t.Fatal(err)
		}
	}

	dir := filepath.Join(path, mailbox)
	name := onlyEntry(t, dir)
	changed := message
	changed.Body = "Different challenge"
	if err := first.Deliver("same-delivery", changed); err != ErrDeliveryConflict {
		t.Fatalf("changed retry returned %v", err)
	}
	if onlyEntry(t, dir) != name {
		t.Fatal("retry replaced the published entry")
	}
	assertMessage(t, filepath.Join(dir, name), message)

	if err := second.Deliver("new-delivery", changed); err != nil {
		t.Fatal(err)
	}
	if got := len(entries(t, dir)); got != 2 {
		t.Fatalf("mail count = %d, want 2", got)
	}
}

func TestInvalidMessagesLeaveMailboxEmpty(t *testing.T) {
	path := checkout(t)
	spool := openMailbox(t, path)
	rejected := []string{
		"learner@example.com", "learner@classroom.test.example.com", "learner@test",
		"learner@classroom.test.", "learner@-classroom.test", "learner@classroom-.test",
		"learner@" + strings.Repeat("a", 64) + ".test",
		"QA <learner@classroom.test>", "learner@classroom.test\n",
		"learner@classroom.test,another@classroom.test", "learner..qa@classroom.test",
		"learner/qa@classroom.test", "..@classroom.test", "learner@[127.0.0.1]",
		strings.Repeat("a", 65) + "@classroom.test", maxAddress(57),
	}
	for i, recipient := range rejected {
		message := sample()
		message.To = recipient
		if err := spool.Deliver("delivery", message); err != ErrInvalidMessage {
			t.Errorf("recipient case %d returned %v", i, err)
		}
	}
	for _, id := range []string{"", strings.Repeat("a", 129)} {
		if err := spool.Deliver(id, sample()); err != ErrInvalidMessage {
			t.Errorf("invalid ID returned %v", err)
		}
	}
	for _, message := range []Message{
		{To: sample().To, Subject: "\xff"}, {To: sample().To, Body: "\xff"},
	} {
		if err := spool.Deliver("delivery", message); err != ErrInvalidMessage {
			t.Errorf("invalid UTF-8 returned %v", err)
		}
	}
	if len(entries(t, filepath.Join(path, mailbox))) != 0 {
		t.Fatal("invalid deliveries left files in the spool")
	}
}

func TestRecipientAndIDBoundaries(t *testing.T) {
	path := checkout(t)
	spool := openMailbox(t, path)
	message := sample()
	message.To = maxAddress(56)
	if len(message.To) != 254 {
		t.Fatal("expected a 254-byte fixture")
	}
	if err := spool.Deliver(strings.Repeat("a", 128), message); err != nil {
		t.Fatal(err)
	}
	message.To = "First.Last+QA@Sub.Classroom.TEST"
	if err := spool.Deliver("uppercase", message); err != nil {
		t.Fatal(err)
	}
}

func maxAddress(labelSize int) string {
	return strings.Repeat("a", 64) + "@" + strings.Repeat(strings.Repeat("b", 63)+".", 2) +
		strings.Repeat("c", labelSize) + ".test"
}

func TestOpenRefusesUnsafePaths(t *testing.T) {
	t.Run("missing checkout", func(t *testing.T) {
		expectUnavailable(t, filepath.Join(t.TempDir(), "missing"))
	})
	t.Run("missing QA directory", func(t *testing.T) {
		expectUnavailable(t, t.TempDir())
	})
	for _, path := range []string{".ai", ".ai/qa", mailbox} {
		t.Run("symlink "+path, func(t *testing.T) {
			base := checkout(t)
			target := t.TempDir()
			link := filepath.Join(base, path)
			if err := os.RemoveAll(link); err != nil {
				t.Fatal(err)
			}
			if err := os.Symlink(target, link); err != nil {
				t.Fatal(err)
			}
			expectUnavailable(t, base)
			if len(entries(t, target)) != 0 {
				t.Fatal("mailbox followed the symlink")
			}
		})
	}
	t.Run("internal mailbox symlink", func(t *testing.T) {
		base := checkout(t)
		if err := os.Mkdir(filepath.Join(base, "private"), 0o700); err != nil {
			t.Fatal(err)
		}
		if err := os.Symlink("../../private", filepath.Join(base, mailbox)); err != nil {
			t.Fatal(err)
		}
		expectUnavailable(t, base)
	})
	t.Run("writable parent", func(t *testing.T) {
		base := checkout(t)
		if err := os.Chmod(filepath.Join(base, ".ai/qa"), 0o770); err != nil {
			t.Fatal(err)
		}
		expectUnavailable(t, base)
	})
	t.Run("public mailbox", func(t *testing.T) {
		base := checkout(t)
		path := filepath.Join(base, mailbox)
		if err := os.Mkdir(path, 0o700); err != nil {
			t.Fatal(err)
		}
		if err := os.Chmod(path, 0o755); err != nil {
			t.Fatal(err)
		}
		expectUnavailable(t, base)
		assertMode(t, path, 0o755)
	})
	t.Run("file at mailbox path", func(t *testing.T) {
		base := checkout(t)
		path := filepath.Join(base, mailbox)
		if err := os.WriteFile(path, nil, 0o600); err != nil {
			t.Fatal(err)
		}
		expectUnavailable(t, base)
	})
}

func TestPermissionFailureAndRetry(t *testing.T) {
	path := checkout(t)
	parent := filepath.Join(path, ".ai/qa")
	if os.Geteuid() == 0 {
		t.Skip("permission errors require an unprivileged user")
	}
	if err := os.Chmod(parent, 0o500); err != nil {
		t.Fatal(err)
	}
	expectUnavailable(t, path)
	if err := os.Chmod(parent, 0o700); err != nil {
		t.Fatal(err)
	}
	spool := openMailbox(t, path)
	dir := filepath.Join(path, mailbox)
	if err := os.Chmod(dir, 0o500); err != nil {
		t.Fatal(err)
	}
	message := sample()
	if err := spool.Deliver("retry", message); err != ErrUnavailable {
		t.Fatalf("unwritable spool returned %v", err)
	}
	if len(entries(t, dir)) != 0 {
		t.Fatal("failed delivery left files")
	}
	if err := os.Chmod(dir, 0o700); err != nil {
		t.Fatal(err)
	}
	if err := spool.Deliver("retry", message); err != nil {
		t.Fatal(err)
	}
	assertMessage(t, filepath.Join(dir, onlyEntry(t, dir)), message)
}

func TestDamagedEntryNeverOverwritten(t *testing.T) {
	path := checkout(t)
	spool := openMailbox(t, path)
	dir := filepath.Join(path, mailbox)
	message := sample()
	if err := spool.Deliver("retry", message); err != nil {
		t.Fatal(err)
	}
	name := filepath.Join(dir, onlyEntry(t, dir))
	broken := []byte("{")
	if err := os.WriteFile(name, broken, 0o600); err != nil {
		t.Fatal(err)
	}
	if err := spool.Deliver("retry", message); err != ErrUnavailable {
		t.Fatalf("corrupted entry returned %v", err)
	}
	if err := os.Chmod(name, 0o644); err != nil {
		t.Fatal(err)
	}
	if err := spool.Deliver("retry", message); err != ErrUnavailable {
		t.Fatalf("non-private entry returned %v", err)
	}
	if os.Geteuid() != 0 {
		if err := os.Chmod(name, 0); err != nil {
			t.Fatal(err)
		}
		if err := spool.Deliver("retry", message); err != ErrUnavailable {
			t.Fatalf("unreadable entry returned %v", err)
		}
		if err := os.Chmod(name, 0o600); err != nil {
			t.Fatal(err)
		}
	}
	if data, err := os.ReadFile(name); err != nil || string(data) != string(broken) {
		t.Fatal("failed publication modified the damaged entry")
	}
	if err := os.Remove(name); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(name, 0o700); err != nil {
		t.Fatal(err)
	}
	if err := spool.Deliver("retry", message); err != ErrUnavailable {
		t.Fatalf("directory at destination returned %v", err)
	}
	if err := os.Remove(name); err != nil {
		t.Fatal(err)
	}
	if err := spool.Deliver("retry", message); err != nil {
		t.Fatal(err)
	}
	assertMessage(t, filepath.Join(dir, onlyEntry(t, dir)), message)
}

func TestWriteAndCloseFailuresLeaveNoStagedMessage(t *testing.T) {
	path := checkout(t)
	spool := openMailbox(t, path)
	dir := filepath.Join(path, mailbox)
	for _, writeFails := range []bool{false, true} {
		file, err := os.CreateTemp(dir, ".pending-")
		if err != nil {
			t.Fatal(err)
		}
		failing := &failingFile{File: file, writeFails: writeFails}
		if err := spool.stageAndPublish(failing, filepath.Base(file.Name()), "message.json", sample()); err != ErrUnavailable {
			t.Fatalf("failed stage returned %v", err)
		}
		if !failing.closed || len(entries(t, dir)) != 0 {
			t.Fatal("failed delivery did not close and remove its staged file")
		}
	}
	if err := spool.publish("missing-stage", "message.json", sample()); err != ErrUnavailable {
		t.Fatalf("failed publication returned %v", err)
	}
	if len(entries(t, dir)) != 0 {
		t.Fatal("failed publication left files")
	}
}

type failingFile struct {
	*os.File
	writeFails bool
	closed     bool
}

func (f *failingFile) Write(data []byte) (int, error) {
	if f.writeFails {
		if _, err := f.File.Write(data[:1]); err != nil {
			return 0, err
		}
		return 1, io.ErrShortWrite
	}
	return f.File.Write(data)
}

func (f *failingFile) Close() error {
	f.closed = true
	if err := f.File.Close(); err != nil {
		return err
	}
	if !f.writeFails {
		return errors.New("close failed")
	}
	return nil
}

func expectUnavailable(t *testing.T, path string) {
	t.Helper()
	spool, err := Open(path)
	if spool != nil {
		spool.Close()
	}
	if spool != nil || err != ErrUnavailable {
		t.Fatalf("unsafe path returned %v, want ErrUnavailable", err)
	}
}

func entries(t *testing.T, dir string) []string {
	t.Helper()
	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	names := make([]string, 0, len(entries))
	for _, entry := range entries {
		names = append(names, entry.Name())
	}
	return names
}

func onlyEntry(t *testing.T, dir string) string {
	t.Helper()
	names := entries(t, dir)
	if len(names) != 1 {
		t.Fatalf("mailbox has %d entries, want 1", len(names))
	}
	return names[0]
}

func assertMode(t *testing.T, path string, mode os.FileMode) {
	t.Helper()
	info, err := os.Stat(path)
	if err != nil {
		t.Fatal(err)
	}
	if info.Mode().Perm() != mode {
		t.Fatalf("mode = %o, want %o", info.Mode().Perm(), mode)
	}
}

func assertMessage(t *testing.T, path string, want Message) {
	t.Helper()
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	var got map[string]string
	if json.Unmarshal(data, &got) != nil || len(got) != 3 ||
		got["to"] != want.To || got["subject"] != want.Subject || got["body"] != want.Body {
		t.Fatal("mailbox entry differs from the submitted message")
	}
}
