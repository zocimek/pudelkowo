//go:build integration

package integration_test

import (
	"context"
	"crypto/sha256"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/testcontainers/testcontainers-go"
	containerexec "github.com/testcontainers/testcontainers-go/exec"
	"github.com/testcontainers/testcontainers-go/modules/postgres"
)

const (
	restoreSocket = "/var/run/postgresql"
	archiveDir    = "/tmp/pudelkowo-rehearsal-backup"
	archiveFile   = archiveDir + "/before-upgrade.dump"
)

type restoreDatabaseID struct {
	cluster string
	oid     uint32
}

type rehearsalBackup struct {
	source restoreDatabaseID
	data   []byte
	digest [sha256.Size]byte
}

type isolatedRestore struct {
	container *postgres.PostgresContainer
	cluster   string
	databases map[string]pristineDatabase
}

type pristineDatabase struct {
	id     restoreDatabaseID
	schema [sha256.Size]byte
}

func TestIsolatedPreUpgradeRestore(t *testing.T) {
	ctx, cancel := context.WithTimeout(t.Context(), 3*time.Minute)
	defer cancel()

	source, sourceDSN := startBackupCluster(t, ctx)
	sourceAdmin := connectForRestore(t, ctx, sourceDSN)
	provisionRehearsal(t, ctx, sourceAdmin)
	sourceRuntime := migrationURL(t, sourceDSN, runtimeUser, runtimePassword, "restore-source-reader")
	sourceMigrator := migrationURL(t, sourceDSN, rehearsalMigrator, rehearsalPassword, "restore-source-migrator")
	previousBin, previousOperator := buildRehearsalRelease(t, ctx, "previous", previousRehearsalBundle(t))
	bundleB := rehearsalBundle(t)
	requireOK(t, "add fixture upgrades to source release", os.CopyFS(bundleB, os.DirFS("../db/testdata/migrations")))
	_, nextOperator := buildRehearsalRelease(t, ctx, "transition", bundleB)

	assertProcess(t, runRehearsalOperator(ctx, previousOperator, sourceMigrator, fixture), "")
	seedRehearsalA(t, ctx, sourceAdmin)
	startRehearsalService(t, ctx, previousBin, sourceRuntime).waitForReady(t, ctx)
	assertRehearsalSentinel(t, ctx, previousBin, sourceRuntime, originalSentinel)
	var sourceID restoreDatabaseID
	requireOK(t, "read the source cluster identity through the fixture connection", sourceAdmin.QueryRow(ctx, identitySQL).
		Scan(&sourceID.cluster, &sourceID.oid))
	sourceSchema := restoreSchemaDigest(t, ctx, source, fixtureDB)
	sourceGrants := restoreDatabaseGrants(t, ctx, source, fixtureDB)
	backup := dumpRehearsalA(t, ctx, source, sourceID)

	assertProcess(t, runRehearsalOperator(ctx, nextOperator, sourceMigrator, expansion), "")
	const annotation = "introduced at B"
	_, err := sourceAdmin.Exec(ctx, "UPDATE rehearsal.sentinel SET annotation = $1 WHERE id = 7", annotation)
	requireOK(t, "seed the expansion-specific value", err)
	sourceReader := connectForRestore(t, ctx, sourceRuntime)
	assertReleaseBoundary(t, ctx, sourceAdmin, sourceReader, []int64{0, initial, fixture, expansion}, 1, "value", new(annotation))
	// Change the source after the dump so an accidental read from B cannot pass.
	_, err = sourceAdmin.Exec(ctx, "UPDATE rehearsal.sentinel SET value = 'changed after backup' WHERE id = 7")
	requireOK(t, "change the sentinel only on the upgraded source", err)
	assertRehearsalSentinel(t, ctx, previousBin, sourceRuntime, "changed after backup")

	targetContainer, targetDSN := startBackupCluster(t, ctx)
	admin := connectForRestore(t, ctx, targetDSN)
	_, err = admin.Exec(ctx, "CREATE ROLE pudelkowo_owner NOLOGIN; CREATE ROLE pudelkowo_runtime NOLOGIN")
	requireOK(t, "provision the archive owner and runtime roles on the second cluster", err)
	provisionRehearsalLogins(t, ctx, admin)
	target := isolatedRestore{
		container: targetContainer,
		cluster:   socketIdentity(t, ctx, targetContainer, fixtureDB).cluster,
		databases: make(map[string]pristineDatabase),
	}
	const goodDB = "restored_snapshot"
	const failedDB = "failed_snapshot"
	target.createDatabase(t, ctx, goodDB)
	target.createDatabase(t, ctx, failedDB)

	// A refused request must produce no pg_restore process result.
	expectRefusal := func(destination isolatedRestore, name string, input rehearsalBackup, want string) {
		t.Helper()
		result, err := destination.restore(t, ctx, name, input, false)
		if result != (processResult{}) || err == nil || err.Error() != want {
			t.Fatalf("restore refusal = (%+v, %v), want no process and %q", result, err, want)
		}
		t.Logf("refused target %s before pg_restore (%s)", name, want)
	}
	same := isolatedRestore{container: source, cluster: sourceID.cluster}
	expectRefusal(same, fixtureDB, backup, "target is the source cluster")
	expectRefusal(target, fixtureDB, backup, "target database was not provisioned by this rehearsal")
	wrongCluster := target
	wrongCluster.cluster = ""
	expectRefusal(wrongCluster, goodDB, backup, "target cluster identity could not be verified")
	wrongContainer := isolatedRestore{
		container: source,
		cluster:   target.cluster,
		databases: map[string]pristineDatabase{fixtureDB: target.databases[goodDB]},
	}
	expectRefusal(wrongContainer, fixtureDB, backup, "target cluster identity could not be verified")
	wrongDatabase := isolatedRestore{
		container: target.container,
		cluster:   target.cluster,
		databases: map[string]pristineDatabase{goodDB: target.databases[failedDB]},
	}
	expectRefusal(wrongDatabase, goodDB, backup, "target cluster identity could not be verified")
	unverified := backup
	unverified.source = restoreDatabaseID{}
	expectRefusal(target, goodDB, unverified, "backup provenance could not be verified")
	unverified = backup
	unverified.digest[0] ^= 0xff
	expectRefusal(target, goodDB, unverified, "backup provenance could not be verified")
	runBackupSQL(t, ctx, targetContainer, goodDB, "CREATE TYPE public.already_present AS ENUM ('existing')")
	expectRefusal(target, goodDB, backup, "target database is not pristine")
	runBackupSQL(t, ctx, targetContainer, goodDB, "DROP TYPE public.already_present")

	started := time.Now()
	failure, err := target.restore(t, ctx, failedDB, backup, true)
	requireOK(t, "authorize the isolated failure rehearsal", err)
	assertProcess(t, failure, "end of file")
	if !strings.Contains(failure.output, "creating TABLE") || !strings.Contains(failure.output, "processing data for table") {
		t.Fatalf("corrupt archive did not reach data restoration after creating tables:\n%s", failure.output)
	}
	requireOK(t, "prove no partial objects remain after the failed restore", target.checkPristine(t, ctx, failedDB))
	t.Logf("target cluster=%s database=%s oid=%d failed during data restore after %s; pristine schema and zero large objects verified",
		target.cluster, failedDB, target.databases[failedDB].id.oid, time.Since(started).Round(time.Millisecond))
	runBackupSQL(t, ctx, targetContainer, fixtureDB, "DROP DATABASE "+pgx.Identifier{failedDB}.Sanitize())
	delete(target.databases, failedDB)
	if runBackupSQL(t, ctx, targetContainer, fixtureDB, "SELECT count(*) FROM pg_catalog.pg_database WHERE datname = 'failed_snapshot'") != "0" {
		t.Fatal("failed disposable database still exists")
	}

	started = time.Now()
	success, err := target.restore(t, ctx, goodDB, backup, false)
	requireOK(t, "authorize the isolated restore", err)
	assertProcess(t, success, "")
	config, err := url.Parse(targetDSN)
	requireOK(t, "parse isolated restore cluster connection", err)
	config.Path = "/" + goodDB
	restoreDSN := config.String()
	restoreAdmin := connectForRestore(t, ctx, restoreDSN)
	var restoredID restoreDatabaseID
	requireOK(t, "verify the restored database over the service connection path", restoreAdmin.QueryRow(ctx, identitySQL).
		Scan(&restoredID.cluster, &restoredID.oid))
	if restoredID != target.databases[goodDB].id {
		t.Fatalf("restore verification connected to %+v, want %+v", restoredID, target.databases[goodDB].id)
	}
	runtimeDSN := migrationURL(t, restoreDSN, runtimeUser, runtimePassword, "restored-previous-reader")
	reader := connectForRestore(t, ctx, runtimeDSN)
	assertReleaseBoundary(t, ctx, restoreAdmin, reader, []int64{0, initial, fixture}, 1, "value", nil)
	// The schema-only dump keeps ownership and ACL statements for all dumped
	// objects. Database-level ACLs are compared separately because the restore
	// connects to an existing database under a different name.
	if restored := restoreSchemaDigest(t, ctx, targetContainer, goodDB); restored != sourceSchema {
		t.Fatalf("restored schema, owners or ACLs diverged: digest %x, pre-upgrade digest %x", restored, sourceSchema)
	}
	if grants := restoreDatabaseGrants(t, ctx, targetContainer, goodDB); grants != sourceGrants {
		t.Fatalf("restored database grants = %q, want pre-upgrade grants %q", grants, sourceGrants)
	}
	assertRestoredGrants(t, ctx, restoreAdmin)
	assertRoleDenials(t, ctx, reader)
	service := startRehearsalService(t, ctx, previousBin, runtimeDSN)
	service.waitForReady(t, ctx)
	service.expectStatus(t, ctx, "/livez", http.StatusOK)
	assertRehearsalSentinel(t, ctx, previousBin, runtimeDSN, originalSentinel)

	t.Logf("target cluster=%s database=%s oid=%d restore and verification took %s; generation=1 revision=%d old readiness=200 typed sentinel=%q pre-upgrade ownership and ACLs matched, runtime grants/denials verified",
		target.cluster, goodDB, target.databases[goodDB].id.oid, time.Since(started).Round(time.Millisecond), fixture, originalSentinel)
}

const identitySQL = `SELECT system_identifier::text, oid FROM pg_catalog.pg_control_system(),
pg_catalog.pg_database WHERE datname = current_database()`

func startBackupCluster(t *testing.T, ctx context.Context) (*postgres.PostgresContainer, string) {
	t.Helper()
	container, err := postgres.Run(ctx, postgresImage, postgres.WithDatabase(fixtureDB),
		postgres.WithUsername(fixtureUser), postgres.WithPassword(fixturePassword), postgres.BasicWaitStrategies())
	testcontainers.CleanupContainer(t, container)
	requireOK(t, "start pinned PostgreSQL for backup rehearsal", err)
	dsn, err := container.ConnectionString(ctx, "sslmode=disable")
	requireOK(t, "resolve rehearsal cluster address", err)
	if version := runBackupSQL(t, ctx, container, fixtureDB, "SHOW server_version_num"); version != "180007" {
		t.Fatalf("server version = %q, want 180007", version)
	}
	assertProcess(t, runBackupTool(t, ctx, container, "mkdir", "-m", "700", archiveDir), "")
	return container, dsn
}

func connectForRestore(t *testing.T, ctx context.Context, dsn string) *pgx.Conn {
	t.Helper()
	conn, err := pgx.Connect(ctx, dsn)
	requireOK(t, "connect to the rehearsal database", err)
	t.Cleanup(func() { _ = conn.Close(context.Background()) })
	return conn
}

func runBackupTool(t *testing.T, ctx context.Context, container *postgres.PostgresContainer, args ...string) processResult {
	t.Helper()
	exit, output, err := container.Exec(ctx, args, containerexec.Multiplexed())
	requireOK(t, "run "+args[0]+" inside the pinned PostgreSQL container", err)
	data, err := io.ReadAll(output)
	requireOK(t, "read "+args[0]+" output", err)
	if exit != 0 {
		return processResult{string(data), fmt.Errorf("%s exit status %d", args[0], exit)}
	}
	return processResult{output: string(data)}
}

func runBackupSQL(t *testing.T, ctx context.Context, container *postgres.PostgresContainer, database, sql string) string {
	t.Helper()
	result := runBackupTool(t, ctx, container, "psql", "--no-psqlrc", "--no-password", "--host="+restoreSocket,
		"--username="+fixtureUser, "--dbname="+database, "--tuples-only", "--no-align", "--set=ON_ERROR_STOP=1", "--command="+sql)
	assertProcess(t, result, "")
	return strings.TrimSpace(result.output)
}

func socketIdentity(t *testing.T, ctx context.Context, container *postgres.PostgresContainer, database string) restoreDatabaseID {
	t.Helper()
	value := runBackupSQL(t, ctx, container, database, identitySQL)
	var id restoreDatabaseID
	var systemIdentifier int64
	read, err := fmt.Sscanf(value, "%d|%d", &systemIdentifier, &id.oid)
	if read != 2 || err != nil || systemIdentifier == 0 || id.oid == 0 {
		t.Fatalf("invalid cluster and database identity %q", value)
	}
	id.cluster, _, _ = strings.Cut(value, "|")
	return id
}

func dumpRehearsalA(t *testing.T, ctx context.Context, container *postgres.PostgresContainer, expected restoreDatabaseID) rehearsalBackup {
	t.Helper()
	started := time.Now()
	source := socketIdentity(t, ctx, container, fixtureDB)
	if source != expected || source.cluster == "" || source.oid == 0 {
		t.Fatalf("dump source identity = %+v, want verified %+v", source, expected)
	}
	assertProcess(t, runBackupTool(t, ctx, container, "sh", "-c", `umask 077; exec "$@"`, "sh",
		"pg_dump", "--format=custom", "--no-password", "--host="+restoreSocket,
		"--username="+fixtureUser, "--dbname="+fixtureDB, "--file="+archiveFile), "")
	if observed := socketIdentity(t, ctx, container, fixtureDB); observed != source {
		t.Fatalf("dump source identity changed to %+v", observed)
	}
	file, err := container.CopyFileFromContainer(ctx, archiveFile)
	requireOK(t, "open archive in the run-owned source container", err)
	defer func() { requireOK(t, "close the source archive", file.Close()) }()
	data, err := io.ReadAll(file)
	requireOK(t, "read the private backup", err)
	backup := rehearsalBackup{source, data, sha256.Sum256(data)}
	t.Logf("source cluster=%s database=%s oid=%d revision=%d dump took %s bytes=%d sha256=%x",
		source.cluster, fixtureDB, source.oid, fixture, time.Since(started).Round(time.Millisecond), len(data), backup.digest)
	return backup
}

func (target isolatedRestore) createDatabase(t *testing.T, ctx context.Context, name string) {
	t.Helper()
	database := pgx.Identifier{name}.Sanitize()
	runBackupSQL(t, ctx, target.container, fixtureDB, "CREATE DATABASE "+database+" TEMPLATE template0")
	// Non-create pg_restore leaves database-level grants with provisioning.
	runBackupSQL(t, ctx, target.container, fixtureDB,
		"REVOKE CREATE ON DATABASE "+database+" FROM PUBLIC, pudelkowo_runtime; "+
			"GRANT CONNECT ON DATABASE "+database+" TO pudelkowo_owner, pudelkowo_runtime")
	target.databases[name] = pristineDatabase{
		id:     socketIdentity(t, ctx, target.container, name),
		schema: restoreSchemaDigest(t, ctx, target.container, name),
	}
}

func restoreSchemaDigest(t *testing.T, ctx context.Context, container *postgres.PostgresContainer, name string) [sha256.Size]byte {
	t.Helper()
	// A fixed restrict key makes the two schema-only snapshots comparable.
	schema := runBackupTool(t, ctx, container, "pg_dump", "--schema-only", "--restrict-key=RehearsalPristine",
		"--no-password", "--host="+restoreSocket, "--username="+fixtureUser, "--dbname="+name)
	assertProcess(t, schema, "")
	return sha256.Sum256([]byte(schema.output))
}

func restoreDatabaseGrants(t *testing.T, ctx context.Context, container *postgres.PostgresContainer, name string) string {
	t.Helper()
	return runBackupSQL(t, ctx, container, name, `
SELECT pg_get_userbyid(d.datdba),
       CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE pg_get_userbyid(acl.grantee) END AS grantee,
       pg_get_userbyid(acl.grantor) AS grantor, acl.privilege_type, acl.is_grantable
FROM pg_catalog.pg_database AS d
CROSS JOIN LATERAL aclexplode(coalesce(d.datacl, acldefault('d', d.datdba))) AS acl
WHERE d.datname = current_database()
ORDER BY grantee, grantor, acl.privilege_type, acl.is_grantable`)
}

func (target isolatedRestore) checkPristine(t *testing.T, ctx context.Context, name string) error {
	t.Helper()
	expected, known := target.databases[name]
	if !known {
		return fmt.Errorf("target database was not provisioned by this rehearsal")
	}
	actual := socketIdentity(t, ctx, target.container, name)
	if target.cluster == "" || actual.cluster != target.cluster || actual != expected.id {
		return fmt.Errorf("target cluster identity could not be verified")
	}
	largeObjects := runBackupSQL(t, ctx, target.container, name, "SELECT count(*) FROM pg_catalog.pg_largeobject_metadata")
	if restoreSchemaDigest(t, ctx, target.container, name) != expected.schema || largeObjects != "0" {
		return fmt.Errorf("target database is not pristine")
	}
	return nil
}

func (target isolatedRestore) restore(t *testing.T, ctx context.Context, name string, backup rehearsalBackup, corrupt bool) (processResult, error) {
	t.Helper()
	if backup.source.cluster == "" || backup.source.oid == 0 || len(backup.data) == 0 || sha256.Sum256(backup.data) != backup.digest {
		return processResult{}, fmt.Errorf("backup provenance could not be verified")
	}
	if target.cluster == backup.source.cluster {
		return processResult{}, fmt.Errorf("target is the source cluster")
	}
	if err := target.checkPristine(t, ctx, name); err != nil {
		return processResult{}, err
	}
	requireOK(t, "stage the backup privately in the run-owned container", target.container.CopyToContainer(ctx, backup.data, archiveFile, 0o600))
	if corrupt {
		// Remove the last byte of the custom archive, keeping its TOC and
		// earlier data so pg_restore gets past DDL and reaches a data block.
		assertProcess(t, runBackupTool(t, ctx, target.container, "truncate", "--size=-1", archiveFile), "")
		assertProcess(t, runBackupTool(t, ctx, target.container, "pg_restore", "--list", archiveFile), "")
	}
	return runBackupTool(t, ctx, target.container, "pg_restore", "--single-transaction", "--verbose",
		"--no-password", "--host="+restoreSocket, "--username="+fixtureUser, "--dbname="+name, archiveFile), nil
}

func assertRestoredGrants(t *testing.T, ctx context.Context, admin *pgx.Conn) {
	t.Helper()
	var ownsSchemas, runtimeUsage, runtimeSelect, publicRead, grantOption bool
	requireOK(t, "inspect schema ownership and relation grants", admin.QueryRow(ctx, `
SELECT (SELECT count(*) = 2 AND bool_and(pg_get_userbyid(nspowner) = 'pudelkowo_owner')
        FROM pg_namespace WHERE nspname IN ('pudelkowo', 'rehearsal')),
       has_schema_privilege($1, 'pudelkowo', 'USAGE') AND has_schema_privilege($1, 'rehearsal', 'USAGE'),
       bool_and(has_table_privilege($1, c.oid, 'SELECT')),
       bool_or(has_table_privilege('public', c.oid, 'SELECT')),
       bool_or(has_table_privilege($1, c.oid, 'SELECT WITH GRANT OPTION'))
FROM pg_class c WHERE c.oid IN ('pudelkowo.goose_db_version'::regclass,
    'pudelkowo.schema_compatibility'::regclass, 'rehearsal.sentinel'::regclass)`, runtimeUser).
		Scan(&ownsSchemas, &runtimeUsage, &runtimeSelect, &publicRead, &grantOption))
	if !ownsSchemas || !runtimeUsage || !runtimeSelect || publicRead || grantOption {
		t.Fatalf("schema ownership=%t runtime usage=%t select=%t PUBLIC read=%t runtime grant option=%t",
			ownsSchemas, runtimeUsage, runtimeSelect, publicRead, grantOption)
	}
}
