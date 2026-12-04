# Start and verify the full-stack development baseline

Extends: .ai/specs/2026-12-04-full-stack-foundations.md

Extends: .ai/specs/implemented/2026-12-04-engineering-standards.md

Status: execution specification for E06-S01, submitted for review. [GitHub issue #2](https://github.com/zocimek/pudelkowo/issues/2)

## 📝 TLDR

A contributor should be able to start the existing web client, one Go 1.27.4 / Echo v5.4.7 service and an isolated PostgreSQL 18.7 development database from a clean checkout, then verify and stop them. CI and Open Mercato should exercise the same checks. The production web build must still open a guest deep link under a deployment subpath and restore the saved locale. [Product Brief, D04–D06 and R06](product-brief.md)

## 📝 Prior spec drift

The full-stack topology in the parent specification is prospective. The current root npm package runs Vite. The React shell resolves hash navigation and reads the existing language key. CI verifies the frontend and launches a production preview for three browser engines. Open Mercato currently runs two npm validation commands. The repository has no Go service or PostgreSQL lifecycle to migrate. [Web shell](../../src/App.tsx) · [Locale storage](../../src/localePreference.ts) · [CI](../../.github/workflows/check.yml) · [Playwright](../../playwright.config.ts) · [Open Mercato](../agentic.config.json)

## Scope and evidence of completion

- A documented local workflow starts the root web client, the service under `backend/` with explicit constructors and a composition root, and an isolated database. Verify versions, required configuration, readiness, shutdown and teardown ownership.
- A database outage withdraws readiness while liveness continues. Exercise recovery and bounded shutdown against the running service. Check the existing guest routes and language preference on the built frontend. [Compatibility contract](../../BACKWARD_COMPATIBILITY.md)
- Preserve frontend gates and extend CI and the Open Mercato test environment with reproducible Go formatting, vet, lint, unit, native race and vulnerability checks. Keep the per-file 100% meaningful unit coverage requirement. Enforce supported metrics with established tools, exercise a failing coverage control and distinguish measured metrics from limitations supported by targeted assertions or review.
- Issue #3 consumes the Go module, database configuration and validation entry points for its migration and recovery fixture. Issue #4 consumes the Echo composition root and validation entry points for its typed contract fixture. Both can proceed independently after #2. Database migrations, application schemas, generated API contracts, learner features and deployment each belong outside this story. [Database fixture](https://github.com/zocimek/pudelkowo/issues/3) · [API fixture](https://github.com/zocimek/pudelkowo/issues/4)

The service lifecycle and its verification deliver one contributor outcome. The accepted backlog already separates the two independently deliverable fixtures. No product decision is needed to keep that boundary. Implementation remains subject to the [foundations review record](briefs/2026-12-04-full-stack-foundations-review.md) and the [SDD review gate](../../SDLC.md#specification-review).

## 📝 Architecture and operating contract

The root npm package continues to own the web client. From a clean checkout the contributor installs the locked Node dependencies with the repository Node version, installs the pinned Go toolchain and Docker Compose, starts the database through Compose and runs the service locally. Document the root working directory, exact commands, required settings, tool checksums or image digest, URLs, expected probe statuses, stop and restart in the README. Preserve the existing standalone frontend entry point. Full-stack startup must also work from a clean checkout without any locally installed PostgreSQL server.

One Go module under `backend/` has a service entry point under `cmd/`. Its composition root reads typed settings, constructs a bounded pgx/v5 pool, wires the probe handlers into Echo v5, handles signals and closes resources. Pass a bounded ping operation to readiness so its failure cases can be tested without Docker. Skip generic repositories, empty product modules and schema probing until a schema exists. #3 can add its separate migration command and schema compatibility check. #4 can register generated transport at the same HTTP composition boundary. Neither owns the operational probes.

| Boundary | Contract and acceptance check |
|---|---|
| Configuration | Require an explicit database connection setting. Validate listener address, positive pool limits and positive probe/drain durations before binding. Document local loopback defaults and units. An invalid setting exits nonzero with its setting name and no secret values. Use structured allowlisted logs. Keep test credentials and connection strings out of version control, descriptors, HTTP responses and logs. |
| Health | Reserve operational GET routes `/livez` and `/readyz` on the service. Liveness returns 200 while serving, independent of PostgreSQL. Readiness returns 200 only while accepting work and a database ping completes within its configured deadline. Otherwise return 503 with a short generic response. An unavailable database at startup or a later outage leaves the process live. Restoring connectivity restores readiness without a restart. No migration version is required to start #2. |
| Shutdown | On cancellation or termination, withdraw readiness before draining HTTP work. Time-bound outstanding probes and requests, cancel remaining work at the drain deadline, close the pool and exit. During drain, a reachable readiness endpoint returns 503. Once the listener closes, connection refusal is expected. Verify process exit against the configured overall shutdown budget with stated test-runner timing tolerance. |
| Local isolation | Bind the dev database to loopback. Keep developer data in a named volume across ordinary stop/start. Allocate a distinct Compose project, owned resources and available loopback ports per automated run. Never reset a database identified only by a connection string. A port collision or failed startup must report the affected service and clean up only resources created by that run. Compose project names isolate resources; host ports still require independent allocation. [Compose project names](https://docs.docker.com/compose/how-tos/project-name/) |
| Browser and QA | Keep Vite relative assets, the current static guest entry and the existing loopback restriction on shared Playwright previews. In development proxy the operational paths to the local service when needed. For QA, have the native Open Mercato launchers provision the stack, wait for the real app and API readiness, and emit the runtime descriptor at `.ai/qa/test-env.json`. The descriptor reports the browser URL and service health without credentials. Preserve ownership, reuse and teardown across supported shell entry points. Two parallel runs must leave each other's services and the developer volume intact. [Test environment workflow](../../.agents/skills/om-prepare-test-env/SKILL.md) |

## 📝 Delta

### Capability: full-stack-development-environment

#### ADDED Requirement: Reproducible isolated development stack
A contributor SHALL be able to start, verify and stop the web client, service and database from the documented checkout.

##### Scenario: Starting and stopping a QA run beside a developer environment
- WHEN a contributor starts a fresh QA run and subsequently stops it
- THEN its preview and healthy API are discoverable during the run, its owned resources are released on stop, and the developer environment retains its data.

#### ADDED Requirement: Dependency-aware service health
The service SHALL expose independent liveness and readiness and terminate within its configured shutdown budget.

##### Scenario: Dependency outage, recovery and stop
- WHEN PostgreSQL stops accepting connections and later recovers while the service is running
- THEN liveness remains healthy, readiness reports failure within the probe deadline and recovers after connectivity returns.
- WHEN the service receives a termination signal during a probe
- THEN it withdraws readiness and exits within the documented bound.

## 📝 Verification and failure evidence

| Issue #2 criterion | Evidence required from the implementation PR |
|---|---|
| Clean checkout | Exercise documented startup using Go 1.27.4, Echo v5.4.7 and PostgreSQL 18.7. Verify actual versions, listening addresses, health, repeated startup and stop. Repeat a partial failure with an occupied port and verify ownership-safe recovery. |
| Dependency outage | On a disposable instance, exercise initial absence, recovery, loss after readiness and shutdown during an outstanding probe. Capture HTTP status, elapsed time and process termination. Unit tests use controlled ping and cancellation outcomes. Real-process checks are integration evidence. |
| Guest compatibility | Serve the built assets under an actual non-root prefix. Open the existing exercise hash URL directly, reload with the existing `pudelkowo-language` preference and verify the exercise heading and document language in Chromium, Firefox and WebKit. Retain the denied-storage fallback. Existing tests navigate from the host root, so a root-only preview cannot establish the subpath criterion. Exercise static guest access with the API stopped. [Existing browser tests](../../tests/e2e/shell.spec.ts) |
| Repeatable gates | Retain the existing npm checks, integration suite, build and browser engines. Expose a root Go validation entry point shared by GitHub Actions and the ordered Open Mercato validation commands. Run formatting in check mode, vet, pinned compatible golangci-lint, unit coverage, native race detection and govulncheck. Keep the process/real-PostgreSQL smoke test separately identifiable. The PR documents prerequisites and pins and proves both entry paths fail on a representative failing check. |
| Coverage | Keep Vitest's per-file 100% gates. Run Go unit tests with an explicit package scope and a fresh coverprofile. Inspect native statement/block and per-function reports using Go tools. Use an existing pinned checker for enforceable per-file thresholds, validating its denominator and precision with a negative control that leaves a measurable block uncovered. A missing profile, omitted testable file or failed threshold must fail CI. Show the failing control and the passing restored build. Publish unit coverage separately from process, race and browser results. [Go coverage reports](https://go.dev/doc/build-cover) · [Candidate threshold checker](https://github.com/vladopajic/go-test-coverage) |

The per-file target covers statements, branches, functions and lines in new testable logic. Report the exact metric, scope and tool for each automated result. A function's statement coverage does not measure branch coverage. Verify any additional analyzer against independent fixtures before attributing branch or line percentages to it. For unsupported metrics, record the limitation with focused assertions for errors, short circuits, recovery and boundaries. Use a single missed-outcome negative control to verify enforcement, without a custom coverage framework or exhaustive manual ledger. Keep handwritten startup, configuration and adapter decisions in scope.

## 📋 Phasing

One contributor-facing capability ships through the #2 implementation PR. The steps below preserve a runnable web client throughout. Operational settings and probe paths are development contracts. Deployment, learner data and product endpoints have separate owners.

## 📋 Implementation Plan

1. **Freeze the guest path.** Run the current web gates on unchanged code. Add the real-subpath production check and verify it against the existing frontend before adding service dependencies.
2. **Bring up the baseline.** Add the one Go module, local database descriptor, typed settings, probes and shutdown. Pair each failure outcome with a focused unit or integration test. Demonstrate portable clean startup, loss and restoration of connectivity and bounded exit. Keep schema creation outside startup.
3. **Make verification reproducible.** Wire pinned tooling, per-file coverage and the disposable smoke test into root commands, CI and Open Mercato. Exercise the missing-coverage control, two isolated runs, partial startup failure and normal teardown. Retain the existing standalone frontend gates.
4. **Document and rehearse.** Update README, applicable contributor/engineering instructions and the static-only QA assumption in SDLC. Have a second checkout follow startup, failure recovery and shutdown. To roll back the baseline, stop owned processes, preserve the developer volume, and revert the service and validation wiring together. Verify the standalone frontend build, deep links and locale again.
5. **Archive the Delta.** On the implementing PR, after its scenarios pass, apply only the development-environment Delta to `.ai/specs/capabilities/full-stack-development-environment.md`. The dated specification remains at this path. E06-S02 and S03 can start independently from the verified baseline.
