//go:build integration

package integration_test

import (
	"context"
	"errors"
	"net/http"
	"os"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/testcontainers/testcontainers-go"
	"github.com/testcontainers/testcontainers-go/modules/postgres"

	"github.com/zocimek/pudelkowo/backend/internal/dbmeta"
	"github.com/zocimek/pudelkowo/backend/internal/migration"
)

const (
	contraction  int64 = 20261208000300
	irreversible int64 = 20261208000400
)

func TestReleaseCompatibilityMatrix(t *testing.T) {
	ctx, cancel := context.WithTimeout(t.Context(), 3*time.Minute)
	defer cancel()

	container, err := postgres.Run(ctx, postgresImage, postgres.WithDatabase(fixtureDB),
		postgres.WithUsername(fixtureUser), postgres.WithPassword(fixturePassword), postgres.BasicWaitStrategies())
	testcontainers.CleanupContainer(t, container)
	requireOK(t, "start release rehearsal PostgreSQL", err)
	dsn, err := container.ConnectionString(ctx, "sslmode=disable")
	requireOK(t, "resolve rehearsal database", err)
	admin, err := pgx.Connect(ctx, dsn)
	requireOK(t, "connect for rehearsal bootstrap", err)
	t.Cleanup(func() { _ = admin.Close(context.Background()) })
	var version string
	requireOK(t, "read PostgreSQL version", admin.QueryRow(ctx, "SHOW server_version_num").Scan(&version))
	if version != "180007" {
		t.Fatalf("PostgreSQL server version = %s, want 180007", version)
	}
	provisionRehearsal(t, ctx, admin)
	runtimeDSN := migrationURL(t, dsn, runtimeUser, runtimePassword, "release-reader")
	migratorDSN := migrationURL(t, dsn, rehearsalMigrator, rehearsalPassword, "release-operator")
	config, err := pgx.ParseConfig(migratorDSN)
	requireOK(t, "parse rehearsal migrator connection", err)
	reader, err := pgx.Connect(ctx, runtimeDSN)
	requireOK(t, "connect as rehearsal runtime login", err)
	t.Cleanup(func() { _ = reader.Close(context.Background()) })

	previousBundle := previousRehearsalBundle(t)
	previousBin, previousOperator := buildRehearsalRelease(t, ctx, "previous", previousBundle)
	bundle := rehearsalBundle(t)
	requireOK(t, "add published A/B fixture stream", os.CopyFS(bundle, os.DirFS("../db/testdata/migrations")))
	requireOK(t, "add actual contraction C", os.CopyFS(bundle, os.DirFS("../db/testdata/contraction")))
	transitionBin, transitionOperator := buildRehearsalRelease(t, ctx, "transition", bundle)
	successorBin, _ := buildRehearsalRelease(t, ctx, "successor", bundle)

	assertProcess(t, runRehearsalOperator(ctx, previousOperator, migratorDSN, fixture), "")
	seedRehearsalA(t, ctx, admin)
	previous := startRehearsalService(t, ctx, previousBin, runtimeDSN)
	transition := startRehearsalService(t, ctx, transitionBin, runtimeDSN)
	successor := startRehearsalService(t, ctx, successorBin, runtimeDSN)

	historyA := []int64{0, initial, fixture}
	historyB := []int64{0, initial, fixture, expansion}
	historyC := []int64{0, initial, fixture, expansion, contraction}
	historyD := []int64{0, initial, fixture, expansion, contraction, irreversible}
	const annotation = "annotation introduced at B"
	knownAnnotation := new(annotation)
	check := func(label string, history []int64, generation int32, valueColumn string, knownAnnotation *string, statuses [3]int) {
		t.Helper()
		assertReleaseBoundary(t, ctx, admin, reader, history, generation, valueColumn, knownAnnotation)
		for index, probe := range []*serviceProbe{previous, transition, successor} {
			probe.expectStatus(t, ctx, "/livez", http.StatusOK)
			probe.expectStatus(t, ctx, "/readyz", statuses[index])
		}
		for index, binary := range []string{previousBin, transitionBin, successorBin} {
			if statuses[index] != http.StatusOK {
				continue
			}
			value := originalSentinel
			if index == 1 {
				value = *knownAnnotation
			}
			assertRehearsalSentinel(t, ctx, binary, runtimeDSN, value)
		}
		t.Logf("%s generation=%d history=%v previous/transition/successor readiness=%v; catalog and original rows verified, ready binaries returned typed known answers",
			label, generation, history, statuses)
	}
	atA := [3]int{200, 503, 503}
	atB := [3]int{200, 200, 503}
	atC := [3]int{503, 200, 200}
	atD := [3]int{503, 503, 503}
	check("A", historyA, 1, "value", nil, atA)
	assertProcess(t, readRehearsalSentinel(ctx, transitionBin, runtimeDSN), "SQLSTATE 42703")
	assertProcess(t, readRehearsalSentinel(ctx, successorBin, runtimeDSN), "SQLSTATE 42703")

	up := func(target int64) {
		t.Helper()
		assertProcess(t, runRehearsalOperator(ctx, transitionOperator, migratorDSN, target), "")
	}
	exec := func(statement string) {
		t.Helper()
		_, err := admin.Exec(ctx, statement)
		requireOK(t, "prepare release fixture or fault injection", err)
	}
	setAnnotation := func() {
		t.Helper()
		var absent bool
		requireOK(t, "read unpopulated expansion field", reader.QueryRow(ctx,
			"SELECT annotation IS NULL FROM rehearsal.sentinel WHERE id = 7").Scan(&absent))
		if !absent {
			t.Fatal("new nullable annotation unexpectedly has a value")
		}
		_, err := admin.Exec(ctx, "UPDATE rehearsal.sentinel SET annotation = $1 WHERE id = 7", annotation)
		requireOK(t, "seed known expansion annotation", err)
	}
	down := func(target int64) {
		t.Helper()
		requireOK(t, "reverse fixture using the locked rehearsal operator", migration.RehearseDown(ctx, *config, os.DirFS(bundle), migration.Revision(target)))
	}

	up(expansion)
	setAnnotation()
	assertProcess(t, runRehearsalOperator(ctx, previousOperator, migratorDSN, fixture), "unknown revisions [20261208000200]")
	check("A→B and rejected stale operator", historyB, 1, "value", knownAnnotation, atB)

	down(fixture)
	check("B→A", historyA, 1, "value", nil, atA)
	up(expansion)
	setAnnotation()
	check("A→B again", historyB, 1, "value", knownAnnotation, atB)

	exec(`CREATE FUNCTION public.reject_contraction_history() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.version_id = 20261208000300 AND
       (SELECT generation FROM pudelkowo.schema_compatibility) = 2 AND
       EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = 'rehearsal.sentinel'::regclass
               AND attname = 'retained_value' AND NOT attisdropped) THEN
        RAISE EXCEPTION 'injected failure after contraction and marker change' USING ERRCODE = 'P0041';
    END IF;
    RETURN NEW;
END
$$;
CREATE TRIGGER reject_contraction_history BEFORE INSERT ON pudelkowo.goose_db_version
FOR EACH ROW EXECUTE FUNCTION public.reject_contraction_history()`)
	assertProcess(t, runRehearsalOperator(ctx, transitionOperator, migratorDSN, contraction),
		"apply migrations for revision 20261208000300: PostgreSQL SQLSTATE P0041")
	exec("DROP TRIGGER reject_contraction_history ON pudelkowo.goose_db_version; DROP FUNCTION public.reject_contraction_history()")
	check("failed B→C", historyB, 1, "value", knownAnnotation, atB)

	up(contraction)
	check("B→C", historyC, 2, "retained_value", knownAnnotation, atC)
	assertProcess(t, readRehearsalSentinel(ctx, previousBin, runtimeDSN), "SQLSTATE 42703")
	down(expansion)
	check("C→B", historyB, 1, "value", knownAnnotation, atB)
	up(contraction)
	check("B→C again", historyC, 2, "retained_value", knownAnnotation, atC)

	irreversibleBundle := t.TempDir()
	requireOK(t, "copy the tested release stream", os.CopyFS(irreversibleBundle, os.DirFS(bundle)))
	requireOK(t, "append separate irreversible fixture", os.CopyFS(irreversibleBundle, os.DirFS("../db/testdata/irreversible")))
	assertProcess(t, <-startOperator(t, ctx, migratorDSN, irreversibleBundle, irreversible), "")
	check("C→irreversible fixture", historyD, 3, "archived_value", knownAnnotation, atD)
	downErr := migration.RehearseDown(ctx, *config, os.DirFS(irreversibleBundle), migration.Revision(contraction))
	var pgError *pgconn.PgError
	if !errors.As(downErr, &pgError) || pgError.Code != "P0001" || !strings.Contains(pgError.Message, "irreversible rehearsal migration") {
		t.Fatalf("irreversible Down returned %v, want explicit refusal", downErr)
	}
	check("refused irreversible Down", historyD, 3, "archived_value", knownAnnotation, atD)
}

func assertReleaseBoundary(t *testing.T, ctx context.Context, admin, reader *pgx.Conn, history []int64,
	generation int32, valueColumn string, annotation *string,
) {
	t.Helper()
	assertHistoryAndObjects(t, ctx, admin, history, true)
	gotGeneration, revision, err := dbmeta.ReadCompatibility(ctx, reader)
	requireOK(t, "read generation and revision as runtime", err)
	if gotGeneration != generation || revision == nil || *revision != history[len(history)-1] {
		t.Fatalf("generation=%d revision=%v, want generation %d at history tip %d", gotGeneration, revision, generation, history[len(history)-1])
	}
	var columns []string
	var primaryKey string
	requireOK(t, "inspect physical column definitions and key", admin.QueryRow(ctx, `
SELECT array_agg(column_name::text || ':' || data_type || ':' || is_nullable ORDER BY ordinal_position),
       (SELECT pg_get_constraintdef(oid) FROM pg_constraint
        WHERE conrelid = 'rehearsal.sentinel'::regclass AND contype = 'p')
FROM information_schema.columns WHERE table_schema = 'rehearsal' AND table_name = 'sentinel'`).Scan(&columns, &primaryKey))
	expected := []string{"id:integer:NO", valueColumn + ":text:NO"}
	if annotation != nil {
		expected = append(expected, "annotation:text:YES")
	}
	if !slices.Equal(columns, expected) || primaryKey != "PRIMARY KEY (id)" {
		t.Fatalf("fixture columns=%v key=%q, want %v and PRIMARY KEY (id)", columns, primaryKey, expected)
	}
	statement := "SELECT id::text || ':' || " + pgx.Identifier{valueColumn}.Sanitize() + " FROM rehearsal.sentinel ORDER BY id"
	rows, err := reader.Query(ctx, statement)
	requireOK(t, "query all retained rows as runtime", err)
	gotRows, err := pgx.CollectRows(rows, pgx.RowTo[string])
	requireOK(t, "collect retained rows", err)
	wantRows := []string{"7:" + originalSentinel, "12:second original row"}
	if !slices.Equal(gotRows, wantRows) {
		t.Fatalf("original fixture rows = %v, want %v", gotRows, wantRows)
	}
	if annotation != nil {
		var got string
		var secondNull bool
		requireOK(t, "inspect retained expansion values", reader.QueryRow(ctx, `
SELECT (SELECT annotation FROM rehearsal.sentinel WHERE id = 7),
       (SELECT annotation IS NULL FROM rehearsal.sentinel WHERE id = 12)`).Scan(&got, &secondNull))
		if got != *annotation || !secondNull {
			t.Fatalf("annotations = (%q, second row NULL=%t), want (%q, true)", got, secondNull, *annotation)
		}
	}
}
