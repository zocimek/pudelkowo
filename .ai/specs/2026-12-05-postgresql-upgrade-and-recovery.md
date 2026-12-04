# Verify a PostgreSQL upgrade and recover the previous application

Extends: .ai/specs/2026-12-04-full-stack-foundations.md

Extends: .ai/specs/2026-12-04-full-stack-development-baseline.md

Extends: .ai/specs/implemented/2026-12-04-engineering-standards.md

Status: In review

## 📝 TLDR

Maintainers need to prove that a new service and its rollback candidate can serve against the expanded database. [E06-S02 / issue #3](https://github.com/zocimek/pudelkowo/issues/3) will exercise the release migration, application-role queries and readiness, and isolated recovery with synthetic data on PostgreSQL 18.7. D05 and D06 place this rehearsal in Engineering Foundations before catalog imports, profile synchronization or submission writes depend on it. [Product Brief](product-brief.md) · [Backlog](backlog.md)

## 📝 Problem Statement

A successful ping cannot tell a maintainer whether a binary can execute its queries after an expansion or contraction. An older migrator can also mistake a newer database for one with no pending work. The release rehearsal must distinguish a safe application rollback from an unsafe attempt to migrate using stale files.

## 📝 Prior spec drift

The inspected checkout at b0ef985 contains the root Vite application and frontend CI. It has no tracked backend module. Issue #2 is an open prerequisite whose execution spec defines the expected Go composition root, bounded pgxpool, connectivity probe, shutdown budget, QA startup and separate Testcontainers CI job. The schema check belongs to #3. Its bounded read under the application role must preserve #2's shutdown and connectivity semantics. [Current CI](../../.github/workflows/check.yml) · [OM validation](../agentic.config.json) · [Issue #2 review decision](briefs/2026-12-04-full-stack-development-baseline-review.md#final-revision-after-the-schema-readiness-ownership-decision)

## 📝 Decisions in play

The Product Owner chose a closed interval of supported schema generations and a separate minimum required revision for each binary. An expansion retains its generation. A contraction advances it and excludes older binaries outside the new interval. The transition binary may serve on two adjacent generations. Business write transactions and ambiguous COMMIT recovery belong to the first feature that needs them. D05 selects the modular monolith and D06 assigns migration proof to Foundations. D04 and R06 preserve local guest use. The initial rollback candidate and data are synthetic. Account retention, recovery targets and production backup operations remain with their launch owners. [Product Brief](product-brief.md) · [Engineering standards](implemented/2026-12-04-engineering-standards.md) · [Protected surfaces](../../BACKWARD_COMPATIBILITY.md)

## 📝 Architecture and data model

| Proposed location | Contract and consumer |
|---|---|
| `backend/db/migrations/` | One ordered stream of SQL files named with a unique 14-digit UTC timestamp and descriptive suffix. Goose owns migration history. Every release consumes the same embedded files as CI and local QA. Once published, file paths and bytes are immutable. New files sort strictly after the published tip. |
| `backend/sqlc.yaml` | One sqlc v1.31.1 configuration, PostgreSQL engine and pgx/v5 target. Read the ordered Goose Up schema directly. Configure each consuming module's named, parameterized SQL beside its adapter and generate into that adapter's private subpackage. Commit output. Review SQL and regenerate together. Use explicit columns, qualified names and bounded contexts. |
| Service composition root supplied by #2 | Construct one bounded application-role pgxpool and inject it. A future catalog adapter or profile writer can use its own generated queries against this pool. Keep pgx types inside adapters. Add an interface only at a consumer with a demonstrated need. |
| `backend/cmd/migrate/` | Use Goose v3.30.2 and its declared pgx/v5 v5.12.0 dependency. Use pgx stdlib only for this short-lived operator. The service uses #2's application pool. Verify the resolved modules and tool checksum when implementing or updating the pins. [Goose go.mod](https://github.com/pressly/goose/blob/v3.30.2/go.mod) · [sqlc migration input](https://docs.sqlc.dev/en/v1.31.1/howto/ddl.html) |

## 📝 Proposed Solution and data model

One migrator-owned singleton stores a positive generation under a fixed primary key. Goose owns the independent, schema-qualified history table. Use sqlc for the singleton read and module-owned fixture queries. Readiness uses a single read-only pgx statement snapshot combining the singleton and `max(version_id)` from the Goose table. The PostgreSQL store inserts version 0 on initialization and deletes a version row on Down. The runtime login needs only SELECT on these two tables. In v3.30.2, Status and GetDBVersion initialize with locking requested, GetVersions initializes without locking, and initialization can create the table. These operator methods are unsuitable for a bounded read-only probe. Characterize the raw revision against the public PostgreSQL Store.GetLatestVersion using the migrator as oracle for initialized-zero, A, B, Down and re-Up. Before initialization verify the absent-table error independently. [PostgreSQL store SQL](https://github.com/pressly/goose/blob/v3.30.2/internal/dialects/postgres.go) · [Provider methods](https://github.com/pressly/goose/blob/v3.30.2/provider.go) · [Initialization](https://github.com/pressly/goose/blob/v3.30.2/provider_run.go)

**Binary contract.** Declare positive build-time constants `minGeneration`, `maxGeneration` and `minimumRevision`. Normally the endpoints coincide. A controlled transition may span N and N+1. Readiness requires a serving process, `minGeneration <= generation <= maxGeneration` and `revision >= minimumRevision`, all under #2's probe budget. Missing row/table, zero or NULL revision, SQLSTATE 42P01 or 42501, invalid metadata and timeout yield generic 503. Liveness stays independent. The floor is the first published or candidate migration supplying all SQL dependencies of this binary. Declare it alongside its queries. Derive the available tip separately from the embedded migration sources. CI requires an ordered valid interval of width at most one, a positive floor naming an embedded file, and runs the binary's database operations at the declared floor, its readiness immediately below it and the same operations across each supported generation. Use a known-answer query that actually references the expansion column to catch a stale low floor. Use the independent transition matrix below to catch a floor accidentally raised to the tip.

**One lock for validation and execution.** All release, local, QA and rehearsal mutations enter the same operator. Supply an explicit target revision from the embedded bundle. A planned expansion may stop at B even when C ships in the same artifact. Under a single database-wide stable advisory key (scoped to the target database), validate actual history, call Goose UpTo(target), and verify the resulting prefix before reporting success. UpTo and Up both call HasPending outside the provider locker and may return immediately. Checks outside their lock cannot serialize this decision. Goose has no content checksums. [Provider](https://github.com/pressly/goose/blob/v3.30.2/provider.go) · [Provider options](https://github.com/pressly/goose/blob/v3.30.2/provider_options.go)

- Give each operator invocation a private direct-session stdlib.OpenDB with max open and idle connections both 1, no age/idle expiry and no other users. Use stdlib.OptionBeforeConnect to allow exactly one physical connection attempt per invocation. A lost session fails this attempt, including any database/sql reconnect. A new invocation starts from validation. On the first sql.Conn lease set the fixed owner role and acquire Goose's NewPostgresSessionLocker manually, using WithLockID and WithLockTimeout bounded below the operator deadline. Return the lease to this private pool before calling the provider. The PostgreSQL session retains the role and lock. Leave provider locking disabled (omit both WithLocker and WithSessionLocker). Never hold a checked-out lease when another operation needs the sole slot. Close the private DB on every exit after returning leases. Physical disconnect releases the session lock, including on process termination. No transaction-pooling proxy. Test the same backend PID across validation, SQL migration and postcheck and kill that backend mid-run to prove failure without reconnect. This uses the stock session locker and SQL provider. The alternative Goose table locker adds a lease, table and heartbeat. [pgx stdlib](https://github.com/jackc/pgx/blob/v5.12.0/stdlib/sql.go) · [Goose session locker](https://github.com/pressly/goose/blob/v3.30.2/lock/postgres.go)
- Configure WithAllowOutofOrder(false), WithIsolateDDL(false) and qualified history table. Before Goose initializes, accept missing history only for an empty, bootstrapped target schema. Otherwise require a single applied zero sentinel and the increasing applied versions (reverse Store.ListMigrations insertion order) to equal an exact prefix of Provider.ListSources. Reject gaps, duplicates, unknown versions, non-applied rows and a database already beyond the requested Up target. On success require the exact prefix ending at target. An equal target is a verified no-op. Use the same lock for test-only Down with the expected shorter prefix. An older binary may serve a newer compatible schema even when its bundled operator correctly refuses it. CI compares published file paths and bytes to a trusted baseline. [Store contract](https://github.com/pressly/goose/blob/v3.30.2/database/store.go)

**Synthetic fixture.** Package a frozen previous-version reader and test migrations under Go testdata. Add an isolated fixture schema with a table keyed by integer ID and an explicit text value, then an additive migration introducing a nullable column. Keep test SQL, generated test bindings and synthetic rows out of the service and release migration bundle. Use disposable rehearsal bundles made of the exact production migration files plus ordered fixture revisions. Separately verify the unmodified production bundle and its actual binary floor on a fresh instance. Future product schema changes belong to their consuming feature specifications.

## 📝 Release and recovery contracts

1. Bootstrap fixed NOLOGIN roles `pudelkowo_owner` and `pudelkowo_runtime`. Environment-specific logins receive only their respective membership. The owner role owns the private schema and all migrated objects, including Goose history created after SET ROLE. The runtime receives CONNECT and schema USAGE. Each migration grants only required privileges per object to the fixed runtime group. The first grants SELECT on history and singleton. Avoid blanket default DML grants. Revoke permanent CREATE privileges from runtime and PUBLIC on the database and writable schemas. PostgreSQL's default TEMP privilege permits temporary tables. With actual logins verify the fixture read succeeds and runtime cannot SET ROLE to owner, create permanent objects, alter fixture DDL or mutate either metadata table. Bootstrap credentials stay outside the service.
2. Run the operator to the reviewed target. Timeout or failure exits nonzero with stage and revision and without secrets. For every generation advance keep incompatible DDL and marker update in one transactional Goose SQL migration. With versioning enabled and IsolateDDL disabled, Goose writes history in the same transaction. Forbid NO TRANSACTION for that migration. Its Down either reverses the schema and restores the previous generation in one transaction (Goose deletes the revision there), or raises an explicit irreversible-migration error before changing anything. An empty Down would allow Goose to delete the version. Inject failure after DDL and marker change and assert all three effects roll back. Other nontransactional exceptions need an explicit repair rehearsal. Never edit a published migration to recover. [Transactional runner](https://github.com/pressly/goose/blob/v3.30.2/provider_run.go)
3. Rehearse A (generation 1), additive B (1) and contraction C (2). The previous binary declares [1,1]/A, the transition [1,2]/B and the successor [2,2]/C. At A only the previous binary serves. At B previous and transition serve, including the previous sentinel read. At C transition and successor serve. On the same transition process verify 503 at A and 200 at B and C. Execute its real query on B and C. Keep B rollback-compatible until the previous binary drains and the operator explicitly authorizes target C. Local/QA startup uses the selected release-stage target. Rehearse reversible C→B→C and a separately failing irreversible Down. After each attempt inspect physical schema, generation, revision and original rows. Production scheduling and release authorization belong to operations.
4. QA and developer startup must run the same operator recipe before #2 waits for ready status. Reuse its ownership, network, deadline and teardown contracts. Keep liveness independent. Use one overall readiness deadline for acquisition, connectivity and compatibility and recheck serving state before a 200. Outages, timeouts, permission failures and draining return #2's generic 503. Recheck on later probes so recovery is visible without restarting.
5. Run pg_dump --format=custom and pg_restore inside the pinned PostgreSQL 18.7 image. Record source cluster system_identifier at dump time. Provision a second run-owned cluster, restore login and required roles. Before restore verify target identity matches the new container, its pg_control_system().system_identifier differs from the source, and its freshly created target database has no user objects beyond the baseline of a pristine template0 database. Keep exclusive provisioning control for the rehearsal. Missing identity, same cluster, unknown target or existing objects abort before invoking pg_restore. Restore ownership and ACLs with --single-transaction (implies exit-on-error). Forbid --clean, --create and --if-exists in both recipes. On archive failure check no partial objects remain and discard the disposable target. On success check revision, generation, sentinel, old readiness and effective runtime privileges. Remove private archives at teardown. Production cutover, retention and recovery targets belong to launch owners. [Restore semantics](https://www.postgresql.org/docs/18/app-pgrestore.html) · [Cluster identity](https://www.postgresql.org/docs/18/functions-info.html#FUNCTIONS-CONTROL-DATA)

## 📝 Delta

### Capability: database-upgrade-and-recovery

#### ADDED Requirement: Serialized recoverable schema upgrades

Maintainers SHALL be able to apply a published schema with the migrator role and verify its data through typed application-role queries.

##### Scenario: Fresh installation and competing release runners

- WHEN two independent processes target a fresh PostgreSQL 18.7 instance and one holds the release lock
- THEN the other waits or times out within its budget, each revision applies once, and retry ends at the expected revision with matching objects and query result.

##### Scenario: Failed migration and recovery

- WHEN an injected transactional failure occurs after an observable DDL statement and before revision completion
- THEN the statement rolls back, the previous revision and rows survive, and after the transient fault is cleared the identical bundle succeeds.

##### Scenario: Rollback rehearsal and isolated restore

- WHEN a fixture expands, the previous reader returns, a reversible fixture runs down/up, and a pre-upgrade dump is separately restored
- THEN the previous reader returns the original sentinel on the expanded schema, the reversible cycle preserves applicable rows, and the isolated copy matches pre-upgrade revision, privileges and data.

### Capability: full-stack-development-environment

#### MODIFIED Requirement: Dependency-aware service health

The service SHALL expose independent liveness and readiness, require a reachable compatible schema to accept traffic, and terminate within its configured shutdown budget.

##### Scenario: Schema transition while serving

- WHEN the application role connects before initialization, below its revision floor, with an unsupported generation, or without metadata read access
- THEN /readyz returns 503 within the #2 deadline and /livez returns 200.
- WHEN a migration brings that same database to a supported generation and sufficient revision
- THEN the running service returns 200 on /readyz without restarting, including an old service against a compatible expansion.
- WHEN connectivity fails or shutdown begins during a successful probe
- THEN readiness withdraws within the existing deadline, connectivity recovery restores readiness while serving and termination completes within the #2 drain budget.

Frozen by: `backend/tests/integration/readiness_test.go` (planned characterization on the implemented #2 base, reuse its actual test path when available).

## 📝 Verification and quality gates

Use #2's pinned PostgreSQL 18.7 image digest and Testcontainers Go module, actual service process, release command and distinct database logins. Assertions derive expected versions, rows and privilege outcomes independently of generated code. Map issue criteria in tracker order.

| Criterion | Required executable evidence |
|---|---|
| 1. Fresh install | Run pinned goose validate, apply production Up to empty storage, check exact revision through the provider and read the singleton through generated SQL. In the rehearsal, insert a fixed value at revision A and expect that literal from the checked-in reader. |
| 2. Role isolation | Use actual migrator and application connections. Assert the known query result and insufficient-privilege errors on protected DDL and metadata writes. |
| 3. Upgrade and rollback | Seed A, upgrade to B with generation unchanged. Freeze A's reader and floor independently of B. Execute the A/B/C matrix, including the transition with C embedded and floor B. Rehearse B down to A and back up. Inspect column definition, generation, effective revision and retained A rows at each boundary. After the first release use its tagged migrations and previous artifact/query contract. |
| 4. Contention and failure | Hold the first runner inside a controlled migration, confirm the granted advisory key and holder PID in pg_locks, start the competing process and verify it cannot reach validation or mutate history before release (the locker polls pg_try_advisory_lock), then release. Verify serialized success or bounded timeout followed by no-op retry. Also terminate the lock holder and verify lock release, transactional recovery and retry. Race older and newer bundles in both orders. Inject an unknown revision and a gap. A stale operator or divergent prefix must exit nonzero before mutation. Compare revision history and catalog to an explicit object inventory. |
| 5. Backup | Verify the isolated restore and a failed restore as specified above. Record source and target identities and independently read restored data with the old role. |
| 6. CI drift | Pin Goose and sqlc versions/checksums. In a clean checkout run validation and regeneration, fail on tracked changes and new untracked outputs. Diff published paths and bytes against a trusted release tag explicitly fetched during CI checkout. OM can use an already verified local baseline. If unavailable, fail with its expected ref and the exact fetch command to retry online. Never report a pass after skipping the comparison. Until the first release use a named immutable fixture baseline. Negative controls cover edited/deleted/renamed migration, backdated revision, stale generated file and query incompatible with the upgraded schema. |
| 7. Schema readiness | Exercise all Delta states with the application login, including unknown generation, zero/missing history, missing marker and permission failure. Keep the same process across failed and restored probes. Verify liveness and #2's shutdown race. |

Expose a deterministic root database validation command for generation, migration validation and baseline checks. Append it after #2's check:go in Open Mercato and reuse it in CI. Keep #2's frontend and per-file Go unit gates and documented coverage limitations. Run real-database checks through a separate reproducible Docker integration command/job required by CI. Integration coverage does not replace unit evidence. QA uses #2's native environment scripts, descriptor and owned teardown. Record evidence with the existing OM review/QA procedure. Guest hash routes, subpath and locale keep their current browser checks. [SDLC](../../SDLC.md) · [Review criteria](../../CODE_REVIEW.md)

## 📋 Phasing

Deliver the operator and its proof first. Enable schema-dependent traffic admission after the environment can initialize itself. Complete the delivery with rollback and restore evidence. Each phase supports the same maintainer decision about whether an upgrade is safe to release.

## 📋 Implementation Plan

1. **Establish the baseline.** Wait for implemented #2 and the applicable SDD approvals. Resolve actual command names, health tests, released migration reference and capability names against that base. Pin tools and configure the production schema stream and generated metadata reader. Verify a fresh install and deterministic generation.
2. **Prove the operator.** Add separate role bootstrap and locked runner, fixture SQL and generated queries. Exercise migration atomicity, competing release targets, session loss, failed migration and safe retry. Verify production bundle isolation and all role denials. Make fresh local/QA startup run migrations before readiness polling.
3. **Characterize before changing health.** Commit a passing test of #2's connectivity-only readiness, outage recovery, liveness and shutdown on unchanged service code. Reuse or reconcile the Frozen by path with the landed #2 suite.
4. **Enforce the generation interval and required revision.** Extend the same test and handler with the bounded generation/floor check. Run actual-role probes across initialization, supported expansion, incompatible generation, permission failure, later recovery and draining. Validate clean and reused QA environments.
5. **Rehearse release and recovery.** Run the full A/B/C compatibility matrix, reversible cycle, isolated restore and negative controls. Publish the exact operator/rollback commands, privilege bootstrap, release reference and verification evidence in the repository's existing operator documentation. Connect shared validation and the required CI integration job.
6. **Archive the Delta.** On the implementation PR apply these two Delta blocks to their respective capability files under `.ai/specs/capabilities/`. Preserve #2's remaining requirements and the dated specification. Verify the archive against the delivered behavior.
