# Pudełkowo

Pudełkowo is a Polish-first, translation-ready learning platform in development for children exploring algorithms through lessons, experiments, and original challenges using the educational Assembly language used in InstaLogik. The first release targets InstaLogik practice and original teacher-authored exercises with automatic feedback. The expanded MVP also covers practice contests, family and teacher authoring, an instruction guide, and local learning history. See the [scope and staged release plan](.ai/specs/2026-12-04-expanded-learning-platform.md). This repository contains the web client, a local development API, and interactive design prototypes.

## Run the web client

Use the Node.js version in [.nvmrc](.nvmrc) and its bundled npm. With nvm, run the following from the project root.

```sh
nvm install
npm ci
npm run dev
```

Open the local address printed by Vite. Choose **PL** or **EN** to change the interface language. The shell remembers the selection when browser storage is available. Playground, exercise list, exercise detail, and progress currently display introductory screens. Open [the reference prototype](prototypes/index.html) directly in a browser to explore the original interactive mockups.

## Run the development API and database

From the checkout root, install the Node version from [.nvmrc](.nvmrc) and run `npm ci`. Use the Go version in [backend/go.mod](backend/go.mod), Docker with Compose v2, and a running Docker daemon. Check the installed tools with `node --version`, `(cd backend && go version)`, `docker compose version` and `docker info`. Docker pulls the PostgreSQL image pinned in [compose.yaml](compose.yaml). The local recipe was checked on Compose v5.4.0.

1. Start the development API and its PostgreSQL database from the checkout root. Use port `8080` for the first checkout and `8081` for the second. The launcher owns the Compose project derived from the physical checkout path. PostgreSQL uses a free loopback port. The launcher bootstraps the local roles, applies the [selected revision](backend/db/local-target) with the release operator, and starts the foreground API with its runtime login after migration succeeds.

   ```sh
   HTTP_ADDR=127.0.0.1:8080 node .ai/scripts/dev-env.mjs up
   ```

   Use `node .ai/scripts/dev-env.mjs migrate` to prepare the database without starting the API. Keep all three ignored `.ai/qa/dev-*.password` files with the checkout while its named volume exists. The original password from a checkout created before migration support remains its bootstrap password. If a password file is lost, restore it from a private copy with mode `0600` before restarting. The bootstrap and migrator credentials stay with the launcher. PostgreSQL assigns the API only its limited runtime role.

2. Run Vite in another terminal. Use `5173` for the first checkout and `5174` for the second, or choose another free port. Open the corresponding loopback URL ending in `/#/exercise/mineral-label`. Try **PL** and **EN**, then visit Progress and return to the exercise. The guest journey works independently of the API.

   ```sh
   npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
   ```

3. Verify the probes from a third terminal. Set `api_url` to the address you used above. Both requests should return HTTP 200. Liveness reports that the process is running. Readiness also requires a serving process, a reachable database and a schema generation and revision supported by the binary. The runtime login needs CONNECT on the database, USAGE on the `pudelkowo` schema, and SELECT on `pudelkowo.schema_compatibility` and `pudelkowo.goose_db_version`.

   ```sh
   api_url=http://127.0.0.1:8080
   curl -fsS -o /dev/null -w '%{http_code}\n' --max-time 4 "$api_url/livez"
   curl -fsS -o /dev/null -w '%{http_code}\n' --max-time 4 "$api_url/readyz"
   ```

### API settings

The [service settings](backend/internal/service/settings.go) are read at startup. Keep the listener on loopback for local development.

| Setting            | Default          | Accepted values                                                                                                                      |
| ------------------ | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `HTTP_ADDR`        | `127.0.0.1:8080` | IP address with a nonzero port. The QA launcher uses an internal exception for `127.0.0.1:0`.                                        |
| `DATABASE_URL`     | Required         | Valid `postgres://` or `postgresql://` connection URL with a host and database name.                                                 |
| `DB_MAX_CONNS`     | `4`              | Integer from 1 through 64.                                                                                                           |
| `DB_PING_TIMEOUT`  | `2s`             | Overall readiness deadline for acquiring a connection and running the schema-compatibility query. Also sets the timeout for each new connection. Use a Go duration greater than zero and at most `1m`. |
| `SHUTDOWN_TIMEOUT` | `5s`             | Go duration greater than zero and at most `1m`.                                                                                      |

### Apply a reviewed schema release

Use this procedure on an authorized database with an approved numeric target. Download the reviewed release artifact or build its operator from the reviewed checkout. A fresh database needs the [bootstrap SQL](backend/db/bootstrap/schema.sql) and environment-specific login grants in one transaction. Run this as the authorized bootstrap account using a private PostgreSQL connection configuration. Set `bootstrap_database` to its [libpq service name](https://www.postgresql.org/docs/18/libpq-pgservice.html) and `login_grants_file` to a private SQL file for this environment.

```sh
psql -X --set=ON_ERROR_STOP=1 --single-transaction \
  --dbname="service=$bootstrap_database" \
  --file=backend/db/bootstrap/schema.sql --file="$login_grants_file"
```

Provision separate `LOGIN` accounts through the environment's credential management. For example, grant the already created `release_migrator` and `service_runtime` logins their respective group memberships in the private SQL file. The runtime account inherits its group permissions. Grant the migrator login CONNECT on the target database so it can connect even when PUBLIC lacks CONNECT. The migrator sets the owner role on its lock-holding session.

```sql
GRANT pudelkowo_owner TO release_migrator WITH INHERIT FALSE;
GRANT pudelkowo_runtime TO service_runtime;
SELECT format('GRANT CONNECT ON DATABASE %I TO release_migrator', current_database()) \gexec
```

Choose a private executable directory and set `release_bin` to its absolute path. Set `reviewed_revision` to the approved numeric target and supply `MIGRATOR_DATABASE_URL` through the operator's secret environment, using the migrator login and a direct TCP connection with explicit `sslmode`. The migration may change schema and data through that target. Confirm the database, target and backup before starting it.

```sh
(cd backend && go build -mod=readonly -o "$release_bin/migrate" ./cmd/migrate)
"$release_bin/migrate" --target "$reviewed_revision"
```

Expect exit status zero. Query `pudelkowo.goose_db_version` and `pudelkowo.schema_compatibility` as described in the [stalled migration procedure](#recover-a-stalled-schema-migration). Check the expected schema, generation, revision and smoke query under the runtime login, then `/readyz` on the intended service. The [fresh-install and role-isolation test](backend/integration/migrations_test.go) checks the schema with separate logins. If migration fails, retain the stage and revision reported by the operator and follow the recovery procedure before retrying the identical bundle.

### Rehearse a release rollback

Run the [A/B/C process matrix](backend/integration/release_matrix_test.go) from the reviewed checkout with Docker running. It builds the previous, transition and successor services and their operators and creates a disposable database.

```sh
(cd backend && go test -tags=integration -count=1 -v -run '^TestReleaseCompatibilityMatrix$' ./integration)
```

At expansion B, the previous service must return HTTP 200 on `/readyz` and read the original sentinel. An application rollback at this boundary can keep the database at B. The B/A/B and C/B/C Down/Up rehearsals use the locked rehearsal Down operation and built release operators on the disposable database. They check history, generation, schema and surviving data at each boundary. After contraction C, the previous service returns 503. If Down is irreversible or validation fails, keep the target and release artifacts and rehearse the isolated backup procedure below. A release rollback or cutover requires the database owner's scheduled decision.

### Recover a stalled schema migration

Use this procedure when the migration operator reports a lost session or another operator cannot acquire the migration lock. Use the reviewed binary and target for the database. Connect over direct TCP to a single PostgreSQL host without transaction pooling. Set `sslmode` to `disable`, `require`, `verify-ca` or `verify-full` according to the host configuration. The operator rejects fallback connections, including the default `prefer` and `allow` modes on TCP. Each invocation has a two-minute deadline and waits up to ten seconds to acquire the lock. Record the start time and use a distinct `application_name` in the operator connection URL so the database session can be matched to the invocation.

On PostgreSQL 18.7 on Linux the operator sets these parameters on its own session. The idle timeout covers a client that stops sending commands in an open transaction. While a statement is running, PostgreSQL checks for a socket failure reported by the kernel. TCP keepalives allow the kernel to detect an unresponsive peer. [PostgreSQL connection settings](https://www.postgresql.org/docs/18/runtime-config-connection.html#RUNTIME-CONFIG-CONNECTION-TCP) · [Client connection defaults](https://www.postgresql.org/docs/18/runtime-config-client.html#RUNTIME-CONFIG-CLIENT-STATEMENT)

| Session parameter                     | Value      |
| ------------------------------------- | ---------- |
| `idle_in_transaction_session_timeout` | 10 seconds |
| `client_connection_check_interval`    | 1 second   |
| `tcp_keepalives_idle`                 | 5 seconds  |
| `tcp_keepalives_interval`             | 2 seconds  |
| `tcp_keepalives_count`                | 3 probes   |

1. Connect with an authorized PostgreSQL operator account to the same database. In `psql`, inspect the granted migration lock. Match the login, application name, client address and backend start time to the failed invocation, then record its PID and backend start time. An empty result means there is no granted migration lock in this database.

   ```sql
   SELECT a.pid, a.backend_start, a.usename, a.application_name, a.client_addr,
          a.state, a.xact_start, a.wait_event
   FROM pg_catalog.pg_locks AS l
   JOIN pg_catalog.pg_stat_activity AS a ON a.pid = l.pid
   WHERE a.datname = current_database()
     AND l.locktype = 'advisory' AND l.granted
     AND l.classid = 0 AND l.objid = 4097083626 AND l.objsubid = 1;
   ```

2. If the lock still belongs to the confirmed failed invocation after its deadline, recheck the holder immediately before terminating it. In the same `psql` session, set `holder_pid` and `holder_started` with `\set` using the PID and backend start timestamp from step 1, with the timestamp quoted.

   > **Warning:** Terminating the verified backend interrupts its current work and rolls back its open transaction. Confirm the invocation has failed before proceeding. If ownership is unclear or authorization is missing, escalate to the database owner.

   ```sql
   SELECT pg_catalog.pg_terminate_backend(a.pid, 2000) AS terminated
   FROM pg_catalog.pg_locks AS l
   JOIN pg_catalog.pg_stat_activity AS a ON a.pid = l.pid
   WHERE a.datname = current_database()
     AND l.locktype = 'advisory' AND l.granted
     AND l.classid = 0 AND l.objid = 4097083626 AND l.objsubid = 1
     AND a.pid = :'holder_pid'::integer
     AND a.backend_start = :'holder_started'::timestamptz;
   ```

   Expect `t` or an empty result if that session has already gone away. Repeat the query from step 1 to confirm release. If termination times out and the lock remains, escalate to the database owner.

3. Once the fault is resolved and the lock is free, set `MIGRATOR_DATABASE_URL` privately in the operator's environment and set `reviewed_revision` to the approved numeric target. Run the reviewed `migrate` binary from its artifact directory. If you need to build it, first check out the reviewed source revision.

   ```sh
   ./migrate --target "$reviewed_revision"
   ```

   The operator validates history before applying any pending revisions and verifies it again before exiting. Expect exit status zero. In `psql`, compare the following results and the affected schema against the reviewed release.

   ```sql
   SELECT version_id, is_applied FROM pudelkowo.goose_db_version ORDER BY id;
   SELECT generation FROM pudelkowo.schema_compatibility;
   ```

   If the operator rejects history or the state differs from the release, escalate to the database owner with the stage, revision and observed metadata. Keep the published migration files and database history intact.

To reproduce active-query packet loss locally, run the Go integration suite with a Linux Docker engine whose kernel supports `netem`. The rehearsal installs `iproute2` and `socat` in a disposable relay container and grants that container `NET_ADMIN` on its isolated network. It measures PostgreSQL lock release while the relay drops traffic. The standard integration suite exercises backend termination and an idle transaction whose client stops receiving responses.

```sh
FIXTURE_MIGRATION_PACKET_LOSS=1 npm run test:go:integration
```

### Rehearse a pre-upgrade backup and isolated restore

Run this procedure before reviewing the rollback candidate for a database upgrade. Use the reviewed checkout, its pinned Go version and a running Docker daemon. The rehearsal builds the previous service and the release operators from the checkout and starts two disposable PostgreSQL 18.7 containers using the image digest in [compose.yaml](compose.yaml). It uses synthetic data and separate runtime and restore logins.

> **Warning:** The rehearsal drops its failed restore database and removes both containers and their private archives during teardown. All affected resources are created by this run. The archives contain disposable fixtures and cannot be recovered after teardown.

From the checkout root, run the focused integration test.

```sh
(cd backend && go test -tags=integration -count=1 -v -run '^TestIsolatedPreUpgradeRestore$' ./integration)
```

The [restore test](backend/integration/restore_test.go) records the source cluster identifier and database OID before and after running `pg_dump --format=custom` inside the pinned container. It advances the source to B and changes its sentinel. On the second cluster it provisions both archive roles, the two logins and a pristine database from `template0`. `pg_restore --single-transaction` restores ownership and object grants into that existing database. Provision database-level grants with the target database. Keep `--clean`, `--create` and `--if-exists` out of both recipes.

The rehearsal requires an archive checksum, a source identity, a run-owned destination container and the exact database OID recorded at provisioning. Run this identity query against each authorized connection.

```sql
SELECT system_identifier::text, oid
FROM pg_catalog.pg_control_system(), pg_catalog.pg_database
WHERE datname = current_database();
```

The live destination cluster identifier must match the second container's record and differ from the source. Missing or mismatched identifiers, an unowned destination or an unexpected object end the run before `pg_restore`. Keep exclusive control of the disposable destination throughout the comparison and restore.

The following are the exact invocations inside the fixture containers, shown for inspecting the rehearsal. Use the test command above to run them with its identity, provenance and empty-target checks. The roles, databases and archive path below belong only to that run.

```sh
# Source container at revision A.
sh -c 'umask 077; exec "$@"' sh pg_dump --format=custom --no-password \
  --host=/var/run/postgresql --username=smoke --dbname=smoke \
  --file=/tmp/pudelkowo-rehearsal-backup/before-upgrade.dump
# Verified, pristine destination in the second container.
pg_restore --single-transaction --verbose --no-password \
  --host=/var/run/postgresql --username=smoke --dbname=restored_snapshot \
  /tmp/pudelkowo-rehearsal-backup/before-upgrade.dump
```

For an ownership or ACL mismatch during a disposable rerun, save the source schema before expansion and compare it with the restored schema. Set `source_container` and `target_container` to the verified container IDs and `source_database`, `target_database` and `restore_login` to their actual database names and authorized dump login. In a private directory, use the same fixed restrict key on both dumps so their schema, owner and object grant statements can be compared. A difference printed by `diff` identifies which statement needs investigation. The restore test queries database grants separately because the schema-only comparison connects to existing databases under different names.

```sh
umask 077
docker exec "$source_container" pg_dump --schema-only --restrict-key=RehearsalPristine \
  --no-password --host=/var/run/postgresql --username="$restore_login" \
  --dbname="$source_database" > pre-upgrade.schema.sql
docker exec "$target_container" pg_dump --schema-only --restrict-key=RehearsalPristine \
  --no-password --host=/var/run/postgresql --username="$restore_login" \
  --dbname="$target_database" > restored.schema.sql
diff -u pre-upgrade.schema.sql restored.schema.sql
```

For a database-level permission mismatch, run the `restoreDatabaseGrants` catalog query from the restore test on both verified connections and compare the rows. Remove the private diagnostic files after the review.

**Expected output.** A passing run prints the source and destination cluster IDs, timings and archive checksum. It records refusals before restore for the source cluster, unowned databases, missing or mismatched cluster and database identities, invalid provenance and existing schema objects. It also reports a corrupt archive failure that reached table data, confirms the failed destination returned to its pristine state and removes that database. The successful restore reports generation `1`, revision `20261208000100`, old readiness HTTP 200 and the typed sentinel `original release sentinel`. The test compares ownership and grants with the pre-upgrade source and verifies that runtime DDL and writes remain denied.

If the command fails, keep the test output. The synthetic resources are removed during teardown. After correcting the reported cause, repeat the command to provision fresh databases. Escalate identity, rollback, restore or privilege mismatches to the database owner with the test output and reviewed commit before proceeding with the upgrade review.

### Recover a developer database after switching branches

If startup reports `validate existing history` for unknown or unexpected revisions, or says that an applied revision exceeds the target, compare the checkout's migration bundle and selected target with the branch that last migrated the volume. Stop the foreground API before recovering.

1. For a database whose data you want to keep, switch back to the branch that supplied the revisions. Review every applied migration above the last revision shared by both branches and confirm each Down is reversible for your local data. Back up any data you need before proceeding. In the originating branch, set `shared_revision` to that last shared revision and run the developer-only Down.

   ```sh
   node .ai/scripts/dev-env.mjs down-to "$shared_revision"
   ```

   Expect exit status zero after the operator verifies history at that exact revision. Switch to your intended branch, start the API and check `/readyz` and any data you needed to keep. If a Down fails, inspect the reported revision and applied history on the originating branch before deciding how to proceed. Keep the migration files and history intact.

2. **Warning:** Reset permanently deletes data in this checkout's developer volume. Use it only after accepting the loss of that local data. From the checkout that owns the volume, run:

   ```sh
   node .ai/scripts/dev-env.mjs reset --discard-local-data
   HTTP_ADDR=127.0.0.1:8080 node .ai/scripts/dev-env.mjs up
   ```

   The launcher checks the Compose project and volume before removing the volume. A successful restart builds a fresh database through the current branch's selected revision. Confirm `/readyz` returns 200.

### Rehearse outage, recovery and teardown

Define this helper from the checkout root to run the outage rehearsal on its existing developer container.

```sh
dev_project=$(node -p '"pudelkowo-dev-" + require("node:crypto").createHash("sha256").update(require("node:fs").realpathSync(".")).digest("hex").slice(0, 12)')
dev_compose() {
  PUDELKOWO_POSTGRES_PASSWORD="$(cat .ai/qa/dev-postgres.password)" \
    PUDELKOWO_POSTGRES_PORT=0 \
    docker compose -f compose.yaml --project-name "$dev_project" "$@"
}
```

To verify that developer data survives, create a local sentinel and read it back. The expected query result is one row containing `retained`. Run the same SELECT after any stop or recovery check.

```sh
dev_compose exec -T postgres psql -v ON_ERROR_STOP=1 -U pudelkowo -d pudelkowo <<'SQL'
CREATE TABLE IF NOT EXISTS dev_rehearsal_sentinel (value text PRIMARY KEY);
INSERT INTO dev_rehearsal_sentinel VALUES ('retained') ON CONFLICT DO NOTHING;
SQL
dev_compose exec -T postgres psql -v ON_ERROR_STOP=1 -U pudelkowo -d pudelkowo \
  -Atc 'SELECT value FROM dev_rehearsal_sentinel'
```

Pause PostgreSQL in this checkout while leaving the API running. The pause retains the Docker-assigned port and exercises the readiness deadline during the readiness query. Expect HTTP 200 from liveness and HTTP 503 from readiness. Unpause the database, then wait for PostgreSQL and retry readiness until it returns HTTP 200 on the same API address. Read the sentinel again. If interrupted after pausing, run the unpause command before continuing.

```sh
dev_compose pause postgres
curl -fsS -o /dev/null -w '%{http_code}\n' --max-time 4 "$api_url/livez"
curl -sS -o /dev/null -w '%{http_code}\n' --max-time 4 "$api_url/readyz"
dev_compose unpause postgres
dev_compose exec -T postgres pg_isready -h 127.0.0.1 -U pudelkowo -d pudelkowo
curl -fsS -o /dev/null -w '%{http_code}\n' --max-time 4 "$api_url/readyz"
```

To stop development, press Ctrl+C in the Vite and API terminals and run `node .ai/scripts/dev-env.mjs stop` from that checkout. This removes its container and network and retains its named volume. Before deleting a checkout, stop its QA and developer environments and save a private copy of the password files if retaining the volume.

To check isolation, start a second worktree with its own ports beside the first. Stop the second and repeat the first worktree's web, probe and sentinel checks. If the first worktree also has a running QA environment, verify its descriptor URLs still respond.

To roll back the baseline, stop QA and development from each checkout that owns them before changing the source. Keep the developer volume and password files. In the rollback branch revert the service and validation wiring together. Run the standalone frontend build and verify the direct exercise link, Progress, Back and a locale change with the API stopped.

### Run the checkout-owned QA environment

For `--accounts` QA, follow the [standalone Playwright command and hands-on synthetic account walkthrough](.ai/specs/capabilities/account-sessions-and-profile-isolation.md#verify-synthetic-account-access).

Use the repository launchers from the checkout root. The first launch can install dependencies and build the frontend, API and migration operator. QA applies the [selected revision](backend/db/local-target) with the same operator as development before starting the API. To verify reuse, run the launcher again and confirm that the descriptor still reports the same run ID and URLs. The launcher reuses a healthy environment when its build, settings and freshness still match. The launchers print the descriptor path and web URL. Inspect the descriptor for the loopback web and API URLs, API readiness path, and PostgreSQL host and port. Its runtime database URL contains a password variable reference. The disposable runtime credential lives in the ignored file identified by `credentialsFile`. Keep that file and the ownership records private.

```sh
npm run qa:env:up
```

Pass launcher flags after `--`, for example `npm run qa:env:up -- --force-rebuild`. `npm run qa:env -- up` and `npm run qa:env -- down` reach the same launcher directly. Open `baseUrl` with the configured browser provider and check the API at the descriptor's `/readyz` URL. For Playwright against this same build, use the [shared browser QA instructions](SDLC.md#shared-browser-qa). On macOS Codex with the seatbelt sandbox, obtain native browser approval before launching a browser.

When finished, run `npm run qa:env:down` from the same checkout. Teardown uses checkout ownership and the `local.pudelkowo.qa-run` Docker label to remove the disposable database, volume and network. The developer volume and password remain available.

Use synthetic identities for individual-access QA. A pending enrollment placeholder lets subsequent challenges for the same normalized address reuse one account row. It conveys no credential or access before activation. Teardown removes these rows with the disposable QA database. Retention and disposal for real data remain with the owner and operator under [Q06](.ai/specs/2026-12-07-accounts-profiles-application-shell.md#q05q06-decision-boundaries).

The individual-access rate limit records login attempts under the `account` dimension using the normalized submitted address digest, including when the address is unknown. Password confirmation keys that dimension by the authenticated account. See the [schema](backend/db/migrations/20261209000000_individual_access.sql).

If setup reports a port conflict, release the requested ports or clear the optional `PUDELKOWO_QA_WEB_PORT`, `PUDELKOWO_QA_API_PORT` and `PUDELKOWO_QA_POSTGRES_PORT` overrides to use automatic allocation. If Docker is unavailable or the context changed, reconnect to the original daemon before retrying. On startup failure, inspect `.ai/qa/test-env.log` and retry `npm run qa:env:up` or run `npm run qa:env:down`. If the descriptor is stale or malformed, rerun startup so the launcher can rebuild it from checkout ownership. A valid backup ownership record can recover a damaged primary. If both `.ai/qa/test-env-owner.json` and `.ai/qa/test-env-owner.backup.json` are unusable, restore a matching private record before retrying. Preserve both records and the checkout lock during diagnosis. Avoid broad Docker cleanup and leave recorded PIDs to the launcher. The launcher owns the API lifeline and its internal `PUDELKOWO_QA_LIFELINE` setting.

### Run synthetic account QA

Ensure OpenSSL is on PATH and use the checkout-owned database and HTTPS preview. This mode enables account entry and routes relative account API requests through the same browser origin to Go.

```sh
npm run qa:env:up -- --accounts
npm run qa:env -- status
```

To verify session expiry in about two minutes, add `--session-idle <seconds>` (an integer from 60 to 1800) to `npm run qa:env:up -- --accounts`. This shortens the untrusted idle window for this checkout-owned environment only, records it as `sessionIdleSeconds` in the descriptor and restarts the service when it changes. Then run `npx playwright test -c tests/qa/session-expiry.config.ts`. For example:

```sh
npm run qa:env:up -- --accounts --session-idle 120
npx playwright test -c tests/qa/session-expiry.config.ts
```

The live test needs a window of at most 180 seconds and skips itself otherwise; its three cases share one window, so it takes about three minutes.

Open `baseUrl` from the descriptor in a fresh Chromium session for this run. Pass the printed public-key pin to the browser provider so it accepts the run's certificate without changing system trust. Use a unique session name because browser cookies are scoped by host and can be shared across ports within a session.

```sh
qa_url=$(node -p "require('./.ai/qa/test-env.json').baseUrl")
qa_pin=$(node -p "require('./.ai/qa/test-env.json').tls.spki")
qa_browser=$(node -p "require('./.ai/qa/test-env.json').browser.command")
qa_session=$(node -p "'qa-' + require('./.ai/qa/test-env.json').runId")
AGENT_BROWSER_ARGS="--ignore-certificate-errors-spki-list=$qa_pin" \
  "$qa_browser" --session "$qa_session" open "$qa_url"
```

With `--accounts`, the HTTPS preview defaults to the family-aware shell. Set `VITE_FAMILY_ACCESS=false` to serve the individual-only #31 shell while keeping both account APIs mounted. The launcher enables `VITE_INDIVIDUAL_ACCESS` with `--accounts` and disables both UI flags in guest mode. Exported Vite flags accept `true` or `false`. `VITE_FAMILY_ACCESS=true` requires `--accounts`. An explicit `VITE_INDIVIDUAL_ACCESS` must match whether `--accounts` was set. Set `PUDELKOWO_QA_FAMILY_ENROLLMENT=0` to close new family activation. The default `1` permits activation for granted fixtures. Closing enrollment preserves individual activation, shared sign-in and both discovery routes. Existing family managers can still sign in while their grants remain active.

Repeat startup with the same effective settings to reuse a healthy run. Changing the shell or enrollment setting replaces the checkout's disposable QA run, including its database and TLS certificate. Open a fresh browser session after replacement. If status is `unavailable`, rerun startup. The account QA session limits for an opted-in trusted device are one hour idle and 24 hours absolute.

#### Grant and revoke a family fixture

1. Start the family-aware QA shell with enrollment open. Request enrollment for a fictional `.test` mailbox to create the pending account.
2. Run the grant command from the owning checkout with the enrolled address. Open the link from the local mailbox, choose **Test family** under **Account type** and submit the password.

   ```sh
   node .ai/scripts/test-env.mjs family-grant manager@classroom.test
   ```

3. Revoke the same address when finished. Revocation blocks family sign-in and revokes existing sessions and clears their management proofs.

   ```sh
   node .ai/scripts/test-env.mjs family-revoke manager@classroom.test
   ```

#### Rehearse the ordered rollback

With the compatible service still running, close family enrollment. Revoke the active family grants to stop new family sign-ins and revoke existing family sessions and proofs. Serve the individual-only shell while both APIs remain available, then verify individual sign-in and discovery on `/api/v1/access/login` and `/api/v1/access/session`. Allow already-open family-aware pages to reload or drain before withdrawing the compatible service. Retain the additive schema. Follow the [rollout order in the family access contract](contracts/family-access/v1/README.md#integration-and-rollout).

In the checkout rehearsal, revoke fixtures in the current run before replacing it. This command replaces the disposable database and starts the individual-only HTTPS preview with family enrollment closed.

```sh
PUDELKOWO_QA_FAMILY_ENROLLMENT=0 VITE_FAMILY_ACCESS=false \
  sh .ai/scripts/test-env-up.sh --accounts
```

To verify the switch and both #31 browser requests from a stopped checkout, run `node .ai/scripts/test-env-rollback-check.mjs` with Docker and Playwright Chromium available. The smoke starts and tears down its own synthetic runs.

### Read synthetic account mail during QA

Use a fresh fictional `.test` address for each run, such as `learner-01@classroom.test`. After requesting enrollment or a password reset, read mail locally from the descriptor's `mailbox` directory. The QA service delivers directly to this directory.

1. Run `ls -t .ai/qa/test-mail` and open the newest `.json` file for your address in a local editor.
2. Open the link in the same QA browser session. Its origin should match the descriptor. Complete the form, then sign in explicitly. Keep proofs and credentials out of logs, screenshots, and reports.
3. Close the browser session with `"$qa_browser" --session "$qa_session" close`, then run `npm run qa:env:down`. This removes the run's database and TLS files. Delete only the messages and any hidden `.pending-*` files from your run after it stops. Deleting a message also removes its delivery retry record.

## Build and verify

```sh
npm run check
npm run build
npm run preview
```

Use `npm run format` to apply the shared style. Prepare the checkout as shown below, run the [configured delivery checks](SDLC.md#validation) in order, then run the production build. For service or QA lifecycle changes also run the separate Docker checks from that section.

| Command | What it verifies |
| --- | --- |
| `npm test` | Fast unit and component tests colocated with the application code |
| `npm run test:coverage` | Unit suite with 100% statements, branches, functions and lines per source file. Open `coverage/index.html` to inspect individual lines. CI uploads HTML and LCOV in the `unit-coverage` artifact. |
| `npm run test:integration` | React shell, hash routing, translations and storage working together in a simulated DOM |
| `npm run test:e2e` | Builds the static site and exercises learner journeys in Chromium, Firefox and WebKit. Playwright starts and stops a production preview on port 4173. Keep that port free. |

The unit gate includes unimported TypeScript and TSX files under `src/`. Exclusions cover tests, type declarations and the DOM mount entry `src/main.tsx`. Keep application decisions in the covered modules. Integration and E2E runs are independent of coverage collection.

The build type-checks the source and writes static assets to `dist/`. Relative assets and hash routes support subdirectory hosting. A URL ending in `#/exercise/mineral-label` opens the exercise-detail shell directly. The [guest deployment tests](tests/storybook/guest-deployment.spec.ts) in `npm run test:storybook` verify both guest journeys with the production build at `/pudelkowo/`.

### Prepare a clean checkout for validation

Use the Node version in [.nvmrc](.nvmrc) and the Go version in [backend/go.mod](backend/go.mod). Run from the checkout root with access to the repository's `origin` remote so the database check can fetch its pinned PostgreSQL fixture.

```sh
npm ci
npm run audit:dependencies
npx playwright install chromium firefox webkit
npm run install:api:tools
node tools/db-checks/check.mjs --fetch-baseline
```

On Linux CI, pass `--with-deps` to the same Playwright install command. The OpenAPI fixture reuses the installed Chromium. For fixture-only work, `npx playwright install chromium` is sufficient. On macOS Codex with the seatbelt sandbox, obtain native browser approval before launching browser checks.

The audit checks both npm lockfiles including development dependencies. The [tool installer](tools/openapi/toolchain.sh) verifies the SHA-256 checksum of the pinned oasdiff archive, installs the pinned Go generator and runs a separate clean install of the [TypeScript generator package](tools/openapi-typescript/package.json). The published generator needs a TypeScript 5 peer. The root package keeps the TypeScript 7 compiler and typed HTTP client. The [dependency updater](.github/dependabot.yml) covers both npm directories.

<a id="verify-the-openapi-fixture"></a>

### Verify the OpenAPI contracts

After editing either contract, regenerate the Go and TypeScript bindings from the checkout root.

```sh
npm run generate:api:go
npm run generate:api:ts
```

| Contract | Generated Go | Generated TypeScript |
| --- | --- | --- |
| [Interop fixture](contracts/fixtures/interop/openapi.yaml) | `backend/internal/contractfixture/generated/` | `tests/fixtures/openapi/generated/` |
| [Individual access v1](contracts/individual-access/v1/openapi.yaml) | `backend/internal/individualaccess/generated/` | `src/api/individual-access/generated/` |

Remove files the generators no longer write. The drift check reports leftover files as deletions. Commit the contract and generated changes together.

Run the gate from a clean working tree with the comparison ref available locally. It regenerates all four output trees in detached worktrees and compares them with the current commit. See the [v1 compatibility criteria](BACKWARD_COMPATIBILITY.md) for the comparison ref. Set `API_BASE_REF` when the required ref differs from the default `origin/main`.

```sh
npm run check:api
```

Run `npm run test:api:http` for the interop wire matrix, typed HTTP client and individual-access loopback contract tests. Run `npm run test:api:browser` for the interop same-origin credential check on an isolated loopback port. Both use local test servers. The checkout-owned QA environment serves the separate application journeys.

Run `npm run metadata:api` to inspect installed tool versions. To also report the fixture build metadata and the selected decoder, build the test binary and pass its absolute path.

```sh
fixture_metadata=$(mktemp -d)
(cd backend && GOTOOLCHAIN=go1.27.4 go test -c -o "$fixture_metadata/fixture.test" ./internal/contractfixture)
npm run metadata:api -- "$fixture_metadata/fixture.test"
rm -rf "$fixture_metadata"
```

See the [contributor capability](.ai/specs/capabilities/openapi-contract-verification.md) for compatibility controls and coverage scope.

### Check migration history and generated queries

Run `npm run check:db` from a checkout with the pinned Go toolchain. The check verifies the [named PostgreSQL fixture baseline](tools/db-checks/check.mjs), validates the ordered production migrations with Goose, and generates the production and three rehearsal bindings in a temporary directory. The tool module's [Go manifest](tools/db-checks/go.mod) and [checksums](tools/db-checks/go.sum) pin the tools and their dependency graph. A new checkout may need network access to the configured Go module proxy and checksum database. If the trusted Git object is unavailable, the check exits nonzero and prints the exact command to fetch it from `origin`. The first production release should switch the baseline to its reviewed release tag, commit and migration tree.

After changing a query or adding a later migration, run `bash tools/db-checks/schema.sh generate`, review and stage the SQL and generated changes, remove obsolete generated output, then run `npm run check:db`. Keep published paths and bytes untouched.

To rehearse the drift failures from a clean commit, first fetch the fixture if the verified baseline object is missing locally.

```sh
node tools/db-checks/check.mjs --fetch-baseline
```

With the verified fixture available locally, run the controls.

```sh
node --test tools/db-checks/check.test.mjs
```

When adding a sqlc query set, register its inputs and output directory in [the database checker](tools/db-checks/check.mjs) so it can regenerate the bindings in isolation and compare the results.

### Explore the app with agent-browser

The project pins the CLI and uses a named local session. Install its Chrome once with `npm run test:browser -- install`. Start the site in one terminal:

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4174 --strictPort
```

In a second terminal, inspect the accessible controls and try the language and navigation flow. The final title should be **Progress · AlgoLab**.

```sh
npm run test:browser -- open http://127.0.0.1:4174
npm run test:browser -- snapshot -i
npm run test:browser -- find role button click --name EN
npm run test:browser -- find role link click --name Progress
npm run test:browser -- get title
npm run test:browser -- close
```

Stop the preview with Ctrl+C.

Agents call the QA entry points (`npm run qa:env:up`, `qa:env:down`, `qa:env`, `test:browser`, `test:playwright`, `test:e2e` and `test:storybook`) as separate single commands, without an environment prefix, pipe or `&&`. The shared [`.claude/settings.json`](.claude/settings.json) runs exactly these commands outside the Claude Code sandbox, which cannot launch browsers or reach Docker. A command prefixed with `PUDELKOWO_QA_URL=...` does not match the whitelist and needs explicit approval ([matcher rules](https://code.claude.com/docs/en/permissions#wrappers)). Keep calls separate by convention so each one is matched and reviewed on its own; see the accepted risk in [shared browser QA](SDLC.md#shared-browser-qa).

## Architecture and directory guide

One React application owns the active screen and language. The URL hash is the source of navigation state. Components use typed PL/EN messages, Orbita components based on HTML and Radix, and Tailwind CSS. The guest runtime works in the browser. The development API uses explicit Go constructors and a PostgreSQL connection pool. Its local credentials and Compose project belong to the checkout.

| Path | Purpose |
| --- | --- |
| `src/App.tsx`, `src/routes.ts` | Application state, location changes, and route recognition |
| `src/components/`, `src/screens/` | Shared controls and screen views |
| `src/locales/`, `src/localePreference.ts`, `src/styles.css` | Typed interface strings, language preference, and styling |
| `tests/e2e/` | Browser journeys against the production build. Unit tests sit beside their source. |
| `backend/`, `compose.yaml` | Development API, database lifecycle and service process tests |
| `prototypes/`, `docs/` | Reference mockups and [product concept](docs/product-concept.md) |
| `.ai/` | Specifications, task journals, and reusable lessons |

The [stack specification](.ai/specs/2026-12-04-technology-stack.md) describes the planned interpreter worker, exercise catalog, and local progress storage for later milestones.

Contributors using coding agents can restore the pinned public skills and follow the review, QA and merge process in [SDLC.md](SDLC.md).

Contributors can [run the design system catalog and its browser checks](docs/design-system.md).
