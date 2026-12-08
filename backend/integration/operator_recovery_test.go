//go:build integration

package integration_test

import (
	"bufio"
	"context"
	"encoding/binary"
	"io"
	"io/fs"
	"net"
	"net/url"
	"os"
	"slices"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgproto3"
	"github.com/moby/moby/api/types/container"
	"github.com/testcontainers/testcontainers-go"
	tcexec "github.com/testcontainers/testcontainers-go/exec"
	"github.com/testcontainers/testcontainers-go/modules/postgres"
	"github.com/testcontainers/testcontainers-go/network"

	"github.com/zocimek/pudelkowo/backend/db"
)

const recoveryRevision int64 = 20261208000300

const recoveryHolder = `
SELECT activity.pid
FROM pg_stat_activity AS activity
JOIN pg_locks AS holder ON holder.pid = activity.pid
JOIN pg_locks AS blocked ON blocked.pid = activity.pid
WHERE activity.application_name = $1 AND activity.wait_event = 'advisory'
  AND holder.locktype = 'advisory' AND holder.granted
  AND holder.classid = 0 AND holder.objid = 4097083626 AND holder.objsubid = 1
  AND blocked.locktype = 'advisory' AND NOT blocked.granted
  AND blocked.classid = 0 AND blocked.objid = 41475 AND blocked.objsubid = 1
`

func TestOperatorRecoversAfterFailedMigration(t *testing.T) {
	ctx, cancel := context.WithTimeout(t.Context(), 90*time.Second)
	defer cancel()
	options := []testcontainers.ContainerCustomizer{
		postgres.WithDatabase(fixtureDB), postgres.WithUsername(fixtureUser),
		postgres.WithPassword(fixturePassword), postgres.BasicWaitStrategies(),
	}
	var packetNetwork *testcontainers.DockerNetwork
	if os.Getenv("FIXTURE_MIGRATION_PACKET_LOSS") == "1" {
		var err error
		packetNetwork, err = network.New(ctx)
		testcontainers.CleanupNetwork(t, packetNetwork)
		requireOK(t, "create isolated network for packet loss", err)
		options = append(options, network.WithNetwork([]string{"recovery-db"}, packetNetwork))
	}
	container, err := postgres.Run(ctx, postgresImage, options...)
	testcontainers.CleanupContainer(t, container)
	requireOK(t, "start recovery PostgreSQL", err)
	dsn, err := container.ConnectionString(ctx, "sslmode=disable")
	requireOK(t, "resolve recovery database", err)
	admin, err := pgx.Connect(ctx, dsn)
	requireOK(t, "connect recovery observer", err)
	defer func() { _ = admin.Close(context.Background()) }()
	execSQL := func(t *testing.T, query string) {
		t.Helper()
		_, err := admin.Exec(ctx, query)
		requireOK(t, "execute recovery setup", err)
	}

	for _, file := range []string{"../db/bootstrap/schema.sql", "../db/testdata/bootstrap/schema.sql"} {
		schema, err := os.ReadFile(file)
		requireOK(t, "read role bootstrap", err)
		execSQL(t, string(schema))
	}
	execSQL(t, `CREATE ROLE recovery_migrator LOGIN PASSWORD 'recovery-fixture-only';
GRANT pudelkowo_owner TO recovery_migrator WITH INHERIT FALSE;`)

	bundle := t.TempDir()
	production, err := fs.Sub(db.Files, "migrations")
	requireOK(t, "read production migrations", err)
	requireOK(t, "copy exact production stream", os.CopyFS(bundle, production))
	source, err := os.ReadFile("../db/testdata/migrations/20261208000100_fixture_sentinel.sql")
	requireOK(t, "read frozen sentinel migration", err)
	requireOK(t, "copy sentinel migration", os.WriteFile(bundle+"/20261208000100_fixture_sentinel.sql", source, 0600))
	requireOK(t, "copy recovery migration", os.CopyFS(bundle, os.DirFS("../db/testdata/recovery")))

	migratorURL := func(t *testing.T, address, name string) string {
		t.Helper()
		return migrationURL(t, address, "recovery_migrator", "recovery-fixture-only", name)
	}
	assertProcess(t, <-startOperator(t, ctx, migratorURL(t, dsn, "recovery-setup"), bundle, fixture), "")
	execSQL(t, "INSERT INTO rehearsal.sentinel (id, value) VALUES (17, 'retained')")

	assertBaseline := func(t *testing.T) {
		t.Helper()
		assertStateAt(t, ctx, admin, []int64{0, initial, fixture}, true, false)
		var value string
		requireOK(t, "inspect retained sentinel after rollback", admin.QueryRow(ctx,
			"SELECT value FROM rehearsal.sentinel WHERE id = 17").Scan(&value))
		if value != "retained" {
			t.Fatalf("sentinel after rollback = %q, want retained", value)
		}
	}

	assertRecovered := func(t *testing.T, pid int, from time.Time) {
		t.Helper()
		for {
			var exists bool
			requireOK(t, "observe advisory lock release", admin.QueryRow(ctx, `
SELECT EXISTS (
    SELECT 1 FROM pg_locks
    WHERE pid = $1 AND locktype = 'advisory' AND granted
      AND classid = 0 AND objid = 4097083626 AND objsubid = 1
)`, pid).Scan(&exists))
			if !exists {
				t.Logf("backend %d released migration lock after %s", pid, time.Since(from).Round(time.Millisecond))
				break
			}
			if time.Since(from) > 15*time.Second {
				t.Fatalf("backend %d still holds the migration lock after the 15 second recovery bound", pid)
			}
			time.Sleep(25 * time.Millisecond)
		}
		assertBaseline(t)
	}

	assertRetry := func(t *testing.T) {
		t.Helper()
		assertProcess(t, <-startOperator(t, ctx, migratorURL(t, dsn, "recovery-retry"), bundle, recoveryRevision), "")
		var history []int64
		var generation int
		var value string
		var nullableColumn bool
		requireOK(t, "inspect successful retry", admin.QueryRow(ctx, `
SELECT (SELECT array_agg(version_id ORDER BY id) FROM pudelkowo.goose_db_version),
       (SELECT generation FROM pudelkowo.schema_compatibility),
       (SELECT value FROM rehearsal.sentinel WHERE id = 17),
       (SELECT annotation IS NULL FROM rehearsal.sentinel WHERE id = 17)
`).Scan(&history, &generation, &value, &nullableColumn))
		expected := []int64{0, initial, fixture, recoveryRevision}
		if !slices.Equal(history, expected) || generation != 2 || value != "retained" || !nullableColumn {
			t.Fatalf("retry state = %v, generation %d, sentinel %q, nullable column %t", history, generation, value, nullableColumn)
		}
		execSQL(t, `ALTER TABLE rehearsal.sentinel DROP COLUMN annotation;
UPDATE pudelkowo.schema_compatibility SET generation = 1;
DELETE FROM pudelkowo.goose_db_version WHERE version_id = 20261208000300;`)
	}

	t.Run("error during history write", func(t *testing.T) {
		execSQL(t, `CREATE FUNCTION public.reject_recovery_history() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.version_id = 20261208000300
       AND (SELECT generation FROM pudelkowo.schema_compatibility) = 2
       AND EXISTS (SELECT annotation FROM rehearsal.sentinel WHERE id = 17)
       AND EXISTS (SELECT 1 FROM pudelkowo.goose_db_version WHERE version_id = NEW.version_id) THEN
        RAISE EXCEPTION USING ERRCODE = 'P4147';
    END IF;
    RETURN NEW;
END
$$;
CREATE TRIGGER reject_recovery_history AFTER INSERT ON pudelkowo.goose_db_version
FOR EACH ROW EXECUTE FUNCTION public.reject_recovery_history();`)
		result := <-startOperator(t, ctx, migratorURL(t, dsn, "recovery-sql-error"), bundle, recoveryRevision)
		assertProcess(t, result, "apply migrations for revision 20261208000300: PostgreSQL SQLSTATE P4147")
		assertBaseline(t)
		execSQL(t, `DROP TRIGGER reject_recovery_history ON pudelkowo.goose_db_version;
DROP FUNCTION public.reject_recovery_history();`)
		assertRetry(t)
	})
	t.Run("terminate backend", func(t *testing.T) {
		proxy := startRecoveryProxy(t, dsn)
		name := "recovery-terminate-backend"
		execSQL(t, "SELECT pg_advisory_lock(41475)")
		done := startOperator(t, ctx, migratorURL(t, proxy.dsn, name), bundle, recoveryRevision)
		pid := waitForSession(t, ctx, admin, name, recoveryHolder)

		from := time.Now()
		var terminated bool
		requireOK(t, "terminate verified lock holder", admin.QueryRow(ctx,
			"SELECT pg_terminate_backend($1, 2000)", pid).Scan(&terminated))
		if !terminated {
			t.Fatalf("could not terminate verified backend %d", pid)
		}
		execSQL(t, "SELECT pg_advisory_unlock(41475)")
		assertRecovered(t, pid, from)
		assertLostSession(t, done, proxy)
		assertRetry(t)
	})

	t.Run("silent connection", func(t *testing.T) {
		proxy := startRecoveryProxy(t, dsn)
		name := "recovery-silent-connection"
		execSQL(t, "SELECT pg_advisory_lock(41475)")
		done := startOperator(t, ctx, migratorURL(t, proxy.dsn, name), bundle, recoveryRevision)
		pid := waitForSession(t, ctx, admin, name, recoveryHolder)

		from := time.Now()
		proxy.silent.Store(true)
		execSQL(t, "SELECT pg_advisory_unlock(41475)")
		assertRecovered(t, pid, from)
		assertOperatorWaiting(t, done)
		proof := readSessionLog(t, ctx, container, pid)
		if !strings.Contains(proof, "terminating connection due to idle-in-transaction timeout") {
			t.Fatalf("backend %d timeout missing in server log: %s", pid, proof)
		}
		close(proxy.resume)
		assertLostSession(t, done, proxy)
		assertRetry(t)
	})

	t.Run("active query packet loss", func(t *testing.T) {
		if packetNetwork == nil {
			t.Skip("set FIXTURE_MIGRATION_PACKET_LOSS=1 for the isolated Linux netem rehearsal")
		}
		sidecar := startPacketLossSidecar(t, ctx, packetNetwork)
		dsn, err := url.Parse(dsn)
		requireOK(t, "parse packet loss URL", err)
		dsn.Host, err = sidecar.PortEndpoint(ctx, "5555/tcp", "")
		requireOK(t, "locate the disposable TCP relay", err)
		proxy := startRecoveryProxy(t, dsn.String())
		name := "recovery-active-query-packet-loss"
		execSQL(t, "SELECT pg_advisory_lock(41475)")
		done := startOperator(t, ctx, migratorURL(t, proxy.dsn, name), bundle, recoveryRevision)
		pid := waitForSession(t, ctx, admin, name, recoveryHolder)

		from := time.Now()
		sidecarExec(t, ctx, sidecar, "tc", "qdisc", "add", "dev", "eth0", "root", "netem", "loss", "100%")
		// Hold the SQL gate until the backend exits. This cannot be the idle
		// timeout, because PostgreSQL is still executing the blocked statement.
		assertRecovered(t, pid, from)
		assertOperatorWaiting(t, done)
		proof := readSessionLog(t, ctx, container, pid)
		if !strings.Contains(proof, "connection to client lost") {
			t.Fatalf("backend %d connection-loss diagnosis missing in server log: %s", pid, proof)
		}
		t.Log(sidecarExec(t, ctx, sidecar, "tc", "-s", "qdisc", "show", "dev", "eth0"))
		execSQL(t, "SELECT pg_advisory_unlock(41475)")
		sidecarExec(t, ctx, sidecar, "tc", "qdisc", "del", "dev", "eth0", "root")
		// The relay socket can survive after PostgreSQL's kernel has given up.
		// Close the relay only after observing the database-side rollback.
		sidecarExec(t, ctx, sidecar, "sh", "-ec", `kill -TERM "$(cat /tmp/recovery-relay.pid)"`)
		assertLostSession(t, done, proxy)
		assertRetry(t)
	})
}

func assertLostSession(t *testing.T, done <-chan processResult, proxy *recoveryProxy) {
	t.Helper()
	assertProcess(t, <-done, "apply migrations for revision 20261208000300")
	if got := proxy.sessions.Load(); got != 1 {
		t.Fatalf("faulted invocation started %d PostgreSQL sessions, want one", got)
	}
}

func assertOperatorWaiting(t *testing.T, done <-chan processResult) {
	t.Helper()
	select {
	case result := <-done:
		t.Fatalf("operator exited before delivery resumed: %v", result.err)
	default:
	}
}

func startPacketLossSidecar(t *testing.T, ctx context.Context, packetNetwork *testcontainers.DockerNetwork) testcontainers.Container {
	t.Helper()
	sidecar, err := testcontainers.Run(ctx, postgresImage,
		testcontainers.WithCmd("sleep", "infinity"),
		testcontainers.WithExposedPorts("5555/tcp"),
		network.WithNetwork(nil, packetNetwork),
		testcontainers.WithHostConfigModifier(func(config *container.HostConfig) {
			config.CapAdd = append(config.CapAdd, "NET_ADMIN")
		}),
	)
	testcontainers.CleanupContainer(t, sidecar)
	requireOK(t, "start disposable netem sidecar", err)
	sidecarExec(t, ctx, sidecar, "sh", "-ec", `
apt-get -qq -o Acquire::Retries=0 -o Acquire::http::Timeout=8 update
DEBIAN_FRONTEND=noninteractive apt-get -qq -o Acquire::Retries=0 -o Acquire::http::Timeout=8 install --no-install-recommends iproute2 socat
socat TCP-LISTEN:5555,reuseaddr TCP:recovery-db:5432 >/tmp/socat.log 2>&1 &
relay_pid=$!
echo "$relay_pid" >/tmp/recovery-relay.pid
while ! ss -ltn 'sport = :5555' | grep -q ':5555'; do
    kill -0 "$relay_pid"
    sleep 0.02
done
`)
	return sidecar
}

func sidecarExec(t *testing.T, ctx context.Context, sidecar testcontainers.Container, command ...string) string {
	t.Helper()
	exit, output, err := sidecar.Exec(ctx, command, tcexec.Multiplexed())
	requireOK(t, "execute in disposable TCP relay", err)
	body, err := io.ReadAll(output)
	requireOK(t, "read disposable TCP relay output", err)
	if exit != 0 {
		t.Fatalf("relay command %q exited %d: %s", command[0], exit, body)
	}
	return string(body)
}

type recoveryProxy struct {
	dsn      string
	sessions atomic.Int32
	silent   atomic.Bool
	resume   chan struct{}
}

func startRecoveryProxy(t *testing.T, databaseURL string) *recoveryProxy {
	t.Helper()
	dsn, err := url.Parse(databaseURL)
	requireOK(t, "parse proxy upstream", err)
	database := dsn.Host
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	requireOK(t, "start loopback proxy", err)
	dsn.Host = listener.Addr().String()
	ctx, cancel := context.WithCancel(t.Context())
	t.Cleanup(func() {
		cancel()
		_ = listener.Close()
	})
	proxy := &recoveryProxy{dsn: dsn.String(), resume: make(chan struct{})}
	go func() {
		for {
			client, err := listener.Accept()
			if err != nil {
				return
			}
			go proxy.forward(ctx, client, database)
		}
	}()
	return proxy
}

func (proxy *recoveryProxy) forward(ctx context.Context, client net.Conn, database string) {
	defer func() { _ = client.Close() }()
	upstream, err := (&net.Dialer{Timeout: time.Second}).DialContext(ctx, "tcp", database)
	if err != nil {
		return
	}
	defer func() { _ = upstream.Close() }()
	stop := context.AfterFunc(ctx, func() {
		_ = client.Close()
		_ = upstream.Close()
	})
	defer stop()
	// pgx may open a short-lived TCP connection to send a CancelRequest
	// while cleaning up. Count StartupMessages, which can create sessions.
	incoming := bufio.NewReader(client)
	header, err := incoming.Peek(8)
	if err != nil {
		return
	}
	switch binary.BigEndian.Uint32(header[4:]) {
	case pgproto3.ProtocolVersion30, pgproto3.ProtocolVersion32:
		proxy.sessions.Add(1)
	}
	go func() { _, _ = io.Copy(upstream, incoming) }()
	_, _ = io.Copy(recoveryResponse{ctx: ctx, proxy: proxy, client: client}, upstream)
}

// Wait before forwarding the next response. Neither socket is closed by the
// proxy. This models a client that stops making protocol progress with TCP up.
type recoveryResponse struct {
	ctx    context.Context
	proxy  *recoveryProxy
	client net.Conn
}

func (response recoveryResponse) Write(data []byte) (int, error) {
	if response.proxy.silent.Load() {
		select {
		case <-response.proxy.resume:
		case <-response.ctx.Done():
			return 0, response.ctx.Err()
		}
	}
	return response.client.Write(data)
}
