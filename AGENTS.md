# Pudełkowo

Polish-first learning platform for children practising the educational Assembly language used in InstaLogik. One repository holds the React web client (`src/`), a Go development API (`backend/`) and interactive design prototypes (`prototypes/`). See [README.md](README.md) for setup.

# Language

Write repository documentation, code identifiers, comments, and development materials in English. Use the intended audience's language for localized content. Preserve official Assembly instruction names when referring to the Polish competition materials.

# Project workflow

## Planning and verification

For complex tasks, outline the intended outcome, the steps, and how to verify success before editing.

Check the changed behavior through its normal entry point against the acceptance criteria. Report what passed and identify any checks still outstanding.

## Specifications

Store active spec-driven development (SDD) specifications in `.ai/specs/YYYY-MM-DD-slug.md`, dated by creation, with a lowercase hyphenated slug. Before starting or resuming a task, check for a relevant specification and read it. Keep the goals and acceptance criteria current.

For Open Mercato specifications, preserve the original path and native Delta/capability lifecycle so references remain resolvable. For other specifications, move completed specifications to `.ai/specs/implemented/` after implementation. Move withdrawn or superseded specifications to `.ai/specs/archive/`. Preserve the filename when moving a specification and update its link in the run header.

## Task journals

Open Mercato tasks use their native tracking artifacts. Resume a flat run via the PR's `Tracking plan:` and its Progress section, or a loop via `Tracking run folder:`, PLAN, HANDOFF, NOTIFY and checkpoint records. Preserve step IDs, status formats, claim checks and recovery procedures. Spec-only runs use their spec handoff. Do not add a parallel task journal.

For work outside these workflows, use one journal per task across commits and sessions.

1. Before resuming a task, find and read its journal in `.ai/runs/`. Check the current files and any uncommitted changes against its last entry, then continue from the first unfinished step in the same journal.
2. When preparing the task's first commit, create `.ai/runs/YYYY-MM-DD-slug.md`. Use the day the task started, even if the first commit happens later. Keep that filename for the life of the task.
3. Start the file with the header below. Keep the goals and status current in place. Link the specification if one exists, otherwise write `None`. Use `Status: in-progress` until the task is complete, then set `Status: done`.

   ```markdown
   # Task title

   Goals: <intended outcome>
   Specification: <relative Markdown link or None>
   Status: in-progress
   ```

4. Before every task commit, append a dated entry of 2–5 lines. State the scope of the change, any relevant decision or pitfall, the verification result, and the next concrete step. Link to relevant files when they help someone resume. Keep long logs and chat transcripts out of the journal. Write `Remaining: none` when complete. Leave all earlier entries intact.
5. Include the journal update in the same commit as the changes it describes. Before committing, check that the staged changes and the new entry agree.

## Lessons

Consult `.ai/lessons.md` before starting or resuming work and follow links relevant to the task. After a correction, record a lesson there if it can prevent a repeat. Describe the condition that exposed the mistake and the check or action that would catch it next time. For a lesson that needs supporting context, write a focused note in `.ai/lessons/` and link to it from the index. Update or remove stale advice. Keep routine progress in the task journal.

Keep specifications, journals, and lessons concise and concrete. Omit obvious observations.

## Application conventions

Keep one root npm application package and committed lockfile for React, strict TypeScript, Vite and Tailwind CSS. The only approved exception is the tool-only package in `tools/openapi-typescript/`; keep the frontend compiler and client in the root package.

Keep guest navigation and learning flows runnable from the static build. Keep learner data local and validate external values at their entry points. Keep local credentials and ownership state in ignored paths.

Run `npm run check` and `npm run build` for application changes. Use `npm run format` to apply the shared style. Report the affected journey and its verification in review.

Every new feature with unit-testable logic must achieve **100% unit-test coverage** of statements, branches, functions and lines in each affected source file. Assert observable outcomes and failure recovery. Keep tests independent of implementation details and derive expected results independently of the code under test. Run `npm run test:coverage` for logic covered by Vitest, including maintained JavaScript tooling, and keep new logic inside the applicable coverage gate.

On a macOS Codex session with `CODEX_SANDBOX=seatbelt`, request native browser approval before any browser launch, including one-off probes and fresh-worktree test runs. An existing approved CDP session can be used for checks that only attach. Keep independent suites from competing for the same preview ports. The repository test entry points fail early in this restricted environment.

After editing any `AGENTS.md`, run `npm run check:agents`.

## Task routing

| When the task involves… | Read first | Key rules |
| --- | --- | --- |
| Bug fix | [Lessons](.ai/lessons.md), [validation commands](SDLC.md#validation), the spec of the affected feature | Reproduce the failure first and add a focused regression test if existing coverage misses it. |
| New feature | [Engineering standards](.ai/specs/implemented/2026-12-04-engineering-standards.md), [Definition of Ready](SDLC.md#definition-of-ready), [stack](.ai/specs/2026-12-04-technology-stack.md) | |
| Refactor | [Module ownership and design patterns](.ai/specs/implemented/2026-12-04-engineering-standards.md#module-ownership-and-design-patterns), [compatibility](BACKWARD_COMPATIBILITY.md) | |
| Review or a public contract | [Review criteria](CODE_REVIEW.md), [compatibility](BACKWARD_COMPATIBILITY.md) | Follow the affected contract through implementation, tests and documentation. |
| Web client code in `src/` | [src/AGENTS.md](src/AGENTS.md) | |
| Assembly interpreter, validation or grading | [src/AGENTS.md](src/AGENTS.md), [Assembly Laboratory spec](.ai/specs/2026-12-07-assembly-laboratory.md) | |
| Go code (all of it lives in the `backend/` module) | [backend/AGENTS.md](backend/AGENTS.md) | |
| Database schema or migration | [backend/AGENTS.md](backend/AGENTS.md), [schema releases](README.md#apply-a-reviewed-schema-release), [migration checks](README.md#check-migration-history-and-generated-queries) | |
| Design prototypes in `prototypes/` | [prototypes/AGENTS.md](prototypes/AGENTS.md) | Preserve the mockups as design references. |
| OpenAPI contract or generated clients | [OpenAPI contracts](README.md#verify-the-openapi-contracts), [OpenAPI spec](.ai/specs/2026-12-05-openapi-toolchain-interoperability.md), [compatibility](BACKWARD_COMPATIBILITY.md) | Install `tools/openapi-typescript/` independently with npm. |
| Dependency update or security audit | [Dependencies and review](.ai/specs/implemented/2026-12-04-engineering-standards.md#dependencies-documentation-and-review) | Include both `package-lock.json` and `tools/openapi-typescript/package-lock.json`. |
| Local API, database or QA environment | [Development API and database](README.md#run-the-development-api-and-database), [QA environment](README.md#run-the-checkout-owned-qa-environment), [shared browser QA](SDLC.md#shared-browser-qa) | Use the checkout-owned recipes. |
| Browser QA of a learner journey | [Browser provider](.ai/browsers/agent-browser.md), [shared browser QA](SDLC.md#shared-browser-qa) | |
| Product discovery, a brief, or a backlog | [Product concept](docs/product-concept.md), [scope and research](.ai/specs/2026-12-04-expanded-learning-platform.md), then the native product brief when present | Reuse evidence and decision owners. Record the question that still needs new research. |
| UI design, implementation or review | Read the [design index](.ai/design/README.md), the [contributor guide and catalog entry points](docs/design-system.md#start-here). | Check the affected learner journey against those contracts and its audit evidence. |
| A specification or material design decision | [Stack](.ai/specs/2026-12-04-technology-stack.md), [delivery and spec review](SDLC.md), prior related specs | State the simplest viable option and actual consumers of shared mechanisms. Follow the spec review gate on every entry path. |
| PR execution, QA or merge | [Delivery process](SDLC.md) | Use the configured tracker, validation gate and browser provider. |
| Technical documentation: a README, guide, reference, architecture overview, RFC, ADR, runbook, postmortem or documentation review | [Technical documentation routing](.ai/technical-documentation.md) | Use the named skill when available. Keep workflow-owned artifacts in the owning workflow's format. |
| <!-- discovery:routing-start --> Checking a brief or backlog before filing tickets | Read `.ai/specs/product-brief.md` and `.ai/specs/backlog.md` when available, the [research notes](.ai/specs/research/), and the [readiness](SDLC.md#definition-of-ready) and [decision rules](SDLC.md#product-decisions-as-a-protected-contract). | Honor active decisions in the brief. Treat synthetic personas as hypotheses to test. <!-- discovery:routing-end --> |
