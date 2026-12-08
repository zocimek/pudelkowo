---
status: accepted
created: 2026-12-04
authors: []
decision-makers: []
---

# Engineering standards for Pudełkowo

> ⚠️ Superseded by `.ai/specs/2026-12-04-full-stack-foundations.md` (2026-12-04) — sections: Proposed Design (local-only collection and blanket exclusion of learner work from network requests, solely for authorized private profile operations). See the successor for the proposed replacement and its review status.

## Summary

A child should get the same answer when stepping through a program, running it, and checking an exercise. An editor change should preserve the child's work and focus. These two outcomes guide the proposed coding rules, module boundaries, and review checks. Standards for the worker and exercise catalog apply when those features are built.

## Problem

The shell already has strict TypeScript, typed Polish and English catalogs, hash navigation, Vitest route tests, and a Playwright journey across three browser engines. The package has no lint or format scripts. The interactive prototype includes execution behavior and sample content that can inform acceptance tests. It has a different numeric range from the documented 16-bit boxes. Porting the prototype wholesale would turn its assumptions into language rules. [Package scripts](../../../package.json) · [Compiler settings](../../../tsconfig.json) · [Product concept](../../../docs/product-concept.md) · [Accepted stack](../2026-12-04-technology-stack.md)

## Goals and Non-Goals

Keep one browser application understandable to a contributor who knows React. Keep execution deterministic, give children actionable feedback in their language, and minimize the data the application handles. Prefer a local function, component, or typed record until a concrete caller requires a shared abstraction. This proposal covers engineering practice. Contest semantics, service scope and legal compliance have separate owners.

## Proposed Design

Apply each rule at the boundary where its failure can be observed.

### Code, names, and automated checks

| Rule | Reason or verification |
|---|---|
| Use English domain names consistently: `rowId` for identity, `lineNumber` for a child's one-based label, and `instructionIndex` for a resolved zero-based position. Name components and their files in PascalCase, functions and values in camelCase, hooks with a `use` prefix, and exercise IDs in stable lowercase kebab-case. | A row keeps its ID when moved. Tests should distinguish changing its position from changing its jump target. |
| Keep TypeScript strict. Also propose `noUncheckedIndexedAccess` for array reads and `noFallthroughCasesInSwitch` for dispatch. Narrow unknown values at entry points. Use a discriminated union and an exhaustive `never` check when adding an opcode or worker reply. | The compiler should flag an unchecked program-counter lookup and an unhandled instruction. A type assertion cannot validate stored JSON. [TypeScript narrowing](https://www.typescriptlang.org/docs/handbook/2/narrowing.html) |
| Write one visible operation per statement. Use early returns for invalid input and a plain switch for the nine opcodes. Extract a function when it names a rule that can be tested independently. Comment when a maintainer needs a non-obvious constraint or the reason for a compatibility workaround. Link a ticket only when its external evidence or removal condition matters at that line. Use Git history for routine PR provenance. | A reviewer can trace an instruction from its operand read to its next program counter without navigating a class hierarchy. |
| Propose Prettier for formatting, with two-space indentation, single quotes in TS, and omitted optional semicolons to match the shell. Propose Oxlint correctness rules and applicable React Hooks rules for TS/TSX. Keep formatting out of lint rules. Scope checks to maintained source, tests and tooling. Exclude generated output, dependencies, and reference mockups. | Add read-only lint and format checks to CI, plus an explicit local format command. Verify a conditional Hook call fails lint and badly formatted TS fails the format check. Suppress a rule only at the smallest justified scope. [Oxlint](https://oxc.rs/docs/guide/usage/linter) · [Prettier and linters](https://prettier.io/docs/integrating-with-linters) |
| Use Tailwind's complete class names in source. Map statuses to literal class sets and share theme tokens for box colors, focus, and touch targets. | Inspect the production build for all states, including error and selected. Dynamically assembled class fragments can disappear from the generated styles. [Tailwind source detection](https://tailwindcss.com/docs/detecting-classes-in-source-files) |

### Go development service

- Keep the binary entry point a mechanical delegate to the testable service runner. Compose settings, pool and HTTP routes through explicit constructors. Validate typed settings before opening listeners and report the failing setting by name. Use allowlisted structured logs and keep credentials out of tracked files, HTTP responses, and logs. Review liveness, readiness and graceful shutdown at the service boundary. [Service module](../../../backend) · [Baseline configuration](../2026-12-04-full-stack-development-baseline.md)
- Apply the per-file unit coverage target to new testable logic. The Go gate enforces 100% native statement coverage and reports function-level statement counts. Branch, function and line coverage are separate metrics. Record their measurement limits and assert observable outcomes for errors, short circuits, boundaries and recovery. The mechanical `cmd/service/main.go` delegate is the sole entry-point exclusion while it forwards only the runner's exit status. [Coverage gate](../../../tools/go-checks/check.sh) · [Threshold configuration](../../../backend/.testcoverage.yml)
- Keep the pinned formatting, vet, lint, unit, native race and vulnerability checks in the normal Go gate. Exercise refusal, timeout, readiness recovery and shutdown in the separate PostgreSQL process suite. Rehearse checkout ownership and data retention when changing the local stack or QA launchers. [Validation commands](../../../SDLC.md#validation) · [Contributor setup](../../../README.md#run-the-development-api-and-database)

### Module ownership and design patterns

| Owner | Contract and practical check |
|---|---|
| `src/screens`, `src/components` | Compose controls from native elements. Keep transient control state close to its owner. Use a screen reducer when one action changes several facts, such as deleting a row and invalidating references to it. Derive line labels and completion counts. Review renders and reducers for mutations, storage writes, worker construction, or other side effects. Keep event handlers or lifecycle effects responsible for those operations and clean up subscriptions. [React purity](https://react.dev/reference/rules/components-and-hooks-must-be-pure) · [Choosing state structure](https://react.dev/learn/choosing-the-state-structure) |
| `src/assembly` | Separate editable rows (including incomplete fields) from a validated, executable instruction union. Distinguish literal and box operands and next, end, or row targets by tag. Prepare a program once, then use one deterministic step transition for manual execution, full runs, and grading. Read a source box before assigning the destination. The core must run in Vitest without React, a DOM, a Worker, storage, timers, or locale data. |
| Worker entry | Own the running machine and budgets. Send typed commands and bounded replies identified by run ID and program revision. The UI owns the displayed snapshot. A test should deliver a stale reply after an edit and verify that the UI ignores it. A locale change should update labels while retaining the current step. |
| `src/exercises`, `src/locales`, persistence | Keep exercise content declarative, locale keys stable, and browser persistence at the application edge. Review imports so the engine never imports exercise text, components, or browser storage. Introduce a helper at the first real boundary that needs it. A generic repository interface, event bus, and per-opcode strategy classes would have no current second implementation. |

### Validation, errors, and execution safety

- Decode saved records, hash parameters, and worker messages at their entry boundaries. Check version, discriminants, lengths, and numeric bounds before indexing, allocating, or parsing a large value. Validate catalog IDs, jump references, both locales, and examples during the build checks. Use small typed parsers for the current shapes. Reconsider a schema library if independent producers begin sharing them.
- Model expected learner errors as a discriminated result with a stable diagnostic code, row ID when available, and typed parameters. The UI supplies a short localized recovery action. For missing input, highlight the read and invite the child to add a number. Reserve exceptions for unexpected failures and catch them at the worker or browser boundary. Never count a crashed or cancelled test as a pass. Verify each failure leaves the draft editable.
- Execute only enumerated operations. Keep learner text out of executable JavaScript, HTML injection APIs, URLs, and network requests. Render print output as text. Test that markup-like input appears literally. A worker provides independent scheduling and termination; resource bounds and the limited instruction set provide the execution policy. [Worker termination](https://developer.mozilla.org/en-US/docs/Web/API/Worker/terminate)
- Apply the accepted stack's input, row, literal, output, step, and grading budgets before doing the bounded work. Count manual steps cumulatively. Check output capacity before appending. Stop must terminate a busy worker independently; ignore late replies. Exercise a self-jump, a printing loop, an oversized paste, and stop-then-run. Assert that the page remains interactive and that the diagnostic identifies the limit. [Budget definitions](../2026-12-04-technology-stack.md#editor-and-execution-contract)
- For storage failures, keep the current work in memory and explain the impact on saving. Preserve unknown or corrupt records and migrate recognized versions idempotently. Test denied storage, a failed write, repeated migration, and competing tabs. Limit reset or deletion to this app's keys so unrelated projects on the same origin keep their data.

### Children, accessibility, and language

- Collect only the local data necessary to resume learning: language, bounded drafts, and achievements. Use exercise IDs for links. Keep names, ages, accounts, tracking identifiers, learner input, and program output out of telemetry. Serve UI assets locally. In a production-browser check, type a distinctive string and inspect requests and storage after running and grading. The string may appear in an intentionally saved draft; it must never leave the device through the application. Review host access logging separately before release because the host receives asset requests. Treat Vite-exposed configuration as public. [W3C privacy principles](https://www.w3.org/TR/privacy-principles/) · [Vite environment variables](https://vite.dev/guide/env-and-mode)
- Target WCAG 2.2 AA and use the project's larger 44 CSS-pixel action targets for young children. Give each control a visible or accessible name that includes row context where needed. Keep keyboard order aligned with reading order. Restore focus after adding, moving, or removing a row. Offer Move up/down even if dragging is introduced. Label boxes and outcomes in text as well as color. Announce a manual step or final error once; avoid reading every tick of an automatic run. Check keyboard-only use, screen-reader announcements, contrast, zoom/reflow, and narrow touch screens. Include a child and caregiver when testing whether the interface is understandable. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- Keep PL/EN catalogs keyed by meaning, including accessible names and errors. Translate whole messages with named parameters. Use locale plural rules where counts affect grammar. Switching language must preserve learner text, expected output, open program, and run state. Type-check key parity and exercise both languages, including Polish counts such as 1, 2, and 5. [Intl.PluralRules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/PluralRules)

### Dependencies, documentation, and review

- Keep runtime packages to direct product needs. For a new dependency, record the concrete feature, native alternative, browser support, license, and maintenance cost in the change description. Review manifest and lockfile together and run a clean `npm ci` on the pinned Node version. Browser and lint tools belong in development dependencies. [npm clean install](https://docs.npmjs.com/cli/v11/commands/npm-ci/)
- Keep README commands executable and update them in the change that alters them. Link design explanations to the owning spec. Follow the existing journal, lesson, language, and lifecycle rules in [AGENTS.md](../../../AGENTS.md). Use self-authored fixtures and link reference material for semantic claims. This lets reviewers distinguish platform limits from contest rules.
- Before adding technical prose, identify the future reader and the decision or task it helps them complete. Keep durable behavior, constraints and confirmed decisions in the owning document. Retain rejected alternatives when they explain a decision. Omit session narration and incidental discoveries. Record an unresolved finding in the task handoff only if it affects the next step.
- Keep a review focused on an observable outcome. State the affected learner journey, evidence of verification, and any remaining uncertainty. Review changes to boundaries for accessibility, privacy, failure recovery, and compatibility with earlier drafts. For a bug fix, reproduce the failing case and retain a regression test when coverage missed it. Split unrelated formatting from behavioral changes so reviewers can see what changed.

#### Deprecated APIs, dependencies and configuration

Prefer a supported API, dependency or configuration option when introducing or changing its use. If the supported replacement cannot meet a project requirement, document the affected behavior, the technical reason for retaining the exception and a concrete condition for migration where maintainers will encounter it. Keep deprecation warnings visible in development and CI. Assess their source and impact in review. Create a follow-up only for justified work outside the current change; a warning alone does not warrant an issue.

## Alternatives

Keeping the present compiler and test checks alone costs least but leaves formatting, conditional Hooks, and import-boundary mistakes to reviewers. The proposed baseline adds a formatter and a fast syntax linter; TypeScript still owns type checking. ESLint with typed typescript-eslint rules is a credible alternative when its support range includes the installed compiler. At research time the repository locks TypeScript 7.0.2 while the published typescript-eslint range ends below 6.1. Verify current compatibility before adopting either toolchain. [Lockfile](../../../package-lock.json) · [Supported versions](https://typescript-eslint.io/users/dependency-versions/) · [Typed linting](https://typescript-eslint.io/getting-started/typed-linting/)

A global store could help multiple simultaneous editors. The current shell has one active screen and the planned worker owns machine state. Local React state, a reducer for coupled edits, and pure domain functions give each change one owner and a small test surface.

## Risks

Automated checks can verify a trace or accessible name while missing a confusing interaction. A green Playwright run also cannot establish contest compatibility. Maintain separate evidence for browser behavior, comparison against the selected reference edition, and observed use by children.

## Validation

| Change | Evidence required at implementation review |
|---|---|
| Tooling baseline | On a clean install, run proposed lint and format checks, existing type check, unit tests, production build, and the existing browser suite. Verify checks flag an intentional violation on a temporary edit. Keep the existing prototype outside automated rewrites. |
| Interpreter and content | Use table-driven Vitest cases with independent expected traces. Cover each opcode, both branches, backward jumps, limits, literal whitespace, input exhaustion, and fresh state per case. Compare Step and Run with the same reference trace. Record the reference edition and resolve numeric uncertainty before claiming parity. [Vitest guide](https://vitest.dev/guide/) |
| UI, persistence, or language | Exercise the production build with Playwright using role/name locators and user-visible assertions. Keep browser contexts independent. Cover a failed exercise, correction, refresh, locale switch, and a direct hash link under a subpath as each feature lands. Run the existing Chromium, Firefox, and WebKit projects. [Playwright best practices](https://playwright.dev/docs/best-practices) |
| Documentation-only change | Resolve local links and verify command names against the manifest. For changes to setup instructions, execute the affected commands. Keep claimed results separate from future acceptance criteria. |

## Open Questions

Which contest edition supplies the definitive reference traces, and which older phone or tablet will be used to calibrate execution budgets and validate touch interaction? These remain product decisions from the accepted stack.
