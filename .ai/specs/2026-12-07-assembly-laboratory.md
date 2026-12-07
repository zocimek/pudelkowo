# Assembly Laboratory

Extends: .ai/specs/2026-12-04-technology-stack.md
Extends: .ai/specs/2026-12-04-full-stack-foundations.md
Extends: .ai/specs/2026-12-04-expanded-learning-platform.md
Extends: .ai/specs/2026-12-05-go-wasm-runtime-experiment.md
Extends: .ai/specs/2026-12-07-educational-core-materials-and-library.md
Extends: .ai/specs/2026-12-07-accounts-profiles-application-shell.md

## TLDR

A primary-school learner should be able to write a program, see what one instruction actually did and repair a failed example independently. The production shell currently opens section placeholders. This proposal brings the standalone and task journeys into one Laboratory with separately deliverable execution, editor and checking requirements under #45, #24 and #26.

## Decisions in play

The Product Owner chose three first-release behaviors in discovery on 2026-12-07. Every actual program edit starts execution over, including a change to an instruction that has yet to run. Play uses manual Step at a selectable pace, with Pause and resume. Step Back awaits learner observation and runtime performance and memory measurements. The learner can inspect the last transition and replay from the beginning with the same input. Editor undo/redo is a separate capability.

In the final walkthrough the Product Owner approved an editable first-visit example that waits for the learner to act. An existing standalone draft takes priority even when empty. The owner also chose to keep the failed case's input active after a program edit so the learner can try the correction immediately. The debugger identifies the active source and offers a one-action return to the saved manual input.

The owner also approved a choice when a task is updated: continue from the learner’s earlier program or start fresh. Lesson 6 will decide whether to emphasize either action. The original draft and results stay with the earlier revision. Restoring earlier program text through an edit does not revive its verdict. Check during Play pauses at a committed instruction boundary and requires explicit resumption. [Product Owner confirmation on PR #54](https://github.com/zocimek/pudelkowo/pull/54#issuecomment-7483696296)

D02/D03 and R01/R05/R06 protect free guest entry, original tasks and free scenario order. R04 and D06/D07 govern language evidence and runtime selection. D04/D05, D08/D09 and R07/R08 govern private ownership, access, save acknowledgements and result provenance. N02–N04 keep creator tools, contest infrastructure and public rankings outside this journey. The Product Owner retains these decisions and their change procedure in the [brief](product-brief.md).

**[Product Owner correction, 2026-12-07 (PR #55)](https://github.com/zocimek/pudelkowo/pull/55#issuecomment-7495283915).** The naming clauses of [B02](../design/references.md#screen-decisions) and [P2](../design/references.md#accepted-resolutions) previously required official Polish names in the English interface. PL retains official InstaLogik naming. EN presents the same instructions and effects in natural English. PR #55 amends the shared UX rationale, B02, P2 and the [Storybook design authority](2026-12-05-design-system-storybook.md#inventory-and-design-authority) accordingly. D07 remains the runtime reference.

## Evidence and current behavior

The [brief](product-brief.md) records one family's reported difficulty translating a method into Assembly. Independent comprehension of the editor and benefit from playback controls remain unmeasured. The [router](../../src/routes.ts), [section screen](../../src/screens/SectionScreen.tsx) and [step formatter](../../src/components/product/step.ts) provide existing entry and presentation contracts. The production shell has no executable Lab. The [original prototype](../../prototypes/learning.ts) exercises local simulation, a short trace and rewind. Its local storage, instruction limits and language behavior do not establish production guarantees.

[Draft PR #52, owner iteration](https://github.com/zocimek/pudelkowo/pull/52#issuecomment-7477062982) compares sentence, block and listing variants on the same draft. The [block workshop](https://github.com/zocimek/pudelkowo/pull/52#issuecomment-7477741917) exercises inline replacement, insertion, reordering and a missing destination. The [failed-case walkthrough](https://github.com/zocimek/pudelkowo/pull/52#issuecomment-7478069599) traces input 2 from a clean start, observes 4 against 6, edits and checks again. The [later proposals](https://github.com/zocimek/pudelkowo/pull/52#issuecomment-7479812231) bring arrows alongside the grip and a named removal control to each row. These are owner feedback and technical observations. No child preference or visual direction has been established.

The three supplied HTML studies offer distinct interaction examples. In `algolab.html` the learner can collapse and recover the task, then switch between preview and tests. Its stack arithmetic belongs to the example. In `algolab_wasm_interaktywna_nauka_algorytm_w.html` the paced board simulation invites observation between moves. In `ekran_misji_ucznia_algorytmy_4_8.html` the stairs, boxes and controls relate the current action to visible state. For Assembly, that evidence must come from the worker's actual executed line, condition, destination, input, boxes and exact output. Lesson 6 owns visual design.

## Delivery boundaries

The same worker-owned semantics serve Step, Run and Check offline after loading. [D07](research/decisions/D07-runtime-experiment-reference.md) protects the prerequisites and agreed budgets for the Go/WASM candidate. Issue #5 owns the decision and #45 extends independent fixtures only for documented behavior. Q02 remains with the owner for disputed semantics. Issue #26 owns local exact-output checking and debugging a failed case. Future server confirmation belongs to #37.

[D08](research/decisions/D08-independent-learning-and-feature-sequence.md), [D09](research/decisions/D09-local-first-autosave.md) and the [shell consumer contract](2026-12-07-accounts-profiles-application-shell.md#contract-for-future-consumers) govern workspace isolation and recovery. The Lab describes the draft and when it changes. Guest persistence, private records and conflict handling use #28, #33 and #35 respectively. Guest learning is independent of account services. Q06 retains ownership of private durable-copy policy.

## Prior spec drift

- The stack's editor and the expanded platform's debugger and replay are proposals. The shipped [InstructionRow](../../src/components/product/InstructionRow.tsx) supplies a numbered row and execution markers. The [Lab pattern](../../src/components/patterns/Lab.tsx) and [formatter](../../src/components/product/step.ts) consume prepared content. Production has no worker behind those controls. Foundations already supersedes the older TypeScript-only runtime assumption. The PR #52 hot-edit exception ends at the prototype.
- The educational core specifies a revisioned collection with a first typed-text response. A program task will extend that boundary with authored integer inputs and exact expected output. The current [exercise route](../../src/routes.ts) recognizes a slug. Loading a task, resuming a program and private writes are future behavior. Accounts and Shell is a merged specification, not a deployed service.

## UI/UX

**Start and build.** Open Playground as a guest to edit a scratch program and input. On first entry with no scratch draft, show a short, fully editable example at step zero. Its first Step produces a visible effect using documented operations covered by #45. Offer editing, Step, Play, Run and a simple way to start empty immediately. A recovered draft takes precedence, including an intentionally empty program. For a program task show its original prompt, example input and visibly separate example output, plus any authored starter. Offer the task again in one action after collapsing it. Preserve the same draft across direct exercise and scenario entry. In a free playground Run/Step use the learner's input. Check is available when an authored case set is attached, including for a standalone programming exercise.

**Observe.** Build gives priority to reading and editing the whole program. Execution gives priority to the controls, the last instruction and its effect, and the next line or end. Opening either view executes zero instructions. Step from Build opens Execution and advances once. Return to Build quiesces active work, keeps the last committed observation available and returns focus to the selected instruction or Add. Switching language, selecting a row, scrolling and opening the prompt do not change the prepared program, snapshot or result. Layout, palette, typography and placement of pace controls belong to lesson 6.

**Read and repair.** Render one compact sentence per instruction, in the chosen interface language. Read operands in sentence order. Show only applicable editable fragments, including both conditional destinations. Reuse typed PL/EN catalogs, InstructionRow, MemoryBox, StepSummary, ProgramOutput, Feedback and Disclosure where their contracts fit. Give each control its action, operand role and current line as an accessible name. Use native buttons for the compact up/down actions adjacent to the drag grip and × for removal. Keep targets distinct and keyboard reachable. Text and programmatic state distinguish selection, executed and next, including a self-jump where both markers share one row.

### Instruction language

Use the active locale for palette entries, inline controls and dropdown options, drag previews and announcements, executed and next lines, traces, effects, errors and accessible names. These example sentences also specify connector wording and the two jump branches.

| English palette entry | English instruction in the program |
| --- | --- |
| Read into | `Read into A` |
| Set | `Set B to 5` |
| Increase | `Increase B by A` |
| Decrease | `Decrease B by 1` |
| Print box | `Print box B` |
| Print text | `Print text "A  B"` |
| Start a new line | `Start a new line` |
| Jump to | `Jump to line 3` or `Jump to the end` |
| If | `If A = 2 then jump to line 4 otherwise jump to line 3` |

An editable text field marks the literal in Build. In read-only sentences, use JSON string notation: surround the literal with double quotes and render embedded quotes, tabs and newlines as `\"`, `\t` and `\n` respectively. Keep box letters, comparison symbols, numeric draft text, authored literals and exact output intact. Both locales resolve from the same internal opcodes and stable row and target IDs. Persisted programs and any future import/export grammar stay independent of these display strings.

Where the instruction reference supports a symbolic next destination, render it as “the next line”, for example `Jump to the next line`. Its target follows the immediately following position after a reorder. PR #55’s editable fixtures model stable row IDs and End. The symbolic destination belongs to the existing #45 conformance case when supported by the runtime. These English phrases define display wording only.

**Existing consumers in PR #55.** Apply the locale catalog to the live Home example, the Learning and Lab patterns (including their hints), the Step and StepSummary examples, the Select option specimen and the full Laboratory workspace. Update the existing Home/browser, pattern, Select and step-format assertions that assumed Polish instruction text in EN. D07’s Polish source programs and independently derived expected numeric states and exact outputs remain the conformance evidence.

**Evidence for lesson 6.** Check prompt → first Step → effect without tabbing through the editor, and failed case → edit → recheck in PL/EN, both themes, keyboard and touch, at 320 × 568, a wider phone and desktop, with enlarged text. Keep long conditions, signed values, output whitespace and focus readable. Use the same task across variants to observe whether a primary-school learner independently explains an instruction, changes a target and identifies what happened after a jump. Record prompts and hesitation separately from technical pass results. Q01/Q04 remain open. [Design decisions B01–B08](../design/references.md)

The [Code.org Maze introduction](https://studio.code.org/hoc/1) connects adding one instruction to an immediately observable move. Here a learner can instead point to a changed box or the selected branch even when every value stays the same. [Moodle CodeRunner](https://docs.moodle.org/34/en/CodeRunner_question_type) exposes case-level feedback on submission. The Lab adds replay of the actual failing input and can do so offline in its own worker. Neither a generic multi-language runner nor a second execution engine serves this journey.

## Architecture and execution contract

1. **Prepare.** The editor owns stable row identities, incomplete field text, configured input and selection. Validate bounded draft shape at load and message boundaries. Resolve named jumps to one-based display lines and engine destinations when preparing an immutable program revision. The core owns instruction validation and transitions. Form feedback can identify an incomplete field without predicting a machine result. Treat program text and printed output as data.
2. **Execute.** Subject to #5, a pure Go package serves native verification and the WASM adapter in a dedicated Web Worker. It has no React, browser, clock, network or database dependency. Step, Run, Play and each Check case call the same transition. JS schedules and presents observations. Use worker generation, run/request identity, program edit-version ID and ordered replies to reject obsolete messages, including across worker replacement, reset, edit and profile handoff. Bind private callbacks to the shell's authorized context. A worker load or version mismatch leaves the draft editable and offers retry. Declare offline execution ready only when the worker entry, matching loader and imports, runtime and required bundled case data are actually available for both initial use and worker recreation under the deployment subpath. Loading the shell HTML alone establishes no such guarantee. Preload transfer, impact on shell startup and retained memory in production remain unmeasured. In #24, measure these costs on the target device and choose how to retain or reacquire the resources locally after testing feasibility. If resources are missing, preserve edits, show the unavailable state and offer retry. D07 measures its own cold-click experiment with runtime assets initially unfetched. Offline cold launch and content downloads belong elsewhere.
3. **Observe.** A committed transition identifies the executed row, next row or END, count, previous and current A–D, input cursor, exact output append and actual branch outcome/destination where applicable. Explain it with deterministic localized templates. Report the consumed value on a read, before → after on a change, literal appended text on a print, tested operands and selected destination on a condition, destination on a jump and a clear unchanged state where applicable. A rejected instruction has its own diagnostic and never masquerades as a completed step. Keep only the bounded state needed for the current observation. No LLM, simulated trace or history of every machine state.

| Action | Observable contract |
| --- | --- |
| Step | From ready or paused, commit one instruction at the next line. On the final permitted instruction report completion if it reaches END, otherwise report the limit immediately. Terminal states allow a fresh run or reset. |
| Run | Start a fresh execution of the selected program and input. Run as fast as bounded cooperative batches permit. Display bounded progress and the actual final observation. No deliberate playback delay. |
| Play / Pause | From ready or paused, schedule one Step at a time after the preceding observation is visible. Offer a few named, ordered pace levels. Changing pace affects the next delay. Pause cancels queued advances and settles any in-flight step at a committed boundary. From acknowledged Pause, Step advances once or Play resumes from that next line. No catch-up burst, duplicate advance or reset of counters on resume. |
| Stop | Interrupt active execution or checking. Acknowledge the last committed boundary. If completion won the race, report its actual status. A stopped execution cannot step onward. Run or Reset starts fresh. If the watchdog terminates the worker and its machine is lost, report interruption. Label the last committed observation received from that run as historical, if one exists. Unless the worker acknowledged its final boundary before termination, whether additional instructions ran is unknown. This also applies during Run or Play when no Stop or Pause was requested. That observation cannot be resumed. Keep the draft and active input for a fresh start at step zero. During Check retain completed cases, mark the active case interrupted and mark queued cases unrun. |
| Reset | Quiesce obsolete requests and restore step zero with the same program and configured input, including a replay input while tracing that case. Boxes A–D are zero, input is unread, output is empty, no executed marker and the first row is next if present. An empty program stays empty. |

Preserve [D07's reference and budgets](research/2026-12-05-assembly-runtime-reference.md#browser-protocol-for-the-future-evaluation) and the [experiment protocol](2026-12-05-go-wasm-runtime-experiment.md). Each locked browser engine on the specified physical N4020/4 GB rig must meet compressed runtime ≤1 MiB, p95 cold/warm startup ≤1000/250 ms, first visible step ≤1100/350 ms, subsequent Step and cooperative Stop ≤100 ms, p95 frame interval ≤33.4 ms, max ≤100 ms and incremental peak memory ≤128 MiB. Keep cold/warm sampling, invalidation rules, 256-instruction maximum batches and native/worker fixture checks. A valid functional failure vetoes Go. Inconclusive or failed #5 returns the measured limitation for decision before production runtime work. No automatic TypeScript fallback. Playback delays belong outside timed Run, Check and D07 measurements.

Distinguish product resource budgets from contest semantics. Start from the [stack's proposed bounds](2026-12-04-technology-stack.md#editor-and-execution-contract) for rows, input bytes/count, literal/output length, cases, cumulative per-run and whole-check instructions, and an independent wall-clock watchdog. Validate safe, finite production values on the target device before enabling execution. Bound before parsing, appending, copying or allocating. Charge Step and Play cumulatively to the same run across pauses. Bound each full check across its fresh cases. Test below/at/above each cap and interruption of a silent loop. The prototype's 1,000-step limit and JavaScript numeric range are excluded as conformance evidence.

## Data Model

```mermaid
flowchart LR
    entity_1["Program draft"] -->|zero to many ordered| entity_2["Editor row"]
    entity_2 -->|optional jump destination| entity_2
    entity_1 -->|optional exact revision| entity_3["Programming activity"]
    entity_3 -->|one to many authored| entity_4["Case"]
    entity_5["Local check result"] -->|one tested revision| entity_1
    entity_5 -->|one outcome per attempted case| entity_4
```

The Lab supplies a versioned draft payload to the existing persistence owners. It contains the playground or material ID and revision, ordered rows with stable IDs, operand text including unfinished edits, branch references, configured manual input and a durable program edit-version ID. Use absence of a draft in its workspace to distinguish first entry from a saved zero-row draft. Changing the material revision must not silently overwrite an earlier draft or regrade its results. Preserve historical work for the matching revision and label an unavailable revision. Replaying a failed case selects its input for the debugger without overwriting the draft’s manual input. During a repair, retain the selected case input and its source label across the execution reset. Switching back to manual input takes one action and prepares a fresh execution with the saved value. Keep execution snapshots, pace ticks, box values and full traces out of save and sync.

Allocate a fresh opaque edit-version ID when initializing a draft and on each real program edit, including an incomplete operand change. Allocate offline with collision resistance across devices and tabs, even for simultaneous edits of the same base. Checkpoint the ID with its corresponding program in one consistent save. Restoring, retrying or syncing that version preserves its ID. Selection, presentation, input source/data and execution controls do not edit the program. The immutable prepared program revision is identified by this same edit-version ID. Material revision identifies the authored task version. Worker generation distinguishes worker instances, run/request identity correlates messages with the execution and command that issued them, and persistence record revision protects conditional writes. Keep the ID format private to the persistence contract.

Resolve direct/scenario entries through the educational core’s author-declared standalone flag and exact scenario membership. Use the educational core’s planned unavailable-material state and Library return for a scenario-only direct link. The shipped router currently recognizes the slug shape only. Keep historical resolution with the catalog owner. Authors use the PL or EN instruction vocabulary of the interface catalog for the corresponding task body. If the English body is unavailable, render the complete Polish body with its language label. The English editor and palette still use English. This release accepts that English-interface learners consulting a Polish-only body or official material have no in-product glossary. The Storybook glossary is a contributor reference. Preserve the authored Polish text and language marking, including exact literals and whitespace. Preserve original example and program data in either language. Each programming activity pins its authored prompt, examples and nonempty bounded case set to a material ID/revision. Each case has a stable identity within that revision, ordered integer input and independently solved expected output. Within the owning workspace a Check result carries the exact program edit-version ID, material ID and revision, identity of the immutable authored case set at that revision, and terminal status. Compare the entire binding before presenting the result as current, including after reload. A changed case set requires a new authored revision. An interrupted or failed check cannot become a pass even with a matching binding. Store only bounded practice records needed by D09. A stale result cannot complete revised work. Schema design for shared records, migrations and transport belongs to #28/#33/#35. Preserve old records on a failed or unsupported read. Exercise the first persisted format against prior-version fixtures on subsequent changes. [Compatibility contract](../../BACKWARD_COMPATIBILITY.md)

## Delta

### Capability: assembly-program-editor

#### ADDED Requirement: Initialize the editor from the learner's workspace

The Lab SHALL restore an existing draft first and initialize a new draft for its entry context only when that workspace has no draft.

##### Scenario: First standalone visit and return to an empty draft

- WHEN a learner first opens Playground and the workspace confirms that no scratch draft exists
- THEN the short example is fully editable at step zero. Opening it executes nothing. The learner can edit immediately, choose Play or Run, or use Step once and see the actual effect of the first conformance-covered instruction.
- WHEN the learner chooses to start empty or deletes the last instruction
- THEN the editor stays empty through view changes and Reset. Once saved, that empty draft reopens empty. A saved nonempty draft likewise restores its own rows.
- WHEN restoration is still pending or a stored draft cannot be read
- THEN wait for the pending read before initializing a saved draft. On failure allow an in-memory session with a recovery notice. Its example or edits cannot automatically replace the unreadable original.

##### Scenario: Open a programming task

- WHEN the authorized workspace has no draft for the programming activity at any revision
- THEN initialize its editor from the material author's optional starter, or leave it empty if none is supplied. Subsequent visits restore the learner's task draft, including a saved empty one. The standalone example belongs only to Playground.

#### ADDED Requirement: Continue a task after a material update

The Lab SHALL give an existing draft for the current material revision precedence, including an empty draft. If only an earlier draft exists for that activity in the same workspace, explain the update and offer two explicit choices before initializing the new draft. Identify the source material revision. “Safely readable” means the saved draft structure can be validated for editing, including unfinished instructions.

##### Scenario: Continue or start fresh

- WHEN revision 2 replaces revision 1 and the learner chooses Continue with my program
- THEN copy the selected earlier draft’s validated editable rows, targets and manual input into a new revision-2 draft with a fresh edit-version ID at step zero. Retain revision 1 and its historical results. Show the new draft as unchecked. Check uses revision 2’s independently authored cases.
- WHEN the learner chooses Start fresh instead
- THEN initialize revision 2 from its optional starter or an empty program. Preserve the earlier draft and history in either path. Leaving without choosing creates no replacement draft.
- WHEN revisions 1 and 2 both have drafts and revision 3 has none
- THEN offer the highest earlier revision with a safely readable draft for this learner and activity, labelled with its revision. If revision 2 is unreadable, disclose that and offer the readable revision 1 explicitly. If a revision has unresolved competing versions, use the existing conflict choice before copying a specific version. Bind Continue to the source version shown. If that source changes while the choice is open, refresh the choice before copying.
- WHEN the earlier material can no longer be loaded but its saved program is safely readable
- THEN label the old material unavailable and offer the same choices. Continuing requires no reconstruction of the old task or automatic translation of instructions. If the draft cannot be safely read, preserve it, explain the recovery limit and offer a fresh start for the new revision.

##### Scenario: A draft or its owner changes during the choice

- WHEN a revision-2 draft already exists, or another tab creates one while the choice is open
- THEN restore the existing revision-2 draft. Both creation paths require an authorized create-if-absent for that activity and revision. If two offline devices create competing drafts, preserve both through #35 conflict resolution on sync. A delayed or retried write cannot overwrite either silently.
- WHEN the account or active profile changes before listing, copying or committing a draft
- THEN detach the previous context, ignore late replies and offer only drafts belonging to the newly authorized workspace. For a signed-in learner, guest work and sibling history are ineligible sources. A returning guest can continue only from the same guest workspace.

The Lab owns the choice and editable payload. #28/#33 own scoped lookup and safe writes, #35 owns sync conflicts, and the catalog owns availability of exact material revisions. The learner explicitly copies program data. This flow requires neither a program migration service nor a comparison of the semantics of task revisions.

#### ADDED Requirement: Edit a numbered program without losing jump intent

The editor SHALL support adding, replacing, editing in place, moving and deleting rows with equivalent pointer and keyboard outcomes.

##### Scenario: Build, move and repair a conditional

- WHEN the learner inserts a row, changes a number to a box operand, selects two targets, and moves the target from line 6 to line 4 by drag or adjacent arrow
- THEN the jump still reaches the same instruction, both destination labels reflect current numbering and focus follows the moved row. Replacing an opcode preserves row identity and compatible fields. Next follows the current row order and End remains End.
- WHEN × removes the target
- THEN incoming references to it become visibly missing, focus moves to an adjacent row or Add, and execution identifies the referring line and missing branch until repaired. Adding another row at the old number cannot repair the jump silently.

##### Scenario: Correct an invalid or unfinished instruction

- WHEN the learner enters an incomplete operand, selects an unavailable target, supplies invalid input or tries to execute an empty draft
- THEN preserve the editable value, identify the line and field or input location in the active locale, explain a specific correction and support keyboard return. For an empty draft offer Add. Starting execution after repair uses the corrected values.

#### ADDED Requirement: Bind execution and checking to an immutable program revision (edit-version ID)

The editor SHALL keep the edited program and input and invalidate execution and current check results on every real program change.

##### Scenario: Switch instruction language during a checked run

- GIVEN a checked program with an editable literal, a conditional jump to an existing line and a paused execution with a committed step
- WHEN the learner switches PL → EN → PL
- THEN the instruction names and parameter phrases follow the selected locale across Build, Execution and Results, including assistive labels and branch explanations. Preserve the exact draft, program edit-version ID, selected row, input source and value, committed step, next target, box values, exact output and current verdict. The locale switch makes no program edit and starts no execution or check. Changing the live region’s language must not announce a newly executed step.

##### Scenario: Change language while work is in flight

- GIVEN an active Play, Run or Check with a committed observation
- WHEN the learner changes language
- THEN the locale event neither advances nor resets the program, playback or grading. Existing worker activity may publish its next genuine step or case result in the new locale. Only newly committed work is announced as progress.

##### Scenario: Inspect instructions and recover in English

- GIVEN an English workspace with the nine operations above, a jump target and the Print text literal `Wczytaj do  A`
- WHEN the learner inspects the palette, drags an instruction, or opens the instruction, operand and target lists
- THEN each label, preview, announcement and accessible name uses the English vocabulary for that operation, line or field. The read-only sentence is `Print text "Wczytaj do  A"`. Switching locale preserves the Polish words and both spaces in the literal, actual output and expected result.
- WHEN the learner selects End, then deletes a referenced line in a separate jump
- THEN the first jump reads `Jump to the end`. The broken jump identifies its missing target in English and offers an existing line or the end. Its original stable reference survives until repaired.
- WHEN the learner enters `-` or `4x` as a numeric draft
- THEN the input retains the characters and the English diagnostic identifies the line and operand. Under the existing #45 validation contract, a malformed text literal likewise keeps its correctable draft and active-locale field diagnostic.
- WHEN a supported reference program with a symbolic next target is reordered in #45
- THEN its target reads “the next line” and follows the new row order. A stable-ID jump still resolves to its referenced row.
- WHEN an English learner opens a Polish-only task
- THEN the original body retains its Polish language marking and data, while workspace controls and diagnostics remain English.

##### Scenario: Edit the next instruction after stepping

- WHEN B is 10 and the learner replaces the upcoming addition with subtraction
- THEN stop outstanding work, discard the previous trace, reset to step zero without confirmation, mark earlier checks stale and autosave the edit independently. Announce “Program został zmieniony. Uruchomimy go od początku” or its English equivalent. The next Step, Play or Run begins at line 1 with the active input. Old replies cannot revive the previous trace or pass.
- WHEN the learner only opens a fragment, leaves its value unchanged, changes view or locale
- THEN the program revision, check currency and committed execution state survive. Editing manual input resets the manual run for the new data. An authored check using fixed case inputs remains bound to its unchanged program and case set.

##### Scenario: Reload, edit then revert, and edit on two devices

- WHEN a checked program and result are restored in their original workspace with the same edit-version, material and case-set binding
- THEN the local result remains current. Resetting the worker or changing the manual input leaves that authored result current.
- WHEN the learner edits a checked program and then edits it back to identical text
- THEN both changes receive new edit-version IDs. After saving and reloading, the earlier result remains stale until a new Check finishes against the restored version and current cases. A late reply for either prior version cannot mark the restored one checked.
- WHEN two devices edit the same saved base independently while offline
- THEN their versions have distinct IDs. A result for one cannot match the other, including after conflict resolution. A failed or partial save cannot pair an ID with the wrong rows.

### Capability: isolated-interactive-execution

#### ADDED Requirement: Execute documented instructions deterministically in the worker

The Lab SHALL expose one bounded execution semantics for manual, paced, batched and checked programs after loading, including offline.

##### Scenario: Verify native and worker results against independent evidence

- WHEN #45 exercises each supported opcode, operand form, comparison and destination against an owner-backed edition and independently derived fixtures
- THEN initial state, each expected transition, executed/next lines, A–D, cursor, branch, count, diagnostic and exact output agree for the applicable adapters and modes. A discrepancy blocks the affected behavior. Test both outcomes of each comparison, backward and self-jumps, signed boundaries, repeated reads and prints, zero, blank lines, completion and failures. Missing input and overflow require their documented disposition. Q02 blocks any disputed behavior or claim.
- WHEN the D07 branch fixture receives 1 versus 2
- THEN the former prints exactly `11` via line 4 and the latter exactly `2` via END. For program A with inputs 7 and 1000, cap 3 stops before print, while cap 4 finishes with exactly `1001`. Reproduce the silent-loop cap checks at 32, 256, 257 and 600. Preserve the original three reference traces and keep #6 closed.

##### Scenario: Run after disconnect and interrupt safely

- WHEN a guest first opens the shell under a subpath, waits for verified offline readiness, disconnects before ever opening Playground, then enters it, steps, runs a loop, presses Stop, resets and starts again
- THEN the editor remains responsive, Stop settles at a real boundary, no later update advances that run, reset clears machine state and the new run works offline. A watchdog or load failure reports the reason, retains edits and allows recovery. A stopped, timed-out, limited or failed case cannot pass.
- WHEN #24 forcibly terminates the worker during Run or Play after at least one observation was received, with no pending Stop or Pause and the network still unavailable
- THEN report interruption, show the last received observation as historical, indicate that later progress is unknown and offer no Resume for the lost run. Exercise the normal recovery action, create a new worker, run the same program with its active input from step zero and check the bundled cases against their expected outputs with network requests blocked. Verify that a missing required resource before readiness prevents the ready indication. Record production transfer, shell startup and memory costs separately from the unchanged D07 budget gates.

#### ADDED Requirement: Observe and control a real instruction transition

The debugger SHALL distinguish selection, latest execution and next action and permit paced forward observation independent of full-speed execution.

##### Scenario: Observe a branch and pause before a read

- WHEN Play takes a conditional, its next instruction reads input, and the learner changes speed and pauses
- THEN show the actual operands, comparison result, selected target and unchanged or changed boxes. Once Pause is acknowledged the cursor, output and count stay fixed. If the read is still next, one Step consumes exactly its next value. If it finished before Pause, show that read and resume at its successor. At every pace the sequence matches manual Step.
- WHEN the learner resumes Play repeatedly, reaches a cap, or changes speed before starting Run or Check
- THEN resume retains the cumulative count, the last permitted transition determines END or limit, and fast Run and Check use their own unrestricted-by-pace scheduling. Automated ticks never renew session idle time.

##### Scenario: Study in the Lab through a signed-in session

- WHEN a signed-in learner uses the keyboard or pointer on a visible learning surface to Step, start Play, Run or Check, edit a program or otherwise interact with the exercise
- THEN the Lab uses the shell’s existing activity contract. Local actions with no private request qualify for its throttled foreground signal. A qualifying private operation uses the shell’s original-request rules. The first live save of a real edit follows D09. No Lab heartbeat or replay of offline activity is needed.
- WHEN only Play ticks, worker replies, polling, retries or autosave catch-up occur
- THEN the idle deadline does not advance. Verify the manual and unattended journeys at the shell’s existing time boundaries. A guest performs the same learning actions with the account service unavailable. [Shell activity acceptance scenario](2026-12-07-accounts-profiles-application-shell.md#scenario-study-locally-for-longer-than-the-idle-window)

### Capability: assembly-solution-check

#### ADDED Requirement: Grade a revision against independently authored cases

The Lab SHALL run each case sequentially from fresh state, compare complete output exactly and report a local pass only after every required case succeeds.

##### Scenario: Check an original task and find a mismatch

- WHEN a learner opens a standalone programming exercise or its scenario entry, collapses its prompt, edits, reopens the examples and selects Check
- THEN retain the draft and selection. Check freezes that revision, preserves the debugger’s selected input source and last committed observation, and starts each case with zero boxes, unread case input, empty output, fresh PC and per-case count. Compare the exact UTF-8 output without trimming, newline insertion, Unicode normalization or translation. Accept an empty expected string for a program that prints nothing. Validate well-formed Unicode before UTF-8 conversion in drafts and cases, preserving invalid draft text for repair. Compare composed and decomposed strings literally. Locate a mismatch by one-based LF-delimited line and Unicode code-point column, including end of either string. A missing, extra or different character shows the first differing line/position, expected and actual output, input and case status. Make spaces, blank lines, final newline and end of output inspectable without altering the underlying strings.
- WHEN an earlier case has passed but a subsequent case is wrong, interrupted, exceeds a budget or fails to execute
- THEN distinguish mismatch, interruption, limit, execution failure and unrun cases. Preserve completed case evidence and report no overall pass. A fresh, complete successful check can pass locally. Saving or syncing this result never changes its validation provenance under R08.

##### Scenario: Check while Play has an instruction in flight

- WHEN the learner starts Check during Play
- THEN cancel future ticks, settle the in-flight Step once, and freeze the debugger at its acknowledged boundary with the current input source, cursor, boxes, output, next line and cumulative count. If the instruction reached END, a limit or an execution error first, retain that terminal status. If the worker is lost before it acknowledges Pause, report interruption, leave every case that has yet to start unrun and apply the historical-observation rule in the Stop row.
- WHEN Check finishes, is stopped cooperatively, or hits a case or whole-check limit while the paused debugger’s machine remains available
- THEN report the actual case outcomes independently. Keep the still-resumable debugger paused at the same boundary. Only an explicit Step or Play may advance it, with its original limits and remaining budget. A terminal debugger stays terminal. No result or queued tick resumes playback.
- WHEN the watchdog terminates the dedicated worker during Check, destroying its case machine and the paused debugger machine
- THEN report the interruption, retain completed case results, mark the active case interrupted and mark all unstarted cases unrun. Preserve the program, its edit-version ID, manual input and active input source in the learner’s workspace. Label the last acknowledged debugger observation as historical. The lost run offers no Resume action.
- WHEN the replacement worker is ready and the learner starts again
- THEN initialize at step zero with the same program and active input, four zero boxes, unread input, empty output and no executed line. With replay input 2 active and manual input 9 saved, the first Step reads 2 at line 1 of the tray fixture. Until recovery succeeds, keep edits available and offer retry.
- WHEN a real program edit or a profile switch supersedes the revision or context during pause or checking
- THEN cancel obsolete work and ignore late replies. An edit resets execution for the new version and marks old checks stale. A handoff conceals the old workspace. Neither restores the old paused state.

#### ADDED Requirement: Reproduce a failed case and recheck a repair

The Lab SHALL open a matching case and program revision in the debugger at step zero.

##### Scenario: Trace the tray example

The task asks for the number of counters on three trays, each holding the input number of counters. The independent answer key is three groups of one, two or four: exactly `3`, `6` and `12`, with no separator or trailing newline. All three inputs lie in D07’s default input domain. #45 must verify the instructions and box operands against the applicable documented semantics before production use.

| Line | Before repair | After repair |
| --- | --- | --- |
| 1 | Wczytaj do A | Wczytaj do A |
| 2 | Zwiększ B o A | Zwiększ B o A |
| 3 | Zwiększ B o A | Zwiększ B o A |
| 4 | Wypisz pudełko B | Zwiększ B o A |
| 5 | | Wypisz pudełko B |

From zero, adding A twice leaves B equal to two groups and the print produces `2`, `4`, `8`. The repaired program adds the third group before printing. These expected strings come from the task and hand calculation.

- WHEN manual input is 9 and Check reports expected `6` and actual `4` for input 2, select that failed case
- THEN start with case input 2 unread, no output, four zero boxes and the first instruction next. Opening replay executes nothing. Step reads 2 into A and finishing reproduces `4`.
- WHEN the learner returns to Build and inserts the missing addition
- THEN reset to step zero, mark the old verdict stale and disable replay from that obsolete result. Keep case 2’s input visibly selected and manual input 9 saved. Starting with Step, Play or Run now reads 2 at line 1 of the edited program. Finishing that run prints `6` and leaves the old check stale.
- WHEN the learner switches to their own input in one action
- THEN identify manual input 9 as active and prepare line 1 with 9 unread. The edited program is preserved.
- WHEN the learner selects Check with either input source active
- THEN check all required cases afresh with their own inputs 1, 2 and 4, obtain `3`, `6`, `12` and report the new local pass. Verify both starts independently: with case input 2 selected, Check leaves that source and its committed observation intact. With manual input 9 selected, Check likewise leaves that source and its observation intact. A task or case revision change prevents replaying the old mismatch against different evidence.

## Draft continuity at the shell boundary

These are integration acceptance checks for the Lab as a consumer of #28, #33 and #35. Their implementing stories own persistence, synchronization and their capability records.

The Lab must checkpoint changed drafts within a few seconds where permitted, and communicate the actual recovery boundary.

### Guest draft, storage failure and retry

- WHEN a guest edits a playground draft and a task draft, including a partially entered operand, and reopens either after a successful local write
- THEN restore its own exact rows, targets and configured input at step zero. Display local-save status only after commit. If storage is denied, full, corrupt or incompatible, keep the current activity usable, preserve any unreadable original, explain the recovery limit and offer retry for recoverable writes. Moving around the shell or switching languages preserves the draft. Account outages do not block this flow.

### Private work goes offline or its session expires

- WHEN a profile edits offline on an untrusted device
- THEN keep unacknowledged edits only in the current page's memory, expose possible loss on reload/close, and show neither a local save nor a server acknowledgement. Durable private checkpoints on trusted devices require the shell's Q06-approved protection and lifecycle. Trust alone is insufficient.
- WHEN the session expires, an account/profile switches or a late save acknowledgement arrives
- THEN conceal private material, quiesce the worker and stop private requests. Follow the shell's same-document reauthentication and logout contracts. Only the same authorized account and profile may recover its pending buffer against the original base revision. A mismatch discards that buffer before the new context renders. A late reply cannot mark a newer edit saved, reveal private output or populate a guest draft.
- WHEN #33/#35 deliver a matching acknowledgement or find concurrent edits from the same base
- THEN label only the acknowledged revision saved to the account, keep both conflicting versions for a choice, and surface retry, sign-in or conflict actions until resolved. Reuse the edit identity on retry. Background catch-up, automatic execution and unchanged drafts cannot extend idle time.

## Phasing and dependencies

| Delivery owner | Lab dependency and exit evidence |
| --- | --- |
| #5 runtime experiment | Measured go/no-go and independent parity precede production execution. Neither a positive result nor approval of experimental code is assumed. |
| #45 conformance / #24 Lab | #45 establishes production fixtures by behavior and reference. #24 delivers editor and execution on covered semantics. A partial slice identifies supported instructions and excludes exercises requiring unresolved behavior. |
| #26 solution checking | An independently releasable phase in this owner-requested joint spec. #26 has its own readiness and implementation review gate after #24, reviewed original material/case revisions and #45 for every used operation. The independent final validation service is #37. |
| #28 local return | Owns guest storage and recovery. Lab provides draft capture, change detection and restoration. Guest reload acceptance ships with #28. |
| #33 private records / #35 sync conflicts | Consume the shell's authorized profile and revision-aware saves when available. Gate their own private journeys and Q05/Q06 dependencies independently. Standalone guest execution and checking do not wait for them. |

## Implementation Plan

1. **#45, establish the reference.** After the #5 decision, select evidence per behavior with the owner. Derive and independently review literal traces for Wczytaj do, Ustaw, Zwiększ, Zmniejsz, Wypisz pudełko, Wypisz napis, Przejdź do nowej linii, Skocz do and Jeżeli, operands and six comparisons. Include negative evidence and exact diagnostics. Run native and real-worker tests against the same external expectations. A production mismatch blocks that capability.
2. **#24, put a small verified program through the worker.** Deliver static subpath loading, prepare, Step, full-speed Run, Stop and Reset with a bounded case and no account dependency. Test cancellation, stale replies, failure/retry, exact cap boundaries and offline restart. Extend only to fixture-covered operations. Keep unfinished capabilities out of published tasks.
3. **#24, edit and observe.** Connect the compact editor and accessible row actions to the prepared revision. Exercise move/delete/repair via both input methods. Add Build/Execution and paced Play using Step. Test in-flight Pause, speed change and edit during Run/Play against the independently derived trace. Verify the last-to-next transition on a short phone, keyboard path, active input and empty program. Exercise [locale switching after a checked step](#scenario-switch-instruction-language-during-a-checked-run) and [the English instruction and recovery cases](#scenario-inspect-instructions-and-recover-in-english).
4. **#26, grade and repair.** Extend the educational-core build validator for an explicit programming response. Reject empty, malformed or oversized case sets and inconsistent examples. Require independently reviewed expected strings and case inputs at the material revision. Test whitespace mismatches, interruption, stale results and failed-case replay through the production browser entry. Contrast Check on a live paused debugger (explicit resume at its acknowledged boundary) with forced worker loss after one completed case and during the next. Assert completed/interrupted/unrun case statuses, a historical-only observation, retained program and input, and an explicit fresh start at step zero without reconstructing the lost machine. Use original acceptance fixtures under the educational core's separate acceptance/release builds and distribution gates.
5. **#28, #33, #35, integrate continuity as each owner ships.** Test local resume with current and stale verdicts, a material revision change with an unavailable historical task, concurrent creation, unavailable storage and corrupt records first. Test private expiry in A followed by same-profile versus different-account/profile sign-in, offline logout/cancel, delayed acknowledgement and two-device conflicts against the existing shell contract. Keep callbacks, queued writes and debug observations isolated. Private gates need separate sign-off.
6. **Verify and archive the delivered Delta.** For every delivery use independent expected outcomes and the repository's per-file 100% statements, branches, functions and lines targets for new testable logic. Use the V8 gate for TypeScript and the Go baseline’s per-file statement profiles, per-function checks, missed-block control and explicit evidence for branches and other metrics the Go tooling cannot measure directly. Keep real worker/native conformance and browser integration separate from unit coverage. Run the normal app build/check, E2E and affected catalog gates. Test older routes and locale under a deployment subpath. Apply each delivered requirement to its capability file in the implementing PR and retain this dated specification as history.
