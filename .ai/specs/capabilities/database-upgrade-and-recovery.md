# Capability: database-upgrade-and-recovery

## Requirement: Serialized recoverable schema upgrades

Maintainers SHALL be able to apply a published schema with the migrator role and verify its data through typed application-role queries.

### Scenario: Fresh installation and competing release runners

- WHEN two independent processes target a fresh PostgreSQL 18.7 instance and one holds the release lock
- THEN the other waits or times out within its budget, each revision applies once, and retry ends at the expected revision with matching objects and query result.

Verified by [fresh installation](../../../backend/integration/migrations_test.go) and [competing releases](../../../backend/integration/operator_test.go).

### Scenario: Failed migration and recovery

- WHEN an injected transactional failure occurs after an observable DDL statement and before revision completion
- THEN the statement rolls back, the previous revision and rows survive, and after the transient fault is cleared the identical bundle succeeds.

Verified by [operator recovery](../../../backend/integration/operator_recovery_test.go).

### Scenario: Rollback rehearsal and isolated restore

- WHEN a fixture expands, the previous reader returns, a reversible fixture runs down/up, and a pre-upgrade dump is separately restored
- THEN the previous reader returns the original sentinel on the expanded schema, the reversible cycle preserves applicable rows, and the isolated copy matches pre-upgrade revision, privileges and data.

Verified by the [release matrix](../../../backend/integration/release_matrix_test.go) and [isolated restore](../../../backend/integration/restore_test.go).

Source: .ai/specs/2026-12-05-postgresql-upgrade-and-recovery.md
