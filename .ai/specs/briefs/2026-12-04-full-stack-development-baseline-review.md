# E06-S01 execution specification review

Specification: [Full-stack development baseline](../2026-12-04-full-stack-development-baseline.md)
Reviewed Git blob (SHA-1): `b1feec6cdeacb56902b23f4ecf1271ad96dea8b2`
Author: Codex, GPT-6 family. Exact serving model ID unavailable.
Independent reviewer selected by the runner: `gpt-6.1-sol`. Its context could not independently attest the serving model ID.

**Content verdict: approve.** No material findings. A fresh-context reviewer checked issue #2, the parent design and review handoff, SDLC, product decisions, compatibility rules, CI, Open Mercato configuration, routes, locale storage and browser tests. The reviewer confirmed that the migration and API fixtures remain separate consumers in #3 and #4.

This was a document review. The specified coverage control, service, browser and environment checks still require implementation evidence. The [formal distinct-model review gate](../../../SDLC.md#specification-review) remains pending. Before implementation, record qualifying model evidence and the applicable owner approvals, including any outstanding [parent review prerequisites](2026-12-04-full-stack-foundations-review.md).

## Independent cross-vendor review (2026-12-04)

Specification: `.ai/specs/2026-12-04-full-stack-development-baseline.md`, as submitted in [PR #7](https://github.com/zocimek/pudelkowo/pull/7), head `012f2846fc887ec9d3e5c4b5b3658d71e6994ebd602f6ae454f0816e6363528b`.
Reviewed Git blob: SHA-1 `b1feec6cdeacb56902b23f4ecf1271ad96dea8b2`, SHA-256 `eeba4403540f093a6a49c2b04f036d11d4398d6af0f4ae5bc7528928feb11724`. The SHA-1 blob is the same file as the one reviewed above. The PR file is byte-identical to the local copy.
Author: Codex, GPT-6 family. The exact serving model ID is unavailable, as recorded above. The PR was opened by the repository owner.
Reviewer: Claude Opus 5.5 (`claude-opus-5-5`) in Claude Code. The reviewer did not author or edit the specification.
Fresh-context, path-only scope reviewer: a Claude Sonnet subagent, requested through the harness alias `sonnet`. Its exact serving model ID was not attested. Its findings were verified before adoption.
Gate status: the reviewing vendor family differs from the author's. The author's exact model ID is still unknown, so the [SDLC gate](../../../SDLC.md#specification-review) wording leaves formal acceptance to the owner. This verdict requests changes in any case.

**Verdict: request changes.** The service, probe and coverage design fits issue #2, D05 and the parent spec. The test-environment design adds a second mechanism for provisioning, isolation and ownership beside the native Open Mercato contract. In the same checkout the two contradict each other. No product decision is required. Each correction below has a recommended answer.

### Findings

- **High: per-run provisioning contradicts the native test environment (lines 37–38, 47–49, 64).**
  - What the spec requires: a distinct Compose project, owned resources and allocated ports per automated run. Two parallel runs must stay isolated, with "ownership, reuse and teardown across supported shell entry points".
  - What `om-prepare-test-env` already provides: one bootstrap lock and one descriptor (`.ai/qa/test-env.json`) per checkout, reuse of a healthy environment, free loopback ports, and teardown scoped to what it created. Its generated scripts wrap the repository's own recipe and never compete with it (`entrypoint-contract.md` steps 2–5; SKILL.md Rules).
  - Consequence: in one checkout, the reuse step attaches to the first run, so it never allocates a new project. A forced parallel run would overwrite the single descriptor. Ports and cleanup end up with two owners.
  - Correction: make the committed Compose file and the README commands the repository recipe. Generate the `.ai/scripts/test-env-up`/`-down` scripts that wrap it, and commit them. Make the checkout or worktree the unit of isolation. Replace the scenario with two checks: a second invocation reuses the environment, and stopping it leaves the developer volume intact. "Supported shell entry points" means the flavours actually generated: POSIX `sh` only, unless Windows support is declared.
- **High: two mechanisms for disposable PostgreSQL (lines 37, 64–65).**
  - The parent (foundations lines 56 and 126) and issue #3 use the Testcontainers Postgres module.
  - This spec implies hand-allocated ports per run, recovery after an occupied port, and ownership-safe cleanup for its own process and outage checks.
  - Correction: run the Go process smoke test and the outage tests on Testcontainers, the same mechanism #3 consumes. Keep Compose for the developer database and the QA environment. Reduce the port-collision criterion to one check: the error names the affected service, and stop removes only that run's resources.
- **Medium: the descriptor contract conflicts with the native schema (lines 34, 38).**
  - The spec bans connection strings from descriptors. `env-descriptor.md` expects `services[].url/env` and keeps passwords in the gitignored `credentialsFile`, and `.gitignore` already excludes `.ai/qa/*`.
  - The spec also maps no fields to the stack.
  - Correction: name `baseUrl` (the web preview), the service entry with `/readyz` as the API probe, and the credentials reference. Restate the rule: only disposable values, and only in gitignored files.
- **Medium: the schema-compatibility readiness check has no owner (lines 30, 35).**
  - Parent line 101 includes "compatible schema" in readiness. This spec defers it to #3, then says "neither owns the operational probes".
  - Issue #3's acceptance criteria do not mention readiness.
  - Correction: state the narrowing, and assign the schema readiness check to #3 (adding a criterion there) or to a named later spec.
- **Medium: the subpath check is not designed (lines 38, 66).**
  - `vite preview` serves from the root.
  - The existing tests call `goto('/…')` (`tests/e2e/shell.spec.ts:6`, `:26`).
  - `PUDELKOWO_QA_URL` accepts only `http://127.0.0.1:<port>/` (`playwright.config.ts:4`).
  - Correction: specify how `dist/` is served under a prefix and that navigation is relative (`./#/…`). State whether the shared QA URL may carry a path. If it may not, run the subpath project in CI only.
- **Medium: the placement and cost of the Go gates are unspecified (line 67).**
  - The spec doesn't say whether `npm run check` gains Go steps or whether a new ordered command joins `validation.commands` (`.ai/agentic.config.json`).
  - The Docker smoke test, `govulncheck` (which queries vuln.go.dev), tool downloads and race detection (which needs cgo) would add Docker, network and cgo prerequisites to every agent validation run.
  - Correction: add one root command, such as `npm run check:go`, used by both CI and Open Mercato. Run the Docker smoke test as a separately named CI job, outside the default validation commands unless Docker becomes a documented prerequisite. Document how `govulncheck` behaves without network access.
- **Medium: fault injection and the recovery bound are undefined (lines 55–56, 65).**
  - Restarting a container that publishes an ephemeral host port can move the port, so recovery is never observed.
  - Pausing a container causes hangs, while stopping it causes refusals. These exercise different deadline paths.
  - pgxpool may discard a dead pooled connection on the first probe after recovery.
  - Correction: name the fault mechanism, keeping the mapped port stable. Exercise both the refusal and the timeout path. Define recovery as success within a stated number of probe intervals.
- **Low: the drain-window statement may be unobservable (line 36).** `net/http` `Shutdown` closes the listeners first. Only an in-flight probe can observe 503, unless a pre-drain delay is added. Issue #2 has no load-balancer consumer for such a delay. Correction: test the in-flight probe and add no delay.
- **Low: entry-point coverage scope is unclear (line 70).** "Keep handwritten startup … in scope" conflicts with the parent's documented exclusions for mechanical glue (foundations line 128) and the precedent for `src/main.tsx`. Correction: keep a thin `cmd/.../main.go` that delegates to a testable `run`, and document that single exclusion.
- **Low: pins are duplicated, and a digest can be single-architecture (line 28).** Correction:
  - Keep pins in the files that enforce them: `go.mod` toolchain and tool directives, and the Compose image digest. The README references those files.
  - Pin the multi-architecture index digest so arm64 hosts work.
  - Require a minimum Compose version rather than pinning one.
- **Low: proportionality and documentation details.**
  - The development proxy (line 38) has no consumer in #2. Defer it to #4.
  - The link to `.agents/skills/om-prepare-test-env/SKILL.md` targets a path excluded by `.gitignore` (`.agents/skills/om-*/`). Link [SDLC](../../../SDLC.md#shared-browser-qa) instead.
  - A *Decisions in play* section (D04–D06, R06) is missing, although a product brief exists.
  - Give the missing-Docker-daemon case and the step-4 second-checkout rehearsal observable pass criteria.

Considered and not adopted:
- **Archive path.** The `capabilities/` archive path follows the native Delta lifecycle (AGENTS.md; `om-spec-writing` `delta-format.md`) and parent line 114.
- **Coverage design.** The coverage design matches the owner's clarification in issue #2.
- **Scope.** The single-story scope matches the accepted backlog, and step 1 already sequences the subpath check before any service dependency.

### Review limits

This was a document review against the following sources:
- the code;
- issues #2, #3 and #4;
- the product brief, backlog and D06;
- the foundations specification and its review handoff;
- the engineering standards;
- AGENTS.md, SDLC.md, CODE_REVIEW.md and BACKWARD_COMPATIBILITY.md;
- the CI and Playwright configuration;
- the locally installed `om-prepare-test-env` contract.

Not checked:
- The availability of Go 1.27.4, Echo v5.4.7, PostgreSQL 18.7 and the cited tools was not verified.
- No external documentation was fetched.
- No code ran.

The PR head was read through the GitHub REST API, because `gh` failed TLS verification in the reviewer's sandbox. Resolution of each finding is open.

## Disposition of the cross-vendor findings

[Original review on PR #7](https://github.com/zocimek/pudelkowo/pull/7#issuecomment-7426318300). The author revised the [execution specification](../2026-12-04-full-stack-development-baseline.md) in response.

| Finding | Resolution in the revised specification |
|---|---|
| Per-run provisioning | Local isolation, Browser and QA, and the Delta define checkout-scoped native bootstrap, reuse and owned teardown. The committed POSIX launchers wrap the same Compose/README recipe. |
| Duplicate disposable database mechanism | Dependency outage assigns the Go process fixture to Testcontainers. Compose serves development and shared QA. |
| Runtime descriptor | Browser and QA maps preview, service discovery, API readiness and disposable credential references to the native descriptor. |
| Schema-aware readiness | The Product Owner assigned schema-aware readiness to [issue #3](https://github.com/zocimek/pudelkowo/issues/3). Its updated acceptance criteria require an application-role Testcontainers check for uninitialized, incompatible and supported revisions, including recovery without restarting. #2 owns connectivity and probe transport. |
| Real subpath | Guest compatibility specifies a prefixed static document root, relative hash navigation and a dedicated CI project. Shared QA retains its root-only URL. |
| Go gate placement and cost | Repeatable gates names the root command, order, native prerequisites, network failure outcome and separate Docker CI job. |
| Outage and recovery | Dependency outage specifies a stable internal database address, stop/start and pause/unpause faults, bounded probes and five recovery intervals. |
| Drain window | Shutdown checks an already accepted request during drain and permits immediate listener closure. |
| Entry-point coverage | Coverage limits the mechanical exclusion to a delegating main and covers the run function and startup decisions. |
| Version ownership | Architecture locates compiler, library and tool pins in their Go files, the multi-architecture digest in Compose and the minimum tested Compose version in README. |
| Proportionality and documentation | Architecture defers proxying until a consumer exists, links tracked SDLC guidance, and records the owner's decisions. Clean checkout and implementation step 4 give observable failure and rehearsal checks. |

Fresh-context content review of corrected Git blob (SHA-1) `2125d40e33cd5d0ab2b3428beed8f20f50290e0d`: **approve**. Reviewer selected by the runner: `gpt-6.2-astra`. The reviewer found the prior material findings addressed. The Claude verdict above applies to the earlier revision. Formal distinct-model evidence and the applicable owner approvals remain pending. Passing repository tests exercise the current frontend; verification of the proposed stack belongs to the implementation PR.

### Final revision after the schema-readiness ownership decision

Reviewed specification blob (Git SHA-1): `333c23c0dc8104b474862035329a61d4722b0849`. Fresh-context reviewer selected by the runner: `gpt-6.1-sol`. **Content verdict: approve, no material findings.** The reviewer checked the native QA contract, each cross-vendor finding, and the published acceptance criteria of issue #3 against this revision. The earlier catalog assignment was superseded by the Product Owner's direction to use #3. This read-only review supplies no implementation evidence. Formal distinct-model evidence and the applicable owner approvals remain pending.

## Issue #2 implementation decision, 2026-12-08

[Reviewed specification](../2026-12-04-full-stack-development-baseline.md) at main `ad6eff91842a7914922fb00ee1ba02fb0e874bef8cc87a3dbcf69ccc9bb20395`. Git blob SHA-1 `333c23c0dc8104b474862035329a61d4722b0849`, Git blob SHA-256 `8d6fbab94f0e93d5ee3f9b756f874e73eb87d4d77f99a0061d9d5d03c0ee026a`. The historical author is recorded as Codex, GPT-6 family. The exact serving model ID is unknown.

The Product Owner granted a one-time exception for the missing historical author model ID for this blob and the [companion blob](2026-12-04-full-stack-foundations-review.md#issue-2-implementation-decision-2026-12-08), solely for issue #2. The owner accepts these versions as the basis for #2 and authorizes phase 1 once a single independent Claude Opus review approves both verified blobs individually and leaves no open material findings. A change to either specification requires review of the new blob and a new owner decision. This authorization ends at phase 1 acceptance. Merge requires separate authorization for the current HEAD.

Claude Code session `ecd831fc-df9e-4b05-9538-a6a7e9005c99` completed one independent, fresh-context OM design review of both documents. The reviewer identified itself as `claude-opus-5-5`, confirmed by the CLI model usage record. The reviewer inspected the clean checkout read-only. The runner verified its file bytes against both Git hash formats.

**Verdict: request changes.** Opus verified the eleven previous dispositions, including checkout-scoped QA ownership and reuse, Testcontainers, probe failure and recovery, readiness during drain, and schema readiness in #3. The current repository introduces one open material finding.

| Finding | Evidence and disposition |
|---|---|
| B1 · Major · open | The guest compatibility criterion and plan step 1 prescribe adding a dedicated harness. The repository already serves the production build under a prefix and checks saved and denied storage for the legacy exercise. The deployment suite runs these scenarios in Chromium only. Revise the design to reuse those assertions and extend the existing deployment setup, or justify an independent static server with an isolated port. Preserve the owner's exact `/pudelkowo/` path, both guest journeys with the API stopped and all three engines. The existing helper aborts out-of-prefix requests in the browser. Directly request a loaded asset at both URLs to establish that the server returns 200 under the prefix and 404 under `/assets/`. [Deployment tests](../../../tests/storybook/deployment.spec.ts#L134) · [Request observer](../../../tests/storybook/deployment.ts#L7) · [Browser projects and servers](../../../playwright.storybook.config.ts#L7) |
| B2 · Low · open | The current OM configuration runs three commands. Update the baseline description and keep `npm run check`, `npm run test:e2e`, `npm run test:storybook` in order when adding the future Go gate. CI already has separate verify and Storybook jobs. [OM configuration](../../agentic.config.json) · [CI](../../../.github/workflows/check.yml) |
| B3 · Low · optional | The reviewer suggested documenting the startup outcome for failed module/tool downloads or image pulls. Proposed outcome: identify the unavailable prerequisite, exit nonzero and leave no running descriptor. |

The companion foundations received **approve**. B1 prevents phase 1 from starting under the owner's decision. A revised baseline needs its own review and owner decision. The reviewer inspected code, tracker records and both handoffs. It relied on SDLC and the prior review for the native environment descriptor contract. No runtime tests or upstream version checks were performed in this review.

## Revised baseline for the full issue #2 decision

At commit `eacc329`, the revised baseline has Git blob SHA-1 `7b9237d69330d32a55489afb9c376af71c2b5aed` and SHA-256 `66bc7eff579e5983102783a06862a7282a9d325f91b6751b75137ab24c41fd21`. Revision author model `gpt-6.2-sol` is confirmed by its turn metadata. Historical author attribution above still applies to the earlier revisions.

**Incremental review verdict: approve.** Independent reviewer `claude-opus-5-5` (confirmed by Claude Code model usage) examined the revised specification, affected repository contracts and the issue execution plan. B1 is closed by extending the existing deployment setup with the exact prefix, both storage journeys and direct matched asset requests in every engine. This supersedes the earlier dedicated-CI-project disposition. B2 is closed by retaining all three frontend commands in order before the Go gate. B3 is closed by naming download/pull failures, nonzero exit and descriptor cleanup. No material findings remain. The runner verified the blob identity. Browser results and dependency pins require implementation evidence.

The two minor implementation notes are assigned to step 1.1: select only the guest deployment cases for the expanded browser matrix and retain the app licence checks when changing the preview base. This entry resolves the handoff freshness finding. The owner decision on this blob and the full plan is pending. The unchanged foundations blob retains its previous approval and scoped historical-author exception.

The [subsequent Product Owner decision on PR #57](https://github.com/zocimek/pudelkowo/pull/57#issuecomment-7528121328) accepted Git blob SHA-1 `7b9237d69330d32a55489afb9c376af71c2b5aed` and the complete issue #2 plan at `a1cf688`. It closes the prior pending owner decision for this execution. Merge requires a separate decision on the final PR head.
