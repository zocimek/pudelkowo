# Explicitly authorized synthetic family handoff

Owner approved this increment. Separate worktree and branch at a13789850cfce0d583fdad75354f104714d70a200e869b819bcf50c1b804cb42. See PLAN for scope. Use only disposable synthetic data. Next: first implementation task, independent from #31 wiring.

## FAM-1

[Family access v1](../../../contracts/family-access/v1/README.md) defines the fixture grant, account-kind activation, picker proof, alias retry and context transitions. It links the OpenAPI contract and compatible migration. The existing individual contract, handlers, migrations and browser caller are the compatibility baseline.

The PostgreSQL upgrade test opens a legacy session and issues an enrollment challenge before applying the migration. It exercises the original handlers after upgrade and probes role, ownership, idempotency and proof constraints. Contract tests exercise the schema and generated Echo binding. FAM-2 owns live authorization, transactional replay and two-tab tests. FAM-3 owns the browser journey. Opus 5.5 requested changes at `21601c6`. The corrections below are pending exact-head re-review.

## FAM-1 review corrections

FAM-2 and FAM-3 share the [family-first discovery, security and recovery contract](../../../contracts/family-access/v1/README.md). Keep reciprocal kind denial on discovery, and reuse the documented #31 account-security and own-mailbox reset operations. The bindings change descriptions only. The checkout QA database target moves to `20261209000200`, which permits either proof scope only while the family has no active learner. Use byte-ordered aliases with UUID ties for the roster.

The upgrade suite exercises existing individual password confirmation, revoke-others and email reset after both family migrations. Contract tests exercise both discovery routes, the exact fallback condition and two-tab response projections. Live family service and browser acceptance remain with FAM-2 and FAM-3.
