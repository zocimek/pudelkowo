//go:build integration

package integration_test

import (
	"errors"
	"io/fs"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/zocimek/pudelkowo/backend/db"
	"github.com/zocimek/pudelkowo/backend/internal/dbmeta"
	"github.com/zocimek/pudelkowo/backend/internal/migration"
)

const profilePreferencesRevision = 20261209000300

func migratePreferenceFixture(t *testing.T, f *accessSessionFixture, revision migration.Revision) {
	t.Helper()
	dsn := migrationURL(t, f.admin.Config().ConnString(), rehearsalMigrator, rehearsalPassword, "preferences-migrator")
	operator, err := pgx.ParseConfig(dsn)
	requireOK(t, "parse migrator settings", err)
	files, err := fs.Sub(db.Files, "migrations")
	requireOK(t, "load production migrations", err)
	requireOK(t, "apply production migration", migration.Up(f.ctx, *operator, files, revision))
}

func TestProfilePreferencesBackwardCompatibleMigration(t *testing.T) {
	f := newAccessSessionFixture(t)
	const client = "192.0.2.33"
	const email = "individual@preferences-upgrade.test"
	account, profile := f.account(t, email)
	login := f.login(t, client, email, false, false, nil)
	migratePreferenceFixture(t, f, migration.Revision(familyAccountSecurity))
	before := f.request("/session", "", client, login, nil)
	accessSessionStatus(t, before, 200, "")
	times := f.times(t, login)

	migratePreferenceFixture(t, f, migration.Revision(profilePreferencesRevision))
	migratePreferenceFixture(t, f, migration.Revision(profilePreferencesRevision))
	generation, revision, err := dbmeta.ReadCompatibility(f.ctx, f.pool)
	requireOK(t, "read compatibility", err)
	if generation != 1 || revision == nil || *revision != profilePreferencesRevision {
		t.Fatalf("unexpected generation or revision: %d %v", generation, revision)
	}

	after := f.request("/session", "", client, login, nil)
	accessSessionStatus(t, after, 200, "")
	if before.Body.String() != after.Body.String() || f.times(t, login) != times || after.Header().Get("Set-Cookie") != "" {
		t.Fatal("migration changed existing access context or idle state")
	}
	var rowCount int
	requireOK(t, "inspect preference defaults", f.pool.QueryRow(f.ctx, "SELECT count(*) FROM pudelkowo.profile_preferences").Scan(&rowCount))
	if rowCount != 0 {
		t.Fatalf("migration initialized %d existing preferences", rowCount)
	}

	otherAccount, _ := f.account(t, "another@preferences-upgrade.test")
	const insert = "INSERT INTO pudelkowo.profile_preferences (account_id, profile_id, locale) VALUES ($1, $2, $3)"
	reject := func(code, statement string, args ...any) {
		t.Helper()
		_, err := f.pool.Exec(f.ctx, statement, args...)
		var failure *pgconn.PgError
		if !errors.As(err, &failure) || failure.Code != code {
			t.Fatalf("got %v, want SQLSTATE %s", err, code)
		}
	}
	reject("23503", insert, otherAccount, profile, "pl")
	reject("23514", insert, account, profile, "de")
	reject("23502", insert, account, profile, nil)
	_, err = f.pool.Exec(f.ctx, insert, account, profile, "pl")
	requireOK(t, "store a preference as the runtime role", err)
	reject("23505", insert, account, profile, "en")
	reject("42501", "UPDATE pudelkowo.profile_preferences SET account_id = $1", otherAccount)
	reject("42501", "UPDATE pudelkowo.profile_preferences SET profile_id = $1", uuid.New())
	reject("42501", "DELETE FROM pudelkowo.profile_preferences")

	fresh := f.login(t, client, email, false, false, login)
	if fresh.Session.AccountId != account || fresh.Session.ProfileId == nil || *fresh.Session.ProfileId != profile {
		t.Fatalf("previous individual access could not reopen the profile: %+v", fresh.Session)
	}
	var locale string
	requireOK(t, "read persisted locale after login", f.pool.QueryRow(f.ctx,
		"SELECT locale FROM pudelkowo.profile_preferences WHERE account_id = $1 AND profile_id = $2", account, profile).Scan(&locale))
	if locale != "pl" {
		t.Fatalf("unexpected retained locale %q", locale)
	}
}
