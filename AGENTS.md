# Language

Write repository documentation, code identifiers, comments, and development materials in English. Use the intended audience's language for localized content. Preserve official Assembly instruction names when referring to the Polish competition materials.

# Project workflow

## Planning and verification

For complex tasks, outline the intended outcome, the steps, and how to verify success before editing. Use the existing specification when available. Revisit the plan if evidence contradicts an assumption.

Run the relevant automated tests. For a bug fix, reproduce the failure first and add a focused regression test if existing coverage misses it. Check the changed behavior through its normal entry point against the acceptance criteria. For a prototype interaction, try the affected learner journey in the browser. Report what passed and identify any checks still outstanding.

## Specifications

Store active spec-driven development (SDD) specifications in `.ai/specs/YYYY-MM-DD-slug.md`. Use the creation date and a descriptive lowercase, hyphen-separated slug. Before starting or resuming a task, check for a relevant specification and read it. Keep the goals and acceptance criteria current.

Move completed specifications to `.ai/specs/implemented/` after implementation. Move withdrawn or superseded specifications to `.ai/specs/archive/`. Preserve the filename when moving a specification and update its link in the run header.

## Task journals

Use one journal per AI-assisted task across all commits and sessions.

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

Use one npm package with the committed lockfile, React, strict TypeScript, Vite, and Tailwind CSS. Keep static hosting and hash-based deep links working under a subpath. Use native accessible controls first and add shadcn/ui or drag and drop only for a demonstrated interaction need.

Keep learner-facing strings in the typed Polish and English catalogs. Keep screen state local where possible. The planned Assembly execution core must be independent of React and shared by Step, Run, and Check through a dedicated worker. Preserve the mockups in `prototypes/` as design references.

Run `npm run check` and `npm run build` for application changes. For interface changes also run `npm run test:e2e`. Use `npm run format` to apply the shared style. Keep learner data local, validate external values at their entry points, and preserve keyboard focus and accessible names when controls change. Report the affected journey and its verification in review. See the [engineering standards](.ai/specs/implemented/2026-12-04-engineering-standards.md) for detailed rules and [README.md](README.md) for setup.

Every new feature with unit-testable logic must achieve **100% unit-test coverage** of statements, branches, functions and lines in each affected source file. Assert observable outcomes and failure recovery. Keep tests independent of implementation details and derive expected results independently of the code under test. Run `npm run test:coverage` and keep new logic inside its scope.

For the Assembly interpreter, cover every opcode, branch, boundary and execution limit with expected state and output traces. For instruction validation, assert acceptance, rejection and the precise diagnostic. For solution grading, cover whitespace-sensitive differences, fresh state per case and failed or interrupted runs. Keep worker and browser integration tests separate from the unit coverage gate.
