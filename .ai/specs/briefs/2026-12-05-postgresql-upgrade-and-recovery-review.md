# PostgreSQL upgrade and recovery specification review

Reviewed file: [.ai/specs/2026-12-05-postgresql-upgrade-and-recovery.md](../2026-12-05-postgresql-upgrade-and-recovery.md)

Author: Codex, GPT-6 family. The session does not expose the exact author model ID.

The owner selected a compatibility generation during interactive skeleton review. The specification pairs it with the minimum revision required by each binary.

| Git blob | Fresh-context reviewer selected by runner | Verdict and disposition |
|---|---|---|
| db9844c3af7e0bb97e0edb2ecd380aa9e5cd652f | gpt-6.1-sol | Approve. No material findings on scope, the seven issue criteria, dependency ownership or the cited library contracts. |
| ef263b85c9ea9f21ca107fd3ca3799986e65689b | gpt-6.2-astra | Proceed. No material findings. Reviewed the revised text after the author clarified how the health adapter can read Goose-owned history outside the sqlc schema input. |

The reviewers assessed the proposed behavior. The Go service, migrations and restore rehearsal await implementation. Content review is complete. Formal distinct-model evidence remains pending under [SDLC](../../../SDLC.md#specification-review) because the exact author model ID is unavailable. Before implementation confirm the applicable foundations review and owner approvals and verify the landed #2 contracts.

## Claude review dispositions

Claude Opus 5.5 (`claude-opus-5-5`) requested changes on commit `48e9289a`, spec blob SHA-256 `f686aba01320a434b701ae3d166b65f9ef102979161ece88c324671d9f94e014`. That cross-vendor review supersedes the earlier content verdicts for this revision. The owner accepted the direction, including the adjacent-generation transition, atomic Up/Down semantics, role design and business-transaction deferral. [Independent review with all ten findings](https://github.com/zocimek/pudelkowo/pull/8#pullrequestreview-6198550805)

| Finding | Disposition and implementation oracle |
|---|---|
| 1 · High · Generation and Down | Closed interval, A/B/C matrix and explicit irreversible Down. For the transactional SQL path Goose calls maybeInsertOrDelete on the same transaction. DDL isolation stays off. Inspect schema, marker and version after failure, Down and re-Up. [Runner v3.30.2](https://github.com/pressly/goose/blob/v3.30.2/provider_run.go) |
| 2 · Medium · Revision floor | Adapted the proposed derivation. A transition that embeds C would fail readiness at B if the tip were its floor. Declare minimumRevision=B separately, validate it against embedded sources and run its actual queries at B and C. The independently expected matrix detects an excessive floor and a missing expansion dependency detects a stale floor. |
| 3 · Medium · Readiness metadata | Qualified max(version_id) and singleton in one snapshot, characterized against Store.GetLatestVersion. The zero seed, deleted Down row and missing/denied metadata have explicit outcomes. Source correction: GetVersions initializes with useLocker=false, while Status and GetDBVersion request locking. All can initialize metadata. [Provider](https://github.com/pressly/goose/blob/v3.30.2/provider.go) · [PostgreSQL dialect](https://github.com/pressly/goose/blob/v3.30.2/internal/dialects/postgres.go) |
| 4 · Medium · Divergent history | Pre/post reads outside Goose leave a race and HasPending can take the no-op exit before provider locking. One physical session owns one advisory lock across the complete prefix check, targeted Up and postcondition. Disable both provider lockers, prevent reconnect and return each lease before Goose needs it. Require a stale-bundle race, unknown version, gap, no-op and loss-of-session test. The CI baseline owns byte immutability. [Goose provider](https://github.com/pressly/goose/blob/v3.30.2/provider.go) · [pgx stdlib](https://github.com/jackc/pgx/blob/v5.12.0/stdlib/sql.go) |
| 5 · Medium · Grants | Stable NOLOGIN groups and environment login membership. SET ROLE before Goose initializes. Grant SELECT per metadata object, test effective role escalation and DDL/DML denials. Permanent creation and default TEMP are separate privileges. [PostgreSQL privileges](https://www.postgresql.org/docs/18/ddl-priv.html) |
| 6 · Medium · Business transactions | Removed multi-write/replay design and its test steps. For pgx v5.12.0 a ROLLBACK command tag yields ErrTxCommitRollback. On an execution error pgx closes the connection if transaction status is not idle. SafeToRetry addresses failure before sending bytes. A generic COMMIT error classification would overstate the contract. The first writing feature owns its recovery semantics. [pgx transactions](https://github.com/jackc/pgx/blob/v5.12.0/tx.go) · [Retry predicates](https://github.com/jackc/pgx/blob/v5.12.0/pgconn/errors.go) |
| 7 · Medium · Restore target | Both recipes require a newly provisioned empty database on a different verified cluster and run the pinned tools with a single transaction. Reject same/unknown/nonempty target before restore. Exercise a failed archive and inspect the target. [pg_restore](https://www.postgresql.org/docs/18/app-pgrestore.html) |
| 8 · Low · Observable contention | Observe the granted advisory key and holder PID, competing process progress and final state. A polling contender need not appear as a waiting lock row. Set an acquisition budget inside the command deadline. [Goose PostgreSQL locker](https://github.com/pressly/goose/blob/v3.30.2/lock/postgres.go) |
| 9 · Low · Scope and alternatives | Added the maintainer problem, compared provider inspection with one read-only query and compared session locking with the table lease. Production scheduling and recovery policy remain with operations. |
| 10 · Low · Offline validation | CI fetches the trusted ref. OM may use the verified local baseline, or fails with the missing ref and recovery command. A skipped comparison cannot pass. |

The cited source pins describe the proposed implementation baseline. Verification here covers the specification and library source. Execution against PostgreSQL, the candidate binary and the landed #2 contracts belongs to the implementation PR.

## Candidate for independent re-review

Specification blob (Git SHA-256): `4351c4454ddba2fc3ddb7b5013c586a21da93607087d17df7787966b2e0f7531`. Revision author: Codex (GPT-6 family, exact ID unavailable). Fresh-context content reviewer selected by runner: `gpt-6.2-astra`. **Pass, no material findings.** The reviewer checked the range/floor matrix, single-session lock, migration and restore failure scenarios, library sources and #2 dependency. Claude's verdict above concerns the previous blob. The revised spec remains In review for a new independent verdict and owner approval before implementation.
