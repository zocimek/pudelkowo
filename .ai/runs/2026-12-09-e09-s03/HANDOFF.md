# Explicitly authorized synthetic family handoff

Owner approved this increment. Separate worktree and branch at a13789850cfce0d583fdad75354f104714d70a200e869b819bcf50c1b804cb42. See PLAN for scope. Use only disposable synthetic data. Next: first implementation task, independent from #31 wiring.

## FAM-1

[Family access v1](../../../contracts/family-access/v1/README.md) defines the fixture grant, account-kind activation, picker proof, alias retry and context transitions. It links the OpenAPI contract and compatible migration. The existing individual contract, handlers, migrations and browser caller are the compatibility baseline.

The PostgreSQL upgrade test opens a legacy session and issues an enrollment challenge before applying the migration. It exercises the original handlers after upgrade and probes role, ownership, idempotency and proof constraints. Contract tests exercise the schema and generated Echo binding. FAM-2 owns live authorization, transactional replay and two-tab tests. FAM-3 owns the browser journey. Independent FAM-1 phase review remains pending.
