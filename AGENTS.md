# Language

Write repository documentation, code identifiers, comments, and development materials in English. Use the intended audience's language for localized content. Preserve official Assembly instruction names when referring to the Polish competition materials.

# Project workflow

## Planning and verification

For complex tasks, outline the intended outcome, the steps, and how to verify success before editing. Use the existing specification when available. Revisit the plan if evidence contradicts an assumption.

Run the relevant automated tests. For a bug fix, reproduce the failure first and add a focused regression test if existing coverage misses it. Check the changed behavior through its normal entry point against the acceptance criteria. For a prototype interaction, try the affected learner journey in the browser. Report what passed and identify any checks still outstanding.

## Specifications

Store active spec-driven development (SDD) specifications in `.ai/specs/YYYY-MM-DD-slug.md`. Use the creation date and a descriptive lowercase, hyphen-separated slug. Before starting or resuming a task, check for a relevant specification and read it. Keep the goals and acceptance criteria current.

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

Keep specifications, journals, and lessons concise, concrete, and current. Omit obvious observations.

## Application conventions

Keep one root npm application package and committed lockfile for React, strict TypeScript, Vite and Tailwind CSS. The approved tool-only exception is `tools/openapi-typescript/`, with its own private package.json and package-lock.json for the published generator and its compatible TypeScript 5 peer. Install it independently with npm. Keep the frontend compiler and client in the root package. Include both lockfiles in dependency updates and security audits once the tool package lands. Keep static hosting and hash-based deep links working under a subpath. Use the approved [Orbita component foundation](.ai/design/references.md#component-foundation) for shared controls. Add drag and drop only for a demonstrated interaction need.

Keep learner-facing strings in the typed Polish and English catalogs. Keep screen state local where possible. The planned Assembly execution core must be independent of React and shared by Step, Run, and Check through a dedicated worker. Preserve the mockups in `prototypes/` as design references.

Keep the Go development service in the `backend/` module. Maintain explicit constructor wiring and validate settings at startup. Keep guest navigation and learning flows runnable from the static build. Use the [checkout-owned developer and QA recipes](README.md#run-the-development-api-and-database) and keep local credentials and ownership state in ignored paths.

Run `npm run check` and `npm run build` for application changes. For interface changes also run `npm run test:e2e`. Use `npm run format` to apply the shared style. Keep learner data local, validate external values at their entry points, and preserve keyboard focus and accessible names when controls change. Report the affected journey and its verification in review. See the [engineering standards](.ai/specs/implemented/2026-12-04-engineering-standards.md) for detailed rules and [README.md](README.md) for setup.

Every new feature with unit-testable logic must achieve **100% unit-test coverage** of statements, branches, functions and lines in each affected source file. Assert observable outcomes and failure recovery. Keep tests independent of implementation details and derive expected results independently of the code under test. Run `npm run test:coverage` for logic covered by Vitest, including maintained JavaScript tooling, and keep new logic inside the applicable coverage gate.

For backend changes run `npm run check:go`. The per-file target covers the same four measures. The Go gate measures statements. Assert error outcomes, short circuits, boundaries and recovery independently and record metrics the tool does not measure. Run the separate Docker checks for service lifecycle changes. See the [validation commands](SDLC.md#validation).

On a macOS Codex session with `CODEX_SANDBOX=seatbelt`, request native browser approval before any browser launch, including one-off probes and fresh-worktree test runs. An existing approved CDP session can be used for checks that only attach. Keep independent suites from competing for the same preview ports. The repository test entry points fail early in this restricted environment.

For the Assembly interpreter, cover every opcode, branch, boundary and execution limit with expected state and output traces. For instruction validation, assert acceptance, rejection and the precise diagnostic. For solution grading, cover whitespace-sensitive differences, fresh state per case and failed or interrupted runs. Keep worker and browser integration tests separate from the unit coverage gate.


## Task routing

| When the task involves… | Read first | Key rules |
| --- | --- | --- |
| Product discovery, a brief, or a backlog | [Product concept](docs/product-concept.md), [scope and research](.ai/specs/2026-12-04-expanded-learning-platform.md), then the native product brief when present | Reuse evidence and decision owners. Record the question that still needs new research. |
| UI design, implementation or review | Read the [design index](.ai/design/README.md), the [contributor guide and catalog entry points](docs/design-system.md#start-here). | Check the affected learner journey against those contracts and its audit evidence. |
| A specification or material design decision | [Stack](.ai/specs/2026-12-04-technology-stack.md), [delivery and spec review](SDLC.md), prior related specs | State the simplest viable option and actual consumers of shared mechanisms. Follow the spec review gate on every entry path. |
| Review or a public contract | [Review criteria](CODE_REVIEW.md), [compatibility](BACKWARD_COMPATIBILITY.md) | Follow the affected contract through implementation, tests and documentation. |
| PR execution, QA or merge | [Delivery process](SDLC.md) | Use the configured tracker, validation gate and browser provider. |
| <!-- discovery:routing-start --> Checking a brief or backlog before filing tickets | Read `.ai/specs/product-brief.md` and `.ai/specs/backlog.md` when available, the [research notes](.ai/specs/research/), and the [readiness](SDLC.md#definition-of-ready) and [decision rules](SDLC.md#product-decisions-as-a-protected-contract). | Honor active decisions in the brief. Treat synthetic personas as hypotheses to test. <!-- discovery:routing-end --> |

## Technical documentation

Select the row by the reader's need. Discover the named skill in the current host's installed catalog. Use it when available and load its own references on demand. Keep product briefs, specs, run state, PR reports, release notes and QA evidence in the owning workflow's format.

| Reader needs | Local skill |
| --- | --- |
| An accurate README, setup guide, user guide or reference | `documentation` |
| An overview of the implemented runtime or its boundaries | `architecture-docs` |
| Review of a consequential, unresolved choice with real alternatives | `rfc` if a separate proposal adds value beyond the spec |
| A durable record of a human decision and its stated rationale | `adr` |
| A repeatable operational procedure with verification and recovery | `runbook` |
| An account of an actual incident supported by records | `postmortem` |
| Independent verification of technical documentation affected by a diff | `documentation-review` |

If a selected skill or its reviewer is unavailable, state that briefly and complete the same work with public repository evidence. Identify the reader, update the existing source of truth, distinguish observed from proposed behavior, and verify material claims against code, tests or a confirmed human decision. For operational instructions check commands, expected outcomes and recovery. Have a separate reviewer check the affected document against those sources and record material findings or a clear pass. The spec review and CI gates apply on both paths. Local helper installation details belong outside shared reports.
