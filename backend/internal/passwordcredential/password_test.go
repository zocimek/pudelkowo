package passwordcredential_test

import (
	"strings"
	"testing"

	"github.com/zocimek/pudelkowo/backend/internal/passwordcredential"
)

func TestHashUsesSaltAndPreservesPasswordBytes(t *testing.T) {
	password := strings.Repeat("🔑", 256)
	first, err := passwordcredential.Hash(password)
	if err != nil {
		t.Fatal(err)
	}
	second, err := passwordcredential.Hash(password)
	if err != nil {
		t.Fatal(err)
	}
	if first == second || strings.Contains(first, password) {
		t.Fatal("digest is not independently salted")
	}
	if !passwordcredential.Matches(first, password) || !passwordcredential.Matches(second, password) ||
		passwordcredential.Matches(first, strings.Repeat("🔑", 255)+"🔒") {
		t.Fatal("verification failed at full password length")
	}
	for _, invalid := range []string{"", password + "x", strings.Repeat("a", 257), string([]byte{0xff})} {
		if digest, err := passwordcredential.Hash(invalid); err == nil || digest != "" {
			t.Fatal("accepted out-of-bounds password")
		}
		if passwordcredential.Matches(first, invalid) {
			t.Fatal("matched out-of-bounds password")
		}
	}
}

func TestMatchesStoredDigest(t *testing.T) {
	const prefix = "pbkdf2-sha256$600000$"
	const salt = "000102030405060708090a0b0c0d0e0f"
	// Independently derived using Python hashlib.pbkdf2_hmac.
	const key = "c782714b0abb154ac1bc3952deca4a6206d60adb4f9a4a7c0c9bf9079533bec4"
	const password = "synthetic-password ñ"
	if !passwordcredential.Matches(prefix+salt+"$"+key, password) {
		t.Fatal("stored reference digest was rejected")
	}
	for _, malformed := range []string{
		"",
		"pbkdf2-sha256$999999$" + salt + "$" + key,
		prefix + salt + "$" + key[1:],
		prefix + salt + "x" + key,
		prefix + salt[:2] + "$x" + salt[3:] + "$" + key,
		prefix + "x" + salt[1:] + "$" + key,
		prefix + salt + "$x" + key[1:],
	} {
		if passwordcredential.Matches(malformed, password) {
			t.Fatal("matched a malformed digest")
		}
	}
}
