# Software delivery process

Use the GitHub tracker for [Pudełkowo](https://github.com/zocimek/pudelkowo). Resolve the default branch through the tracker and honor an existing PR's actual base. The committed [configuration](.ai/agentic.config.json) selects the provider, labels and validation commands. Restore optional public agent skills with `npx skills@1.9.1 experimental_install --frozen-lockfile -a codex claude-code` from the repository root. Start a fresh agent session after installation. After upgrading the public lock, review the upstream upgrade notes and reconcile both provider descriptors.

<!-- discovery:start -->
## Discovery and intake

Before filing feature tickets, use `om-discover` to agree on the problem, audience, evidence, success criteria, and scope. The product owner confirms the brief before it is written to `.ai/specs/product-brief.md`.
<!-- discovery:end -->

- **Product owner** — owns scope, success criteria, ticket readiness, and product decisions. Confirms the brief and approves the backlog before filing. The maintainer fills this role when it has no separate owner. <!-- discovery -->

| Stage | Work | Ready to proceed when |
|---|---|---|
| Discovery | Use existing evidence and identify assumptions. Use `om-synthetic-users` to generate hypotheses, `om-mockup-prototype` for an optional flow experiment, and `om-brainstorm` to explore a single idea. | The owner has confirmed the brief or agreed on the next step for the idea. <!-- discovery --> |
| Intake | Use `om-prepare-issue` for one GitHub issue or `om-backlog` for tickets from a confirmed, ready brief. `om-auto-manage-issues` records missing information. | The ticket meets the Definition of Ready. `om-auto-fix-issue` pauses feature work when a required human answer is missing. <!-- discovery --> |

<!-- discovery:start -->
## Definition of Ready

For a feature, a human supplies the problem and audience, expected outcome and how to check it, scope exclusions, and answers to blocking questions. Confirm autonomous assumptions with the decision owner. A covering spec supplies acceptance scenarios, business rules, successful and unsuccessful flows, data and permissions impact, dependencies and applicable UI evidence. Preserve the discovery evidence, decision IDs and any stronger readiness criteria from the owning skill. For a bug, reproduce the reported failure first. Keep unresolved material product or architecture decisions pending before implementation.
<!-- discovery:end -->

<!-- discovery:start -->
## Product decisions as a protected contract

The brief records non-goals, business rules, and decisions. Give each entry a stable ID, an owner, a status, a review date, and a procedure for changing it.

- If a PR contradicts an active entry, `om-code-review` cites its ID and blocks the change until the same PR includes a superseding entry approved by its owner. The maintainer resolves disputes.
- Cite the relevant IDs in issue implementation notes, the specification's *Decisions in play*, and the PR's *Decisions touched*.
- At the next `om-discover --refresh`, record confirmed product choices from spec PRs with the confirmer as owner and a link to the source. Keep factual assumptions unverified until evidence supports them. Flag entries past their review date for reconsideration.
<!-- discovery:end -->

## Specification review

Every new or materially revised specification needs a fresh review by an identified model different from its author's model. Give the reviewer the spec path and access to the repository. It independently checks the problem evidence, alternatives, consumers, compatibility, failure paths and testable acceptance criteria. Record the path and Git blob ID (`git hash-object -- <spec>`), author and reviewer model IDs, verdict, material findings and their resolution in the existing handoff or PR. Human-authored specs identify the human author and the independent reviewing model. If the author's model is unknown or a distinct reviewer is unavailable, record review pending. A contributor may supply a separate review using their own available model.

Verify the evidence before implementation and when reviewing spec-only or mixed PRs, including incoming specs authored outside the pipeline. Recheck the hash after edits and obtain a review of the revised text. Resolve findings and obtain the owner's decision on material changes. Use Open Mercato's own spec-only design review or mixed code review in addition to this evidence.

## PR, QA and merge

1. Check for existing work. For a tracker mutation acquire and verify the native claim using the [GitHub descriptor](.ai/trackers/github.md). Respect active claims, conditional release and the human claim-reset procedure.
2. Implement in the native worktree and tracking plan. Resume from the existing PR marker. Run all validation commands in order after the clean install and browser preparation documented in the [README](README.md).
3. Review the current diff using [CODE_REVIEW.md](CODE_REVIEW.md). Keep one pipeline label and the applicable category, priority, risk and QA labels. Requested changes return to the author and require re-review.
4. Exercise user-facing changes with the [browser provider](.ai/browsers/agent-browser.md). Record scenario, environment, observations and `QA head: <sha>`. Publish screenshots through the [GitHub evidence operation](.ai/trackers/github.md#attach-image-evidence). Keep the native eligibility rules for self-QA, evidence, high-risk changes and human verdicts. Use `needs-qa` for required QA and `skip-qa` only for eligible changes. Active QA, failed QA and blocking labels prevent merge. Refresh stale approvals.
5. The queue prepares a candidate. Merge requires an explicit human instruction naming the PR and its current head, passing required checks and all applicable reviews. A new head requires a new decision. This applies to every merge-capable command, flag and queue label. Record the decision on the existing PR before merging.

## Validation

Run the commands in [the pipeline configuration](.ai/agentic.config.json) in order after following the [clean-checkout setup](README.md#prepare-a-clean-checkout-for-validation).

1. `npm run check`
2. `npm run test:e2e`
3. `npm run test:storybook`
4. `npm run check:go`
5. `npm run check:api`
6. `npm run check:db`

CI runs the same OpenAPI gate in the application verification job after preparing the pinned tools and Playwright browsers. The gate reports generated-code drift and compatibility separately for both OpenAPI contracts and blocks WARN or ERR findings against their available comparison contracts. See the [individual access v1 compatibility criteria](BACKWARD_COMPATIBILITY.md) for the release comparison and the [regeneration instructions](README.md#verify-the-openapi-contracts) for generated paths.

Run `npm run build` for application changes. For service or QA lifecycle changes also run `npm run test:go:integration`, `node .ai/scripts/test-env-check.mjs` and `node .ai/scripts/dev-env-check.mjs` with Docker available. CI runs all three in [the separate service process job](.github/workflows/check.yml). The Go gate needs a native C compiler with cgo enabled for race tests and HTTPS access to `vuln.go.dev` for the vulnerability check. It also needs access to the configured Go module proxy when downloading the pinned tools.

## Shared browser QA

For an OM live-app run, use `om-prepare-test-env` to validate or provision the environment. The [checkout-owned launchers](README.md#run-the-checkout-owned-qa-environment) manage the production preview, Go API and disposable PostgreSQL stack. Validate the descriptor's running state, web URL and API readiness. Pass its loopback `baseUrl` as `PUDELKOWO_QA_URL` to `npm run test:playwright -- ...`. The prefixed form is not covered by the shared agent whitelist, so an agent needs explicit approval to run it outside the sandbox. This mode uses the checkout's preview for the shared suite, starts zero preview servers and excludes `*.static.spec.ts`. Use a unique browser session per run and stop the environment from its owning checkout. [Playwright configuration](playwright.config.ts)

Leave `PUDELKOWO_QA_URL` unset for `npm run test:e2e` and in CI. The standalone run starts a public preview and two nested static fixtures with `VITE_INDIVIDUAL_ACCESS=true`. Port 4183 serves the family-aware shell with `VITE_FAMILY_ACCESS=true`. Port 4184 serves the individual-only rollback shell with `VITE_FAMILY_ACCESS=false`. Keep both access flags unset in public builds. [Playwright configuration](playwright.config.ts) · [Application gate](src/App.tsx)

The shared [`.claude/settings.json`](.claude/settings.json) runs the listed QA entry points outside the Claude Code sandbox without an approval prompt. Because `package.json` is editable in the checkout, an agent could change one of these scripts and run arbitrary commands unsandboxed. The maintainer accepted this risk on 2026-12-09 in favor of autonomous QA. Treat changes to `.claude/settings.json`, to `package.json` scripts and to any repository code those entry points execute as security-relevant. That code includes `.ai/scripts/test-env*`, `tools/browser-preflight.mjs`, the Playwright and Storybook configs, and the browser tests.
