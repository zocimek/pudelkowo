# Start and verify the full-stack development baseline

Extends: .ai/specs/2026-12-04-full-stack-foundations.md

Extends: .ai/specs/implemented/2026-12-04-engineering-standards.md

Status: execution specification for E06-S01, submitted for review. [GitHub issue #2](https://github.com/zocimek/pudelkowo/issues/2)

## 📝 TLDR

A contributor should be able to start the existing web client, one Go 1.27.4 / Echo v5.4.7 service and an isolated PostgreSQL 18.7 development database from a clean checkout, then verify and stop them. CI and Open Mercato share the frontend and Go quality gates. CI also runs the disposable database smoke test. The production web build must still open a guest deep link under a deployment subpath and restore the saved locale. [Product Brief, D04–D06 and R06](product-brief.md)

## 📝 Prior spec drift

The full-stack topology in the parent specification is prospective. The current root npm package runs Vite. The React shell resolves hash navigation and reads the existing language key. CI verifies the frontend and launches a production preview for three browser engines. Open Mercato currently runs `npm run check`, `npm run test:e2e` and `npm run test:storybook`, in that order. The repository has no Go service or PostgreSQL lifecycle to migrate. [Web shell](../../src/App.tsx) · [Locale storage](../../src/localePreference.ts) · [CI](../../.github/workflows/check.yml) · [Playwright](../../playwright.config.ts) · [Open Mercato](../agentic.config.json)

## Scope and evidence of completion

- A documented local workflow starts the root web client, the service under `backend/` with explicit constructors and a composition root, and an isolated database. Verify versions, required configuration, readiness, shutdown and teardown ownership.
- A database outage withdraws readiness while liveness continues. Exercise recovery and bounded shutdown against the running service. Check the existing guest routes and language preference on the built frontend. [Compatibility contract](../../BACKWARD_COMPATIBILITY.md)
- Preserve frontend gates and extend CI and the Open Mercato test environment with reproducible Go formatting, vet, lint, unit, native race and vulnerability checks. Keep the per-file 100% meaningful unit coverage requirement. Enforce supported metrics with established tools, exercise a failing coverage control and distinguish measured metrics from limitations supported by targeted assertions or review.
- Issue #3 consumes the Go module, database configuration and validation entry points for its migration and recovery fixture. Issue #4 consumes the Echo composition root and validation entry points for its typed contract fixture. Both can proceed independently after #2. Database migrations, application schemas, generated API contracts, learner features and deployment each belong outside this story. [Database fixture](https://github.com/zocimek/pudelkowo/issues/3) · [API fixture](https://github.com/zocimek/pudelkowo/issues/4)

The service lifecycle and its verification deliver one contributor outcome. The accepted backlog already separates the two independently deliverable fixtures. No product decision is needed to keep that boundary. Implementation remains subject to the [foundations review record](briefs/2026-12-04-full-stack-foundations-review.md) and the [SDD review gate](../../SDLC.md#specification-review).

## 📝 Decisions in play

D04 and R06 preserve Polish-first guest access and browser-local guest data. D05 establishes the Go/Echo/PostgreSQL monolith alongside the root frontend. D06 makes #2 the shared prerequisite of the independently delivered #3 and #4 fixtures. The Product Owner owns these decisions. [Product Brief](product-brief.md)

## 📝 Architecture and operating contract

The root npm package owns the web client. The committed Compose file and README commands are the repository recipe for development and QA: install the locked Node dependencies, run the Go service locally and start PostgreSQL through Compose. Keep compiler, Echo and Go tool versions in the enforcing Go module/toolchain files, and pin the PostgreSQL multi-architecture image index digest in Compose for amd64 and arm64. CI verifies the effective versions. The README references those pins and declares the minimum tested Compose version, root working directory, exact commands, settings, URLs, probe results, stop and restart. Preserve standalone frontend startup. A clean checkout requires no host PostgreSQL installation.

One Go module under `backend/` has a service entry point under `cmd/`. Its composition root reads typed settings, constructs a bounded pgx/v5 pool, wires the probe handlers into Echo v5, handles signals and closes resources. Pass a bounded ping operation to readiness so its failure cases can be tested without Docker. Skip generic repositories, empty product modules and schema probing until a schema exists. #2 owns probe transport and connectivity. Issue #3 owns the schema compatibility predicate and its integration into this readiness handler. With connectivity healthy, an unsupported or uninitialized migration revision returns 503 from /readyz while /livez returns 200. After the database reaches a supported revision, readiness returns 200 without restarting the service. #3 exercises these states with the application database role against real PostgreSQL in Testcontainers. #4 can register its fixture at the same HTTP composition boundary and introduce a development proxy when a client consumes it.

| Boundary | Contract and acceptance check |
|---|---|
| Configuration | Require an explicit database connection setting. Validate listener address, positive pool limits and positive probe/drain durations before binding. Document local loopback defaults and units. An invalid setting exits nonzero with its setting name and no secret values. Use structured allowlisted logs. Keep credentials out of tracked files, HTTP responses and logs. See the runtime descriptor contract below for local discovery. |
| Health | Reserve operational GET routes `/livez` and `/readyz` on the service. Liveness returns 200 while serving, independent of PostgreSQL. Readiness returns 200 only while accepting work and a database ping completes within its configured deadline. Otherwise return 503 with a short generic response. An unavailable database at startup or a later outage leaves the process live. Restoring connectivity restores readiness without a restart. No migration version is required to start #2. |
| Shutdown | On cancellation or termination, withdraw readiness before draining HTTP work. Time-bound outstanding probes and requests, cancel remaining work at the drain deadline, close the pool and exit. Test an already accepted readiness request with a controlled pending ping: once draining starts, release the ping and verify that the handler rechecks serving state and returns 503 before the drain deadline. New connections may be refused as soon as the listener closes. Add no pre-drain delay. Verify process exit against the configured overall shutdown budget with stated test-runner timing tolerance. |
| Local isolation | Bind the developer database to loopback and preserve its named volume over stop/start. The native QA bootstrap lock, port discovery and descriptor own one QA environment per checkout or worktree. Give QA a checkout-specific Compose project distinct from the developer project. A second invocation in that checkout reuses the healthy environment. A second worktree may start its own. Stop uses recorded ownership, never a connection string or machine-wide cleanup. |
| Browser and QA | Generate and commit the native POSIX launchers `.ai/scripts/test-env-up.sh` and `.ai/scripts/test-env-down.sh` as wrappers around the same repository recipe. Preserve the native lock, reuse, readiness and teardown rules. The gitignored `.ai/qa/test-env.json` records the root loopback web preview in `baseUrl`, the preview process in `app`, an API service URL checked at `/readyz`, and the QA Postgres host/port and connection metadata in `services[].url/env`. Store any disposable password in the gitignored `credentialsFile` with a variable reference, never an inline password. Preserve native script, ownership, browser and runner fields. No login fixture is required. [Shared browser QA](../../SDLC.md#shared-browser-qa) |

## 📝 Delta

### Capability: full-stack-development-environment

#### ADDED Requirement: Reproducible isolated development stack
A contributor SHALL be able to start, verify and stop the web client, service and database from the documented checkout.

##### Scenario: Starting and stopping a QA run beside a developer environment
- WHEN a contributor invokes QA startup twice in one checkout and then stops the owned QA environment
- THEN both invocations identify the same healthy environment and ports, stop releases only owned QA resources, and the developer database retains its volume and sentinel data.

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
| Clean checkout | Verify the documented versions, addresses and health. With the Docker daemon unavailable, startup exits nonzero, identifies Docker as the unavailable prerequisite and leaves no running descriptor or orphaned processes. If a required module or tool download or image pull fails, identify the unavailable prerequisite, exit nonzero and leave no running descriptor. For a port collision at bind time, name the affected service. On partial startup failure, release only resources created during the failed attempt. Verify repeated QA startup reuses one environment. |
| Dependency outage | Use the Testcontainers Go Postgres module for disposable process tests and for the future #3 fixture. Run the built service process on a disposable container network with a stable database DNS alias and internal port 5432. Probe the service through its own unchanged mapped HTTP port. Start the service before PostgreSQL listens, then stop/start the same database container to exercise refusal and recovery. Independently pause/unpause the database during a live probe to exercise the ping deadline. Restore it in test cleanup even on assertion failure. For the smoke fixture use a 500 ms ping deadline, poll every second and require a 200 within five poll intervals after an independent database connection succeeds. Observe 503 within the ping deadline plus an explicit 500 ms runner allowance on timeout, and verify liveness throughout. Record process exit against a 5 s drain budget plus 1 s runner allowance. These are fixture bounds. |
| Guest compatibility | Extend the existing Playwright deployment setup to serve the production `dist/` on loopback at exactly `/pudelkowo/` from a static document root. Stage the build under that directory so the server handles the prefix as a real path and missing files return 404. Reuse the deployment suite’s saved-locale and denied-storage cases, including its request observer, and run both cases in Chromium, Firefox and WebKit with the API stopped. Open `/pudelkowo/#/exercise/mineral-label` directly, select EN, open Progress, use browser Back and reload the exercise. With available storage, verify the existing saved-locale key is honored and EN survives reload. With denied storage, verify the session warning and EN through Progress and Back, then verify the Polish fallback on reload. Preserve the existing deployment and root E2E assertions and keep `PUDELKOWO_QA_URL` root-only. For each engine, take an asset URL actually loaded by the exercise under `/pudelkowo/assets/` and issue direct HTTP requests to that URL and to `/assets/` with the same asset path, outside browser routing. Require HTTP 200 and 404 respectively. [Deployment tests](../../tests/storybook/deployment.spec.ts) · [Request observer](../../tests/storybook/deployment.ts) · [Browser configuration](../../playwright.storybook.config.ts) · [Root E2E assertions](../../tests/e2e/shell.spec.ts) |
| Repeatable gates | Preserve Open Mercato’s validation order of `npm run check`, `npm run test:e2e` and `npm run test:storybook`, then append `npm run check:go`. Preserve the existing CI Verify and Storybook jobs. CI invokes the same Go command. Run check-only formatting, vet, pinned golangci-lint, unit coverage, native race detection and govulncheck. Document a supported cgo-enabled runner, C compiler, pinned tool installation/cache and vulnerability database access. An unavailable vulnerability database makes the check fail with an actionable diagnostic; an offline run cannot claim a fresh passing scan. Keep the Docker/Testcontainers suite in a separate named CI job with its own reproducible command, outside default OM validation. Publish separate job results. |
| Coverage | Keep Vitest's per-file 100% gates. Run Go unit tests with an explicit package scope and a fresh coverprofile. Inspect native statement/block and per-function reports using Go tools. Use an existing pinned checker for enforceable per-file thresholds, validating its denominator and precision with a negative control that leaves a measurable block uncovered. A missing profile, omitted testable file or failed threshold must fail CI. Show the failing control and the passing restored build. Publish unit coverage separately from process, race and browser results. [Go coverage reports](https://go.dev/doc/build-cover) · [Candidate threshold checker](https://github.com/vladopajic/go-test-coverage) |

The per-file target covers statements, branches, functions and lines in new testable logic. Report the exact metric, scope and tool for each automated result. A function's statement coverage does not measure branch coverage. Verify any additional analyzer against independent fixtures before attributing branch or line percentages to it. For unsupported metrics, record the limitation with focused assertions for errors, short circuits, recovery and boundaries. Use a single missed-outcome negative control to verify enforcement, without a custom coverage framework or exhaustive manual ledger. Keep handwritten startup, configuration and adapter decisions in a unit-testable run function and cover them. Document a single mechanical entry-point exclusion for cmd/service/main.go only while it delegates directly to run and forwards the exit status.

## 📋 Phasing

One contributor-facing capability ships through the #2 implementation PR. The steps below preserve a runnable web client throughout. Operational settings and probe paths are development contracts. Deployment, learner data and product endpoints have separate owners.

## 📋 Implementation Plan

1. **Freeze the guest path.** Run the current web gates on unchanged code. Extend the existing deployment setup and guest cases with the exact production subpath, the matched HTTP asset checks and three-engine coverage. Verify both journeys with the API stopped before adding service dependencies.
2. **Bring up the baseline.** Add the one Go module, local database descriptor, typed settings, probes and shutdown. Pair each failure outcome with a focused unit or integration test. Demonstrate portable clean startup, loss and restoration of connectivity and bounded exit. Keep schema creation outside startup.
3. **Make verification reproducible.** Wire pinned tooling and per-file coverage into the shared Go command. Run the Testcontainers suite in its separate CI job. Exercise the missing-coverage control, same-checkout QA reuse, partial startup failure and owned teardown. Retain the existing standalone frontend gates.
4. **Document and rehearse.** Update README, applicable contributor/engineering instructions and the static-only QA assumption in SDLC. From a second clean worktree, use only the README to start the stack beside the first, reach the advertised web page and both healthy probes, recover from an outage and stop it. Verify the first worktree still serves requests, its descriptor still resolves, and developer sentinel data persists. To roll back the baseline, stop owned processes, preserve the developer volume, and revert the service and validation wiring together. Verify the standalone frontend build, deep links and locale again.
5. **Archive the Delta.** On the implementing PR, after its scenarios pass, apply only the development-environment Delta to `.ai/specs/capabilities/full-stack-development-environment.md`. The dated specification remains at this path. E06-S02 and S03 can start independently from the verified baseline.
