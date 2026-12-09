// Package passwordcredential creates and verifies stored password digests.
package passwordcredential

import (
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"errors"
	"strings"
	"unicode/utf8"
)

// MaxBytes bounds password input without truncating it.
const MaxBytes = 1024

// ValidInput reports whether an existing credential can be presented for verification.
func ValidInput(password string) bool {
	return len(password) > 0 && len(password) <= MaxBytes && utf8.ValidString(password) && utf8.RuneCountInString(password) <= 256
}

const (
	prefix     = "pbkdf2-sha256$600000$"
	iterations = 600_000
	saltBytes  = 16
)

var errPassword = errors.New("invalid password length")

// Hash creates a salted PBKDF2-HMAC-SHA256 digest. The format identifies its work factor.
func Hash(password string) (string, error) {
	if !ValidInput(password) {
		return "", errPassword
	}
	var salt [saltBytes]byte
	rand.Read(salt[:])
	return prefix + hex.EncodeToString(salt[:]) + "$" + hex.EncodeToString(derive(password, salt[:])), nil
}

// Matches verifies a supported digest without using an untrusted work factor.
func Matches(digest, password string) bool {
	if !ValidInput(password) || !strings.HasPrefix(digest, prefix) ||
		len(digest) != len(prefix)+2*saltBytes+1+2*sha256.Size {
		return false
	}
	saltText, keyText, found := strings.Cut(digest[len(prefix):], "$")
	if !found || len(saltText) != 2*saltBytes {
		return false
	}
	salt, err := hex.DecodeString(saltText)
	if err != nil {
		return false
	}
	key, err := hex.DecodeString(keyText)
	return err == nil && subtle.ConstantTimeCompare(key, derive(password, salt)) == 1
}

func derive(password string, salt []byte) []byte {
	// SHA-256 with a 32-byte output and the fixed iteration count is always valid.
	key, _ := pbkdf2.Key(sha256.New, password, salt, iterations, sha256.Size)
	return key
}
