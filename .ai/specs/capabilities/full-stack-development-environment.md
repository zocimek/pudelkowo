# Capability: full-stack-development-environment

Contributors can start, verify and stop an isolated full-stack development environment.

## Requirement: Reproducible isolated development stack

A contributor SHALL be able to start, verify and stop the web client, service and database from the documented checkout.

### Scenario: Starting and stopping a QA run beside a developer environment

- WHEN a contributor invokes QA startup twice in one checkout and then stops the owned QA environment
- THEN both invocations identify the same healthy environment and ports, stop releases only owned QA resources, and the developer database retains its volume and sentinel data.

## Requirement: Dependency-aware service health

The service SHALL expose independent liveness and readiness, require a reachable compatible schema to accept traffic, and terminate within its configured shutdown budget.

### Scenario: Schema transition while serving

- WHEN the application role connects before initialization, below its revision floor, with an unsupported generation, or without metadata read access
- THEN /readyz returns 503 within the #2 deadline and /livez returns 200.
- WHEN a migration brings that same database to a supported generation and sufficient revision
- THEN the running service returns 200 on /readyz without restarting, including an old service against a compatible expansion.
- WHEN connectivity fails or shutdown begins during a successful probe
- THEN readiness withdraws within the existing deadline, connectivity recovery restores readiness while serving and termination completes within the #2 drain budget.

Frozen by [service outage, recovery and shutdown](../../../backend/integration/service_test.go) and [schema readiness](../../../backend/integration/schema_readiness_test.go). The [release matrix](../../../backend/integration/release_matrix_test.go) exercises the same services across expansion and contraction.

Sources: .ai/specs/2026-12-04-full-stack-development-baseline.md and .ai/specs/2026-12-05-postgresql-upgrade-and-recovery.md
