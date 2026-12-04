# Verify a PostgreSQL upgrade and recover the previous application

Extends: .ai/specs/2026-12-04-full-stack-foundations.md

Extends: .ai/specs/2026-12-04-full-stack-development-baseline.md

Extends: .ai/specs/implemented/2026-12-04-engineering-standards.md

## 📝 TLDR

Maintainers need to prove that a new service and its rollback candidate can serve against the expanded database. [E06-S02 / issue #3](https://github.com/zocimek/pudelkowo/issues/3) will exercise the release migration, application-role queries and readiness, and isolated recovery with synthetic data on PostgreSQL 18.7. D05 and D06 place this rehearsal in Engineering Foundations before catalog imports, profile synchronization or submission writes depend on it. [Product Brief](product-brief.md) · [Backlog](backlog.md)

## 📝 Prior spec drift

The inspected checkout at b0ef985 contains the root Vite application and frontend CI. It has no tracked backend module. Issue #2 is an open prerequisite whose execution spec defines the expected Go composition root, bounded pgxpool, connectivity probe, shutdown budget, QA startup and separate Testcontainers CI job. The schema check belongs to #3. Its bounded read under the application role must preserve #2's shutdown and connectivity semantics. [Current CI](../../.github/workflows/check.yml) · [OM validation](../agentic.config.json) · [Issue #2 review decision](briefs/2026-12-04-full-stack-development-baseline-review.md#final-revision-after-the-schema-readiness-ownership-decision)

## 📝 Decisions in play

The Product Owner chose a compatibility generation during the skeleton review. Each binary declares its supported generation and minimum required revision. This allows an old binary to recognize a future expansion and a new binary to reject a database still missing that expansion. D05 selects the modular monolith and D06 assigns migration proof to Foundations. D04 and R06 preserve local guest use. The initial rollback candidate and data are synthetic. Account retention, recovery targets and production backup operations remain with their launch owners. [Product Brief](product-brief.md) · [Engineering standards](implemented/2026-12-04-engineering-standards.md) · [Protected surfaces](../../BACKWARD_COMPATIBILITY.md)

## 📝 Architecture and data model

| Proposed location | Contract and consumer |
|---|---|
| `backend/db/migrations/` | One ordered stream of SQL files named with a unique 14-digit UTC timestamp and descriptive suffix. Goose owns migration history. Every release consumes the same embedded files as CI and local QA. Once published, file paths and bytes are immutable. New files sort strictly after the published tip. |
| `backend/sqlc.yaml` | One pinned generator configuration, PostgreSQL engine and pgx/v5 target. Read the ordered Goose Up schema directly. Configure each consuming module's named, parameterized SQL beside its adapter and generate into that adapter's private subpackage. Commit output. Review SQL and regenerate together. Use explicit columns, qualified names and bounded contexts. |
| Service composition root supplied by #2 | Construct one bounded application-role pgxpool and inject it. Budget connections across replicas and reserve capacity for operators. A future catalog adapter or profile writer can use its own generated queries against this pool. Keep pgx types inside adapters. Add an interface only at a consumer with a demonstrated need. |
| Application transaction boundary | The operation that needs atomicity begins a pgx transaction with explicit context and appropriate isolation (default read committed for this fixture). Bind every participating generated query to that same transaction using sqlc's generated binding. Commit once after the last successful operation. On error or cancellation, roll back with a bounded cleanup context and release the connection. Surface commit errors. An ambiguous commit outcome requires reconciliation before replay. Prove a second-operation failure leaves the first write absent and the pool usable. [sqlc transactions](https://docs.sqlc.dev/en/v1.31.1/howto/transactions.html) |
| `backend/cmd/migrate/` | Separate operator process takes a migrator-only connection setting and a bounded deadline. Use pgx's database/sql adapter for the Goose provider. Configure a PostgreSQL session advisory locker explicitly, with one stable lock ID shared across release versions. Hold it over discovery of pending revisions, application and bookkeeping for the whole run. Use direct session-preserving database connections. The service never receives the migrator credential. [Goose provider](https://pkg.go.dev/github.com/pressly/goose/v3#WithSessionLocker) · [PostgreSQL locker](https://pkg.go.dev/github.com/pressly/goose/v3/lock) |

**Persistent metadata.** The first production migration creates one migrator-owned compatibility table with a fixed singleton primary key and positive integer generation, seeded to 1. Its read contract survives binary rollbacks. The Goose history and singleton have independent purposes and no foreign-key relationship. Use sqlc for the singleton read and the module-owned fixture queries. Goose creates its history table outside the migration SQL seen by sqlc. For the combined readiness predicate, use one small, reviewed, parameterized pgx query in the health adapter to read both sources in a single statement snapshot. This avoids copying Goose DDL into the generator schema. Resolve the effective applied revision using the pinned Goose PostgreSQL store's applied/rollback semantics, qualified to the configured metadata schema. Cross-check against provider status after up/down/up. A zero/missing revision, missing singleton or unreadable metadata fails closed. Require the generation to match and the effective revision to meet the binary's embedded floor. Timestamp ordering is valid only for a contiguous applied prefix. The release runner rejects divergent or missing published history before advancing.

**Synthetic fixture.** Package a frozen previous-version reader and test migrations under Go testdata. Add an isolated fixture schema with a table keyed by integer ID and an explicit text value, then an additive migration introducing a nullable column. Keep test SQL, generated test bindings and synthetic rows out of the service and release migration bundle. Use disposable rehearsal bundles made of the exact production migration files plus ordered fixture revisions. Separately verify the unmodified production bundle and its actual binary floor on a fresh instance. Future product schema changes belong to their consuming feature specifications.

## 📝 Release and recovery contracts

1. An environment owner provisions roles and a private target schema before running Goose. The migrator owns its schema, tables and history. The runtime has CONNECT, required schema USAGE, SELECT on readiness metadata and only the DML required by its named queries. Remove inherited/public CREATE on reachable schemas and database, unsafe search paths and membership in owner roles. Check effective privileges using actual logins. Runtime must fail to create a permanent table, alter the fixture table, write history or change generation. Grant future table/sequence privileges deliberately. Bootstrap and restore credentials stay outside the service.
2. Run the operator once before admitting the new binary. Exit successfully on a clean database upgraded to target or a repeated run already at target. A lock timeout or SQL failure exits nonzero with stage and revision and without connection strings or SQL values. Prefer transactional Goose Up and Down. An exception requires a documented partial-state detector, bounded repair procedure and failure rehearsal before publication. After transactional failure, compare physical objects and history to the last successful revision. Correct a transient prerequisite and retry the same bytes. Halt release for a deterministic error in a published file until a reviewed recovery path exists.
3. Deploy expansion first, retaining all objects and semantics used by the rollback candidate. Keep the generation unchanged. Exercise previous and candidate queries and probes on the upgraded schema before routing. Roll back by redeploying the verified previous binary against that database. Drain incompatible binaries and explicitly close the rollback window before contraction. Advance generation atomically with an incompatible change. Plan a compatible transition binary or an explicit maintenance window for the cutover. A binary rollback across that boundary needs a separately rehearsed recovery plan.
4. QA and developer startup must run the same operator recipe before #2 waits for ready status. Reuse its ownership, network, deadline and teardown contracts. Keep liveness independent. Use one overall readiness deadline for acquisition, connectivity and compatibility and recheck serving state before a 200. Outages, timeouts, permission failures and draining return #2's generic 503. Recheck on later probes so recovery is visible without restarting.
5. Before expansion, use version-matched PostgreSQL tools to create a custom-format pg_dump of the fixture database with its committed sentinel. Restore into a newly provisioned, separately identified empty database in a second Testcontainer with the necessary roles already created. Use pg_restore with exit-on-error and preserve ownership and ACLs. Check captured revision, generation, sentinel, old query, readiness and role restrictions before declaring success. A corrupt archive or wrong target aborts and leaves the source untouched. Never point automated restore at developer or production storage. Restrict temporary archives to the run and delete on teardown. A production restore discards writes after the backup unless separately reconciled. It requires operator authorization before traffic cutover. [PostgreSQL restore](https://www.postgresql.org/docs/18/app-pgrestore.html)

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
| 2. Role isolation | Use actual migrator and application connections. Assert positive query and transaction outcomes and insufficient-privilege errors on protected DDL and metadata writes. |
| 3. Upgrade and rollback | Seed A, upgrade to B with generation unchanged. Freeze A's reader and floor independently of B. Test old and new binaries/fixtures on B and reject the new floor on A. Rehearse B down to A and back up. Inspect column definition, generation, effective revision and retained A rows at each boundary. After the first release use its tagged migrations and previous artifact/query contract. |
| 4. Contention and failure | Hold the first runner inside a controlled migration, observe the second waiting on the same database lock, then release. Verify serialized success or bounded timeout followed by no-op retry. Also terminate the lock holder and verify lock release, transactional recovery and retry. Compare revision history and catalog to an explicit object inventory. |
| 5. Backup | Verify the isolated restore and a failed restore as specified above. Record source and target identities and independently read restored data with the old role. |
| 6. CI drift | Pin Goose and sqlc versions/checksums. In a clean checkout run validation and regeneration, fail on tracked changes and new untracked outputs. Diff published paths and bytes against an independently fetched trusted release tag, fail closed on a missing expected ref. Until the first release use a named immutable fixture baseline. Negative controls cover edited/deleted/renamed migration, backdated revision, stale generated file and query incompatible with the upgraded schema. |
| 7. Schema readiness | Exercise all Delta states with the application login, including unknown generation, zero/missing history, missing marker and permission failure. Keep the same process across failed and restored probes. Verify liveness and #2's shutdown race. |

Expose a deterministic root database validation command for generation, migration validation and baseline checks. Append it after #2's check:go in Open Mercato and reuse it in CI. Keep #2's frontend and per-file Go unit gates and documented coverage limitations. Run real-database checks through a separate reproducible Docker integration command/job required by CI. Integration coverage does not replace unit evidence. QA uses #2's native environment scripts, descriptor and owned teardown. Record evidence with the existing OM review/QA procedure. Guest hash routes, subpath and locale keep their current browser checks. [SDLC](../../SDLC.md) · [Review criteria](../../CODE_REVIEW.md)

## 📋 Phasing

Deliver the operator and its proof first. Enable schema-dependent traffic admission after the environment can initialize itself. Complete the delivery with rollback and restore evidence. Each phase supports the same maintainer decision about whether an upgrade is safe to release.

## 📋 Implementation Plan

1. **Establish the baseline.** Wait for implemented #2 and the applicable SDD approvals. Resolve actual command names, health tests, released migration reference and capability names against that base. Pin tools and configure the production schema stream and generated metadata reader. Verify a fresh install and deterministic generation.
2. **Prove the operator.** Add separate role bootstrap and locked runner, fixture SQL and generated queries. Exercise transaction success, rollback, cancellation, concurrent runners, failed migration and safe retry. Verify production bundle isolation and all role denials. Make fresh local/QA startup run migrations before readiness polling.
3. **Characterize before changing health.** Commit a passing test of #2's connectivity-only readiness, outage recovery, liveness and shutdown on unchanged service code. Reuse or reconcile the Frozen by path with the landed #2 suite.
4. **Enforce the chosen generation.** Extend the same test and handler with the bounded generation/floor check. Run actual-role probes across initialization, supported expansion, incompatible generation, permission failure, later recovery and draining. Validate clean and reused QA environments.
5. **Rehearse release and recovery.** Run the full A/B compatibility matrix, reversible cycle, isolated restore and negative controls. Publish the exact operator/rollback commands, privilege bootstrap, release reference and verification evidence in the repository's existing operator documentation. Connect shared validation and the required CI integration job.
6. **Archive the Delta.** On the implementation PR apply these two Delta blocks to their respective capability files under `.ai/specs/capabilities/`. Preserve #2's remaining requirements and the dated specification. Verify the archive against the delivered behavior.
