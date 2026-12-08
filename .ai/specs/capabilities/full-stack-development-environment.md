# Capability: full-stack-development-environment

Contributors can start, verify and stop an isolated full-stack development environment.

## Requirement: Reproducible isolated development stack

A contributor SHALL be able to start, verify and stop the web client, service and database from the documented checkout.

### Scenario: Starting and stopping a QA run beside a developer environment

- WHEN a contributor invokes QA startup twice in one checkout and then stops the owned QA environment
- THEN both invocations identify the same healthy environment and ports, stop releases only owned QA resources, and the developer database retains its volume and sentinel data.

## Requirement: Dependency-aware service health

The service SHALL expose independent liveness and readiness and terminate within its configured shutdown budget.

### Scenario: Dependency outage, recovery and stop

- WHEN PostgreSQL stops accepting connections and later recovers while the service is running
- THEN liveness remains healthy, readiness reports failure within the probe deadline and recovers after connectivity returns.
- WHEN the service receives a termination signal during a probe
- THEN it withdraws readiness and exits within the documented bound.

Source: .ai/specs/2026-12-04-full-stack-development-baseline.md
