---
status: draft
created: 2026-12-04
authors: []
decision-makers: []
---

# Pudełkowo — an academy for algorithmic thinking

## Summary

Children learn to reason about algorithms through short lessons, experiments, puzzles, and independent practice. Assembly provides a common language for tracing, building, and improving solutions. Adults can prepare and share original learning materials. [Open the interactive prototype](../prototypes/index.html).

## Problem

The project owner described two needs from family experience. They want to learn alongside their children and give them room to experiment independently. The following needs are hypotheses for research with users.

| User group | Anticipated need | Behavior to observe |
|---|---|---|
| First-time programmer | Connect an instruction to a visible change | Predicts the value of box A after one step |
| Child preparing for the competition | Find the input that exposes a mistake | Reproduces a failed test and revises the program |
| Parent or caregiver | Discuss the child's reasoning at a shared screen | Asks what the next instruction will do and checks the prediction together |
| Teacher running a short lesson | Take a class directly to an exercise | Opens the exercise link on a pupil's device without registration |

### Findings from public materials

- InstaLogik walkthroughs trace numbered instructions and explain the consequences of an incorrect jump. The proposed exercise view would let children replay a failed input and inspect the same sequence of steps. [Competition walkthrough](https://instalogik.pl/?content=zadania_7_edycja_kurs_przyszlego_laureata_omowienie_zadan_1&page=custom)
- InstaKod has separate entry points for parents, lessons, and learning materials. Its handbook introduces input, output, and arithmetic progressively. A shared public exercise catalog could offer that progression to children and caregivers. [InstaKod](https://instakod.pl/) · [Handbook, p. 48](https://instakod.pl/handlers/download.php?hash=f37698070c704db55ed994bad48b3666#page=48)
- The public Assembly editor provides draggable instructions, four boxes, a console, single-step execution, and a full run. The prototype uses an Add instruction button that also works with a keyboard. These observations describe the published interface. Usability with children still needs testing. [Assembly editor](https://assembly-lang.org/app/)

### What to teach before asking a child to write a program

The review workbook starts with tracing. The learner follows a short program, updates the boxes, and predicts the console output. A later worksheet asks whether a proposed program works and why. This suggests two distinct exercise types for the catalog: predict a result, then diagnose a mistake. The original prototype focused on three program-building tasks. The expanded design starts with prediction as well. [Review workbook, worksheets 1K and 6AN, PDF pp. 5 and 25](https://instakod.pl/handlers/download.php?hash=fac00887c07729c628d0838c19614b86#page=5)

The textbook revisits the choice of box when reading and printing, illustrates how the order of reads matters, and later introduces two different actions for a condition. For the playground, try an original two-step activity: start with A holding 2, copy A into B, then increase A. Ask the child to point to the box that still holds 2. For a first branching activity, let the child change only the input and predict which line will run next. These are proposals for testing with ages 4–8. [Textbook, PDF pp. 37, 61, 73 and 97](https://instakod.pl/handlers/download.php?hash=1cc460de028ad1eacc4f18ba018c9174#page=37)

## Goals and Non-Goals

The platform would remain free, open source, ad-free, private, and usable without registration. Ship Polish and English together. Public rankings, social features, multiplayer, AI tutoring, school administration, payments, official competitions, server sync, and additional programming languages remain outside the MVP.

## Proposed Design

A beginner can start with one prediction and see a result before learning how to edit. The initial hypothesis is a core audience around ages 4–8, with adult help for early readers. Independent learners can skip directly to practice. Caregivers need a way to interpret progress without comparing siblings. Teachers and advanced learners need to author, preview, and distribute materials. These needs extend the hypotheses above and still require observation.

### Screen map and end-to-end journeys

| Entry and goal | Interaction and feedback | Completion or recovery |
|---|---|---|
| Academy → chapter → lesson | Read one idea, predict a result, step through a worked example, practice, then answer a fresh skill check. Reveal hints one at a time. | Record chapter evidence locally. Offer the next lesson or targeted practice after a mistake. Returning restores the last lesson. |
| Playground → program shelf → transfer | Compose nine instructions; choose number or box operands. Run, pause at a row breakpoint before executing it, step, stop or reset. Inspect bounded before/after history and exact multiline output. | Save a named program, reopen it, export or share a copy. Preview and validate an import before saving. Keep the current draft on cancellation or invalid data. |
| Library → filters → activity → explanation | Search title or topic and filter by skill, type, and level. Show goal, example, response controls, auxiliary test cases and graduated hints. | Compare expected and actual responses; make spaces and line endings visible on request. Retry the first failing case, then inspect an original reference solution and explanation. Empty searches offer clear filters. |
| Practice contests → setup → attempt → review | Choose a set and time allowance, move between questions, save answers locally, and revisit unanswered items. Show remaining time and confirm early submission. | At expiry finalize once. Show per-question points, mistakes and a link to retry in learning mode. Retry leaves the timed result intact. |
| Creator → activity → preview → collection → share | Choose type; write prompt, cases, hints, reference response and explanation. Preview as a learner and check the reference against all cases. Order activities into a set. | Export a versioned file. Recipient imports, reviews contents, and saves a local copy. Reject unsupported versions and offer a copy on ID conflict. |
| Progress → skill → attempt → recommended activity | Browse completed lessons, task attempts, saved programs, contest scores and skill coverage. Explain the next suggestion from a missing prerequisite or last error. | A milestone badge represents demonstrated learning. Allow export, validated restore and confirmed local reset. Avoid streak penalties, leaderboards and time-on-site incentives. |
| Assembly guide → instruction → example → playground | For each opcode give a child-facing sentence, operands, a worked example, a likely mistake, an editable copy and links to a lesson and exercise. | Run or step the example without overwriting the learner's draft. Return to the guide with the selected entry retained. |

### Curriculum and original content budget

Each chapter ships with a short illustrated explanation, a runnable example, guided practice, and an independent check. The following allocation targets **120 distinct original library activities**. Lessons and contests reuse stable activity IDs. Reuse and translations do not count as additional activities.

| Chapter | Learner shows they can… | Activities |
|---|---|---:|
| First program | predict and then verify a printed result | 8 |
| Boxes and variables | distinguish copying from moving a value | 12 |
| Arithmetic | trace increases and decreases | 12 |
| Input and output | consume ordered input and preserve line breaks | 12 |
| Conditions | choose a branch, including equal boundary values | 14 |
| Jumps and loops | explain when a repetition ends | 16 |
| Text patterns | generate rows with exact spacing | 12 |
| Problem solving | break a multi-stage problem into steps | 14 |
| Optimization | retain correct output while reducing counted steps | 10 |
| Competition preparation | choose a strategy across mixed problems | 10 |

Use introductory, developing, and independent levels within skill tags. Every published activity needs an author-reviewed bilingual prompt, example, feedback and explanation. Executable cases include ordinary and boundary inputs; non-code items specify an answer predicate and rationale.

| Activity family | Learner response | Check and next action |
|---|---|---|
| Write, debug, complete missing instructions | Program from empty, faulty, or partial starter | Execute fresh cases, reveal first differing character or faulty row, replay input. |
| Predict output or box values | Literal text including whitespace, or box/value pairs at a named step | Compare to frozen trace and reveal the step that explains the difference. |
| Reorder instructions or select a correct program | Ordered row IDs or candidate ID | Check behavior on cases, accepting equivalent valid orders; explain the first broken dependency or counterexample. |
| Optimize or generate patterns | Revised program or pattern generator | Check correctness first; then compare executed steps on fixed inputs or display a whitespace-aware grid. |
| Logic and algorithm puzzles | Choice, sequence or numeric answer | Evaluate a declarative predicate and reveal the reasoning. The shared feedback panel also works without a worker. |

### Practice set proposals

Six original blueprints reuse reviewed library material. Suggested minutes are adjustable, including an untimed option. Each correct item earns its stated points once; unanswered items earn zero. Hints and explanations become available in learning-mode review.

| Set | Level and topic | Items / minutes |
|---|---|---|
| Lantern signals | introductory, output and sequence | 5 / 10 |
| Seed trays | introductory, box copies and arithmetic | 6 / 15 |
| Parcel routes | developing, branches and input order | 7 / 20 |
| Loom patterns | developing, loops and whitespace | 7 / 25 |
| Clockwork garden | independent, debugging and termination | 8 / 30 |
| Shortest expedition | independent, mixed reasoning and optimization | 10 / 40 |

### Assembly compatibility

| Area | Behavior documented in the reference materials | Proposed acceptance check |
|---|---|---|
| State and input | Boxes A–D start at zero. Read (Wczytaj do) replaces the selected box's value. | Read 3 then 8 into B. Verify B is 8 and a restart returns all boxes to zero. |
| Assignment and arithmetic | Set, Increase, and Decrease (Ustaw, Zwiększ, Zmniejsz) operate on integers. The source can be a number or a box. | Set A to 4, copy A to B, and decrease B by A. Verify A is 4 and B is 0. |
| Output | Separate instructions print a box, print text, and start a new line (Wypisz pudełko, Wypisz napis, Przejdź do nowej linii). | Print text, a line break, and zero. Compare the output character by character with the reference run. |
| Control flow | Jump (Skocz do) changes the next instruction. If (Jeżeli) compares a box with a box or a number and selects one of two destinations. Published examples include a line number, the next line, and the end. | Exercise both branches, a backward jump, and termination. Compare the current line, box values, and output after every step. |

Sources include the [public editor](https://assembly-lang.org/app/), the [handbook, pp. 90 and 107](https://instakod.pl/handlers/download.php?hash=f37698070c704db55ed994bad48b3666#page=90), and the [competition notes on initialization and input](https://instalogik.pl/?content=zadania_7_edycja_kurs_przyszlego_finalisty_omowienie_zadan&page=custom).

Appendix C describes four 16-bit boxes, assignment from another box, and jumps to a line or the end. Its loop example combines a comparison, a counter, and a backward jump. The introduction counts ten instructions while the public editor lists nine. The curriculum addresses grades 4–6, so its progression needs testing with our younger audience. The prototype uses a wider numeric range pending verification of contest overflow behavior. [InstaKod curriculum, pp. 4 and 132–133](https://instakod.pl/handlers/download.php?hash=6f9cf73606c220f42e9fe0b9d8a108f7#page=132)

Before claiming compatibility, select a reference edition and run original short programs in both environments. Record each input and expected execution trace. Verify integer limits, overflow, allowed text, spacing between successive prints, and what happens when a jump target is deleted. Document exercise time or step limits as platform rules.

### Delivery scope

The expanded MVP includes all seven learning areas above, installation as a PWA, and offline use of previously prepared core materials. The first public slice can be smaller. The [scope-change specification and release backlog](../.ai/specs/2026-12-04-expanded-learning-platform.md) defines dependencies, release gates, and decisions awaiting approval. The production shell and the interactive mockup represent different levels of implementation.

## Alternatives

Families can use the existing editor immediately and choose exercises and track progress separately. Publishing original exercises with links to that editor would reduce development effort but require switching between the prompt and the program. An integrated playground would keep debugging and feedback together and require ongoing compatibility work.

## Risks

Siblings sharing a browser may share a progress history. Clearing browser data removes drafts. Research should establish whether families need separate local workspaces. Browser-visible test results support practice and feedback. Formal assessment would require separate design work.

## Open Questions

- Which competition edition should serve as the reference? How should discrepancies between archived materials and the editor be resolved?
- Do children understand that the highlight marks the next instruction? Can they identify an output-formatting error independently?
- Does local storage meet the needs of families sharing a device? Which licenses should cover code and exercises?

## Validation

Ask a first-time learner to predict a box value after one step, change the input, fix a label using the output comparison, and reopen their draft. Record where they hesitate and when an adult helps. Repeat the journeys with a keyboard and on a narrow screen. These sessions are planned research.


Release evidence should include ten complete bilingual chapters, 100–150 unique reviewed exercises covering all ten activity types, six playable sets, and a guide entry for every confirmed instruction. In moderated sessions, observe whether a beginner can complete one prediction and explain a change, and whether a teacher can transfer a set to a second browser without assistance. Record observed blockers before setting quantitative usability thresholds. On desktop, tablet and phone, verify touch, mouse and keyboard completion, equivalent non-drag actions, and a cold offline relaunch after preparation.
