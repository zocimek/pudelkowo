package identity

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

var errDatabase = errors.New("database fixture failure")

type sqlResult struct {
	contains string
	affected string
	account  string
	verified bool
	email    string
	err      error
}

type scriptedTx struct {
	pgx.Tx
	t           *testing.T
	results     []sqlResult
	commits     int
	rolledBack  bool
	commitError error
}

func (tx *scriptedTx) next(sql string) sqlResult {
	tx.t.Helper()
	if len(tx.results) == 0 {
		tx.t.Fatal("unexpected database operation")
	}
	result := tx.results[0]
	tx.results = tx.results[1:]
	if !strings.Contains(sql, result.contains) {
		tx.t.Fatalf("expected operation containing %q, got %s", result.contains, sql)
	}
	return result
}

func (tx *scriptedTx) Exec(_ context.Context, sql string, _ ...any) (pgconn.CommandTag, error) {
	result := tx.next(sql)
	return pgconn.NewCommandTag(result.affected), result.err
}

func (tx *scriptedTx) QueryRow(_ context.Context, sql string, _ ...any) pgx.Row {
	return scriptedRow{tx.next(sql)}
}

func (tx *scriptedTx) Commit(context.Context) error {
	tx.commits++
	return tx.commitError
}

func (tx *scriptedTx) Rollback(context.Context) error {
	if tx.commits == 0 {
		tx.rolledBack = true
		return nil
	}
	return pgx.ErrTxClosed
}

type scriptedRow struct{ result sqlResult }

func (row scriptedRow) Scan(dest ...any) error {
	if row.result.err != nil {
		return row.result.err
	}
	*(dest[0].(*string)) = row.result.account
	switch next := dest[1].(type) {
	case *bool:
		*next = row.result.verified
	case *string:
		*next = row.result.email
	}
	return nil
}

type scriptedDB struct {
	*scriptedTx
	beginError error
}

func (db scriptedDB) Begin(context.Context) (pgx.Tx, error) {
	return db.scriptedTx, db.beginError
}

func assertTransaction(t *testing.T, tx *scriptedTx, commit bool) {
	t.Helper()
	if len(tx.results) != 0 || (tx.commits == 1) != commit || tx.commits > 1 {
		t.Fatalf("transaction has %d unhandled steps and %d commits", len(tx.results), tx.commits)
	}
}

func TestIssueTransaction(t *testing.T) {
	t.Parallel()
	attempt := sqlResult{contains: "pudelkowo.access_attempts", affected: "INSERT 0 1"}
	denied := sqlResult{contains: "pudelkowo.access_attempts", affected: "INSERT 0 0"}
	failedLimit := sqlResult{contains: "pudelkowo.access_attempts", err: errDatabase}
	addAccount := sqlResult{contains: "ON CONFLICT (normalized_email)"}
	lock := sqlResult{contains: "FOR UPDATE", account: "pending"}
	lockVerified := sqlResult{contains: "FOR UPDATE", account: "verified", verified: true}
	lockMissing := sqlResult{contains: "FOR UPDATE", err: pgx.ErrNoRows}
	insert := sqlResult{contains: "INSERT INTO pudelkowo.email_challenges"}
	for _, tc := range []struct {
		name        string
		reason      purpose
		results     []sqlResult
		wantSend    bool
		wantError   error
		beginError  error
		commitError error
	}{
		{name: "dead pool", reason: enrollment, wantError: errDatabase, beginError: errDatabase},
		{name: "client denied", reason: enrollment, results: []sqlResult{denied}},
		{name: "client limit fails", reason: enrollment, results: []sqlResult{failedLimit}, wantError: errDatabase},
		{name: "address denied", reason: enrollment, results: []sqlResult{attempt, denied}},
		{name: "address limit fails", reason: enrollment, results: []sqlResult{attempt, failedLimit}, wantError: errDatabase},
		{name: "account setup fails", reason: enrollment, results: []sqlResult{attempt, attempt, {contains: addAccount.contains, err: errDatabase}}, wantError: errDatabase},
		{name: "already enrolled", reason: enrollment, results: []sqlResult{attempt, attempt, addAccount, lockVerified}},
		{name: "unknown reset", reason: passwordReset, results: []sqlResult{attempt, attempt, lockMissing}},
		{name: "pending enrollment reset", reason: passwordReset, results: []sqlResult{attempt, attempt, lock}},
		{name: "lock failed", reason: passwordReset, results: []sqlResult{attempt, attempt, {contains: lock.contains, err: errDatabase}}, wantError: errDatabase},
		{name: "challenge insert fails", reason: enrollment, results: []sqlResult{attempt, attempt, addAccount, lock, {contains: insert.contains, err: errDatabase}}, wantError: errDatabase},
		{name: "commit failed", reason: enrollment, results: []sqlResult{attempt, attempt, addAccount, lock, insert}, wantError: errDatabase, commitError: errDatabase},
		{name: "enrollment issued", reason: enrollment, results: []sqlResult{attempt, attempt, addAccount, lock, insert}, wantSend: true},
		{name: "reset issued", reason: passwordReset, results: []sqlResult{attempt, attempt, lockVerified, insert}, wantSend: true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			tx := &scriptedTx{t: t, results: tc.results, commitError: tc.commitError}
			store := postgresStore{db: scriptedDB{tx, tc.beginError}, config: Config{AddressLimit: 1, ClientLimit: 1, LimitWindow: time.Minute}}
			send, err := store.issue(t.Context(), tc.reason, "learner@example.test", "192.0.2.1", [32]byte{1})
			if send != tc.wantSend || !errors.Is(err, tc.wantError) {
				t.Fatalf("send = %t, error = %v", send, err)
			}
			assertTransaction(t, tx, tc.wantError == nil || tc.commitError != nil)
			if tc.wantError != nil && tc.beginError == nil && tc.commitError == nil && !tx.rolledBack {
				t.Fatal("issue failure did not roll back")
			}
		})
	}
}

func TestCompleteTransaction(t *testing.T) {
	t.Parallel()
	attempt := sqlResult{contains: "pudelkowo.access_attempts", affected: "INSERT 0 1"}
	lock := sqlResult{contains: "FOR UPDATE", account: "matching account", email: "learner@example.test"}
	consume := sqlResult{contains: "WHERE token_digest = $1 AND account_id", affected: "UPDATE 1"}
	activate := sqlResult{contains: "INSERT INTO pudelkowo.profiles", affected: "INSERT 0 1"}
	reset := sqlResult{contains: "UPDATE pudelkowo.sessions", affected: "SELECT 1"}
	invalidate := sqlResult{contains: "WHERE account_id = $1::uuid AND purpose", affected: "UPDATE 1"}
	for _, tc := range []struct {
		name               string
		reason             purpose
		results            []sqlResult
		password           string
		wantError          error
		transactionStarted bool
	}{
		{"limit store unavailable", passwordReset, []sqlResult{{contains: attempt.contains, err: errDatabase}}, testPassword, errDatabase, false},
		{"throttled", passwordReset, []sqlResult{{contains: attempt.contains, affected: "INSERT 0 0"}}, testPassword, errThrottled, false},
		{"no matching proof or account", passwordReset, []sqlResult{attempt, {contains: lock.contains, err: pgx.ErrNoRows}}, testPassword, errChallenge, true},
		{"account lookup fails", passwordReset, []sqlResult{attempt, {contains: lock.contains, err: errDatabase}}, testPassword, errDatabase, true},
		{"not a QA address", passwordReset, []sqlResult{attempt, {contains: lock.contains, email: "learner@example.invalid"}}, testPassword, errChallenge, true},
		{"not normalized", passwordReset, []sqlResult{attempt, {contains: lock.contains, email: "Learner@example.test"}}, testPassword, errChallenge, true},
		{"consume fails", passwordReset, []sqlResult{attempt, lock, {contains: consume.contains, err: errDatabase}}, testPassword, errDatabase, true},
		{"consume lost race", passwordReset, []sqlResult{attempt, lock, {contains: consume.contains, affected: "UPDATE 0"}}, testPassword, errChallenge, true},
		{"hash fails", passwordReset, []sqlResult{attempt, lock, consume}, "", nil, true},
		{"profile write fails", enrollment, []sqlResult{attempt, lock, consume, {contains: activate.contains, err: errDatabase}}, testPassword, errDatabase, true},
		{"reset write fails", passwordReset, []sqlResult{attempt, lock, consume, {contains: reset.contains, err: errDatabase}}, testPassword, errDatabase, true},
		{"reset missing credential", passwordReset, []sqlResult{attempt, lock, consume, {contains: reset.contains, affected: "SELECT 0"}}, testPassword, errChallenge, true},
		{"invalidating other proofs fails", passwordReset, []sqlResult{attempt, lock, consume, reset, {contains: invalidate.contains, err: errDatabase}}, testPassword, errDatabase, true},
		{"activation commits", enrollment, []sqlResult{attempt, lock, consume, activate, invalidate}, testPassword, nil, true},
		{"reset commits", passwordReset, []sqlResult{attempt, lock, consume, reset, invalidate}, testPassword, nil, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			tx := &scriptedTx{t: t, results: tc.results}
			store := postgresStore{db: scriptedDB{scriptedTx: tx}, config: Config{ClientLimit: 1, LimitWindow: time.Minute}}
			err := store.complete(t.Context(), tc.reason, "192.0.2.1", [32]byte{1}, tc.password)
			if tc.password == "" {
				if err == nil {
					t.Fatal("invalid password was stored")
				}
			} else if !errors.Is(err, tc.wantError) {
				t.Fatalf("completion error = %v, want %v", err, tc.wantError)
			}
			assertTransaction(t, tx, err == nil)
			if tx.rolledBack != (tc.transactionStarted && err != nil) {
				t.Fatal("completion did not preserve transaction boundaries")
			}
		})
	}
}
