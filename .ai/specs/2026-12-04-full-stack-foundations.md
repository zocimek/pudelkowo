# Full-stack foundations for AssemblyLearning

Status: ready for independent review and Product Owner approval. The owner selected the stack and architecture direction. Implementation, the interpreter PoC and public launch are separate decisions.

Supersedes: .ai/specs/2026-12-04-technology-stack.md — sections: Summary, Proposed Design, Editor and execution contract, Content and progress contracts, Repository and deployment, Alternatives (client-only topology, TS-only engine assumption, bundled catalog as sole delivery path, local-only persistence and single-toolchain deployment).

Supersedes: .ai/specs/implemented/2026-12-04-engineering-standards.md — sections: Proposed Design (local-only collection and blanket exclusion of learner work from network requests, solely for authorized private profile operations).

Supersedes: .ai/specs/2026-12-04-expanded-learning-platform.md — sections: Shared evaluation contract and architecture impact (static-only publication and evaluation as the entire system).

## 📝 TLDR

Keep the existing web application at the repository root and add one Go modular monolith backed by PostgreSQL. Guest learning and interactive execution stay on-device. A documented API gives the web client public catalog access, private profile continuity and independently checked final submissions. A mobile client is a future consumer. This foundation defines boundaries and engineering checks. Feature specifications will follow the approved backlog through `om-spec-writing`.

## 📝 Decisions in play and prior spec drift

D02 and D03 define the educational core, including original standalone exercises and flexible scenarios. D04 and D05 authorize accounts, documented API, sync and the monolith. R06 supersedes R03. R01, R02, R04, R05, R07 and R08 govern access, publishing, semantics, content, isolation and result provenance. N04 excludes native mobile delivery, official competition and anti-cheat. The family account supports a learning problem; device-switch demand remains A06. [Product brief](product-brief.md) · [D04](research/decisions/D04-optional-accounts-and-sync.md) · [D05](research/decisions/D05-backend-foundation.md)

The shipped React shell serves hash routes and persists locale. Interactive execution and author workflows exist in the reference mockups. There is no production interpreter, API or database to port. The accepted frontend conventions, keyboard behaviour, Polish instruction names, locale compatibility and subpath deployment continue to apply. Preserve the existing package lock, public links and prototype files. [Application](../../src/App.tsx) · [Storage](../../src/localePreference.ts) · [Prototype](../../prototypes/app.ts) · [Compatibility](../../BACKWARD_COMPATIBILITY.md)

## 📝 Proposed solution and repository

| Proposed location | Responsibility |
|---|---|
| Root npm package, `src/`, `tests/`, `prototypes/` | Current web application, web tests and design references. Add a thin worker adapter and generated API types when needed. |
| `backend/go.mod`, `backend/go.sum`, `backend/cmd/` | One Go module. Service composition root and separate operator commands for migration/import. WebAssembly build entry lives outside the pure engine. |
| `backend/internal/` | Product modules, generated Go transport, PostgreSQL adapters and framework-independent Assembly core. |
| `contracts/`, `content/`, `tests/fixtures/` | Reviewed OpenAPI source, original versioned learning materials and independent cross-runtime reference traces. Use synthetic learners in fixtures. |
| Existing `.ai/`, `.github/workflows/` | SDD, shared validation entry points and hosted CI. Add a root Compose descriptor when the database is introduced. |

The approved baseline is **Go 1.27.4, Echo v5.4.7 and PostgreSQL 18.7**. Pin versions during implementation, including the database image digest, generator versions and tool checksums. Recheck supported patches before the first release. No change of JS package manager or relocation of the frontend is required. [Go release history](https://go.dev/doc/devel/release) · [Echo release](https://github.com/labstack/echo/releases/tag/v5.4.7) · [PostgreSQL support](https://www.postgresql.org/support/versioning/)

## 📝 Architecture

One service process and one database are sufficient. Construct the pool, catalog reader, authorization policy, bounded validation executor and HTTP server in the composition root. Pass dependencies through constructors. Define narrow interfaces at the consuming module only where they express a real boundary. Keep Echo contexts, generated DTOs and pgx rows inside their adapters. Pass Go contexts, explicit values and errors across module calls. Prefer direct calls; introducing network services or a broker requires a new decision.

| Module | Owns | Contract with other modules |
|---|---|---|
| Identity and access | Authenticated account, session lifecycle, profile grants | Resolves the actor and authorizes an operation on a specific profile. |
| Learning profiles | Profile-owned preferences, drafts, attempts, progress and guest import | Applies authorized changes to a named profile with revision checks and retry identity. |
| Catalog | Validated immutable material releases, current publication | Supplies public representations and exact historical grading revisions. |
| Practice | Individual timed sessions, submission snapshot and scoring policy revision | Obtains published material from catalog; requests final validation and records the outcome once. |
| Validation | Admission limits, independent final result, execution-error state | Reads frozen revisions, runs domain graders, returns a result linked to the submitted work. |
| Assembly core | Deterministic validation and machine transitions | Pure operations shared by independent adapters. No transport, filesystem, clock, random source, Echo, PostgreSQL, browser or `syscall/js` dependency. |

Each module owns its writes. Call the owner's service for a cross-module change. For an operation requiring atomic writes in two modules, the use case owns one database transaction and passes transaction-bound operations. Release the transaction before CPU-intensive validation. Conditional finalization guards against stale and duplicate results. Avoid generic repository, global service locator and per-module deployment.

### Data access and migrations

Use one bounded `pgxpool` per service process. Size total connections against the database limit across replicas, imports and migrations. Give acquisition and query execution context deadlines. Prefer parameterized explicit SQL, reviewed in the owning module, with `sqlc` generating Go parameters/results for `pgx/v5`. Direct pgx is appropriate for a justified bulk or dynamic operation; test it against PostgreSQL. Handwritten scanning everywhere increases drift; a full ORM adds a second query model without an identified consumer. [pgx](https://pkg.go.dev/github.com/jackc/pgx/v5) · [sqlc integration](https://docs.sqlc.dev/en/latest/guides/using-go-and-pgx.html)

Goose owns ordered SQL migrations. Apply them through one serialized release job with a distinct migration identity. Keep published migrations immutable. Prefer additive expansion, compatible application rollout and later contraction after the rollback window. Rehearse upgrades from the previous release, app rollback against the expanded schema and restore from backup. A destructive down migration is not a recovery plan for learner data. Use UUIDv7 where distributed allocation and approximate insertion order help, such as retryable submissions. Its timestamp is visible. Keep stable human-authored content IDs, explicit revisions, authorization and conflict ordering separate. [Goose](https://github.com/pressly/goose) · [UUIDv7, RFC 9562](https://www.rfc-editor.org/rfc/rfc9562.html#name-uuid-version-7)

### OpenAPI compatibility decision

Use **OpenAPI 3.1.0 with a bounded JSON/HTTP feature set** as the candidate contract dialect. The following published support covers the intended features. Runtime interoperability remains a release gate; this specification did not install or exercise the tools. Prefer 3.0.3 before the first public contract if any required check fails with the selected pins. Avoid maintaining parallel schemas.

| Boundary | Evidence and consequence |
|---|---|
| Go server | oapi-codegen v2.9.0 supports 3.1 and the `echo5-server` target. Use typed strict handlers, ordinary JSON objects, required/optional and nullable values, arrays, enums and explicit response variants. Generated bindings do not establish authorization or guarantee full request validation. [Tagged generator](https://github.com/oapi-codegen/oapi-codegen/tree/v2.9.0) |
| HTTP request validation | Use Echo **v5** middleware. Its v0.3.0 module declares Echo v5.4.4 and kin-openapi v0.152.0; the latter documents OpenAPI 3.1. The generator has its own kin-openapi dependency. Pin and test the actual runtime graph with Echo v5.4.7. Validate content type, size, parameters and JSON constraints before domain validation. In this version openapi3filter enables JSON Schema 2020-12 validation for 3.1 documents. Express nullability with a type union; the 3.0 nullable keyword cannot authorize null in 3.1. Map validation errors to safe public diagnostics before logging. [Middleware module](https://github.com/oapi-codegen/echo-v5-middleware/blob/v0.3.0/go.mod) · [Validator](https://github.com/getkin/kin-openapi/tree/v0.152.0) |
| TypeScript | openapi-typescript 7 generates types for 3.1. openapi-fetch consumes those generated paths and request/response types; it is a transport client, not a JSON Schema runtime validator. Test real wire data, including error responses and cookie credentials. [Generator](https://openapi-ts.dev/introduction) · [Client](https://openapi-ts.dev/openapi-fetch/) |
| Changes | oasdiff documents generally available 3.1 breaking-change checks. Compare with the last supported public contract and the PR base. Exercise a deliberate break in a fixture. Review semantic changes to grading and permissions separately. [oasdiff release notes](https://www.oasdiff.com/whats-new) |

Before adopting a pin set, run one **disposable contract fixture** through lint, both generators, compilation and the actual Echo middleware. Exercise absent vs null vs zero, required properties, enum rejection, list bounds, references, path parameters and a typed failure. Send both accepted and rejected requests, verify Go responses with the typed TS client, and prove that making an optional input required fails the breaking-change gate. Keep advanced schema dialect overrides, recursive/dynamic references and untested keywords outside the supported subset. Re-run the fixture after tool upgrades. Check generated Go and TS into source, regenerate in a clean checkout and fail on tracked or newly generated drift.

Use stable problem types and machine-readable codes with RFC 9457 Problem Details; return safe user-facing details separately from server diagnostics. Distinguish invalid requests, forbidden operations, version conflicts, saturation and validator execution failure. Clients treat optional additions as compatible and handle unknown result variants safely. Never infer profile access from a well-formed identifier. [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html)

### Assembly decision and PoC

| Option | Interactive experience, independent checking and maintenance |
|---|---|
| TypeScript worker | Fast integration with the existing UI, local stepping and offline execution once loaded. A browser-only engine cannot independently confirm a score. A shared bounded server-side JS runner could preserve one engine but adds a runtime, supervision and an interprocess contract. Keep as fallback. |
| Go native + browser Wasm | Preferred conditional design. One core can produce the same traces in the worker and native validator. Adds a Wasm artifact, matching Go JS loader, worker bridge and cold-start/memory costs. A future client can use the API, or evaluate embedding the core separately. |
| Server only | One engine and small client artifact, but every interactive step depends on network latency, service availability and server capacity. Offline stepping is impossible. Reject for the accepted guest and debugger journeys. |

The core uses explicit fixed-width signed/unsigned values once the contest rules are established. Specify overflow, division if applicable, parsing, jumps, input exhaustion, text encoding and exact output. Avoid platform-width `int` for language values, host-dependent conversions and unordered iteration for observable output. Establish the contest edition and independent expected traces before claiming compatibility. The native and Wasm adapters run those fixtures against the same source revision. Separate wall-clock cancellation from deterministic instruction budgets. [Prior execution contract](2026-12-04-technology-stack.md#editor-and-execution-contract) · [Go WebAssembly](https://go.dev/wiki/WebAssembly)

**PoC only during subsequent implementation:** implement a bounded representative slice (read, update, compare/branch and print) once in Go. Test both outcomes of a branch, a numeric boundary, exact output, termination and cancellation. Build native and Wasm from that slice. Use a real Web Worker for initialization, single-step, batched run, state display, interruption and restart. Keep JS bindings outside the core and transfer only bounded state deltas. Compare against hand-derived traces and existing prototype behaviour where documented semantics agree. No second complete interpreter. Record compressed transfer including loader, cold/warm startup, first visible step, repeated-step latency, long-run cancellation and peak memory on the agreed lowest supported device and target browsers. Agree budgets and device before measurements. Accept Go/Wasm only if traces match, stop works and the interaction budgets hold; otherwise investigate the measured bottleneck, then reconsider the TS option. Offline claims cover loaded/cached artifacts; cold offline installation is a separate capability.

### Catalog publication and independent validation

Use declarative versioned JSON in Git for original material, with a schema version and stable item ID plus immutable content revision. Validate schema, references, variants/locales, unique revisions, bounds, original attribution/license, example consistency and exact reference outputs in CI. A human assesses originality and teaching quality. Treat lesson text and learner programs as data. Distinguish public prompts and examples, learner-visible local practice checks, and server-selected confirmation cases/scoring policy. Server authority comes from independently executing against a trusted pinned revision. Data in public Git is discoverable even when omitted from API responses. No secrecy or anti-cheat claim.

An operator import validates the whole release, records its source revision/digest, and atomically activates it. Reimport of identical content is idempotent. Reject changed bytes under an existing revision. A failed import keeps the previous catalog active. API readers can request the public current release and authorized historical context. Attempts, progress and contest summaries retain material and grading policy revisions; retired content remains resolvable for historical review subject to retention and rights policy. Publish a new revision or explicitly revalidate, preserving the original result. Roll back publication by switching the active release without deleting referenced revisions.

Local, pending, confirmed and validation execution error have distinct meanings. Signed-in submissions and explicitly resubmitted guest solutions are eligible for independent checking. Ignore claimed client scores. An incorrect solution can receive a confirmed score of zero. Pin input, submission revision, case set, policy and engine version. Retry of the same request cannot award credit twice. Backend validation caps request bytes, instructions, memory/state, output, cases, per-case steps, aggregate steps and elapsed time. Use finite per-profile and process-wide concurrency, a bounded admission queue or immediate overload response, deadlines and cooperative cancellation within each interpreter loop. Allocate no unbounded goroutine backlog. Release capacity on cancel/failure. Confirm by conditional update only after complete evaluation. On cancellation or process death preserve the submission. On restart recover abandoned pending work within a bounded interval and ensure that a late worker cannot overwrite the outcome of a newer attempt. Set values from profiling and load tests; reject startup with unsafe or missing limit configuration. Use the same binary and database; defer external workers or brokers until there is measured contention.

### Accounts, privacy and operation

Recommend a revocable server-side session for the first same-origin web client, TLS, secure HttpOnly cookies, CSRF protection for state changes and explicit expiration/revocation. Credential choice, external providers and mobile login are feature-spec decisions. Resolve the actor server-side, check current grants for the specific profile on every private operation and bind asynchronous work to its original profile. Separate cookie/session identity from educational ownership. Never accept a client score or profile selector as authority. Scope retries, exports and deletion to the authorized actor and profile. Preserve unsynced guest originals until durable import acknowledgement, keep both conflicting drafts, clear private cached records at logout and handle late replies after profile switches. The future API contract must not require browser storage or a particular UI.

Public minor registration is gated on qualified review of signup, recovery, guardian rights, legal basis, consent where applicable, export/deletion and retention including backups. Collect the minimum identifiers required for the chosen flow. Do not copy private submissions, prompts, draft text, cookies or credentials into analytics, logs or test fixtures. Protect stored data and backups, restrict operator access and test restore and erasure policy. Determine applicability against the Polish launch context before enabling those flows. [GDPR, especially Articles 5, 8, 25 and 32](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng)

Use typed startup configuration with explicit units, range checks and separate injected secrets. Use `log/slog` with allowlisted fields, request correlation, coarse timings and safe error categories. Track request latency, pool saturation, validation queue depth, rejection/error counts and import health; avoid learner-specific metric labels. Liveness checks process health independently of PostgreSQL. Readiness checks bounded database connectivity, compatible schema and serving readiness. On termination withdraw readiness, stop accepting work, drain HTTP and bounded validation within a deadline, mark incomplete work retryable, then close the pool. Ship one Go binary plus static frontend assets and a version-matched optional Wasm asset. Serve same-origin via routing/proxy with existing subpath and hash URLs. Keep PostgreSQL private, back it up and rehearse restore. Align JS loader/cache keys with Wasm revision. Cache public content separately from private responses.

## 📝 Delta

### Capability: full-stack-foundations

#### ADDED Requirement: Profile-scoped final validation
The service SHALL distinguish local evidence from a server-confirmed result.
##### Scenario: Imported attempt
- WHEN a guest attempt is imported into an authorized profile
- THEN its local provenance survives import, and only explicit independent revalidation can create a confirmed outcome.

#### ADDED Requirement: Catalog revision continuity
The platform SHALL preserve the interpretation of a submitted attempt across catalog updates.
##### Scenario: Corrected exercise
- WHEN a new revision changes an exercise or its scoring policy
- THEN an existing summary resolves against its original revisions and retains its original result.

#### ADDED Requirement: Isolated interactive execution
The client SHALL support bounded stepping without a round trip per instruction.
##### Scenario: Connection lost after loading the runtime
- WHEN a learner steps through a loaded program without a network connection
- THEN the worker can display local state and output, while backend confirmation remains unavailable.

## 📋 Phasing and verification standards

**Local environment.** Retain the root Vite workflow. Run Go locally and PostgreSQL 18.7 in Compose with loopback exposure, disposable credentials and persistent developer storage. Use a separate disposable DB for tests. Configure a same-origin development proxy. Never target a developer or production database from an automated reset. Prepare the Open Mercato test environment with distinct run identities, frontend/API/DB checks and teardown limited to resources created by that run.

**CI.** Preserve existing frontend gates in [check.yml](../../.github/workflows/check.yml) and [Vitest](../../vitest.config.ts). For Go add formatting, vet, pinned golangci-lint compatible with the selected Go compiler, unit coverage, race detection on a supported native runner and govulncheck. Run generated-code drift and API difference gates. Add a separate real PostgreSQL integration job using the Testcontainers Go Postgres module and production migrations. Test last-release upgrades, constraints, concurrent updates, cancellation, retry and publication rollback. Playwright exercises the production web build through the API using independent browser contexts: guest, two-device handoff, sibling/profile isolation, conflict preservation, expired session, logout, failed import and validation recovery. Retain all three browser engines and the subpath/deep-link check. [Testcontainers](https://golang.testcontainers.org/modules/postgres/) · [Race detector](https://go.dev/doc/articles/race_detector) · [Go vulnerability checks](https://go.dev/doc/security/vuln/)

**100% meaningful unit coverage.** Keep per-affected-source-file statement, branch, function and line requirements for new testable logic. Existing Vitest gates remain. For Go, inspect native unit coverage by statement/block and function per file; native coverage alone does not measure branch coverage. Maintain a checked decision/outcome inventory for error paths, short circuits and boundaries, mapping each to independent assertions; CI must fail for uncovered executable blocks/functions or unmapped required outcomes. Review line-level mapping where blocks span lines. Where toolchain coverage cannot certify a metric, report the gap and require a verified analyzer or explicit review evidence before claiming 100%. Generated bindings and mechanical platform glue have documented boundaries; hand-written logic within adapters must be tested. Keep integration, Wasm browser and E2E evidence separate. Mutation/negative-control checks should show that a wrong trace, permissive authorization or swallowed error fails the corresponding test.

**Repository governance.** On adoption update the one-npm-package wording in [AGENTS.md](../../AGENTS.md) to cover the existing web package plus one Go module; retain existing review, independent SDD, accessibility and coverage rules. Extend [engineering standards](implemented/2026-12-04-engineering-standards.md), [review](../../CODE_REVIEW.md), [compatibility](../../BACKWARD_COMPATIBILITY.md), [README](../../README.md) and [SDLC](../../SDLC.md) only at changed contracts. Replace the static-only QA assumption. Expose reproducible root validation entry points usable by CI and the ordered `validation.commands` in [Open Mercato configuration](../agentic.config.json). Reuse its tracker, browser descriptor, QA gate and independent review/human merge. Update `om-prepare-test-env` launchers/descriptor when the stack exists. Enable grouped dependency update PRs for npm, Go, tools, images and Actions with the same gates; API or DB major upgrades require compatibility and rollback evidence.

## 📋 Implementation Plan

Following backlog approval, write separate execution specs using the AI Tech Leaders process. Steps below are acceptance gates, not authorized implementation.

1. **Baseline.** Capture current hash navigation, PL/EN storage and production subpath tests against unchanged code. Preserve mockup links, browser scripts and Git history. Introduce Go scaffold, isolated DB, checks and shutdown behaviour without moving the web app.
2. **Contract and catalog.** Prove the OpenAPI fixture and generated diff gate. Import one original release and a revised release in Testcontainers. Prove historical read, safe replay, failed import and rollback before switching a web read to API.
3. **Runtime decision.** Resolve reference semantics (Q02), device and budgets. Run the small PoC and record raw measurements, traces, artifacts and go/no-go. Implement the selected core in its own spec and test native/browser parity before any public compatibility claim.
4. **Private data.** Deliver gated profile authorization, minimal accounts and versioned saves. Test cross-profile reads/writes, guest transfer acknowledgements and retries, conflict retention and signed-out cache cleanup. Keep the guest path available during rollout.
5. **Confirmed submissions.** Connect bounded validation and immutable catalog references. Verify wrong-score claims, failed checks, retries, load shedding and shutdown without duplicate credit. Validate real two-device journeys against the release build.
6. **Launch and recovery.** Resolve licensing (Q03), minors/privacy and retention (Q05/Q06). Exercise backup restore, compatible binary rollback and public-catalog rollback. Enable authenticated cohorts only after their gates pass. On implementation merge apply the dated Delta to capability records per the native archive workflow.

## 📝 Open decisions and review limits

The owner selected the foundational stack. Executable verification of the OpenAPI pin set, hardware/latency budgets and Wasm go/no-go remain open. Choose the supported contest edition, cap values, credential mechanism and authorization policy in their owning specs. Determine hosting/operator budget, recovery targets and retention before private launch. Confirm exact dependency pins, update policy and Go coverage instrumentation during foundation implementation. Account data models, SQL tables, endpoints, conflict protocols, import schema and submission APIs belong to later feature specs. No benchmark or conformance test was run for this document.
