---
status: draft
created: 2026-12-04
authors: []
decision-makers: []
---

# Pudełkowo — an Assembly playground for children

## Summary

A child opens a three-line program, predicts what will happen, and steps through it one instruction at a time. The same editor supports independent experiments and guided exercises. [Open the interactive prototype](../prototypes/index.html).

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

The review workbook starts with tracing. The learner follows a short program, updates the boxes, and predicts the console output. A later worksheet asks whether a proposed program works and why. This suggests two distinct exercise types for the catalog: predict a result, then diagnose a mistake. The current prototype supports stepping and checking a submitted program. Its three exercises all ask the learner to build one. [Review workbook, worksheets 1K and 6AN, PDF pp. 5 and 25](https://instakod.pl/handlers/download.php?hash=fac00887c07729c628d0838c19614b86#page=5)

The textbook revisits the choice of box when reading and printing, illustrates how the order of reads matters, and later introduces two different actions for a condition. For the playground, try an original two-step activity: start with A holding 2, copy A into B, then increase A. Ask the child to point to the box that still holds 2. For a first branching activity, let the child change only the input and predict which line will run next. These are proposals for testing with ages 4–8. [Textbook, PDF pp. 37, 61, 73 and 97](https://instakod.pl/handlers/download.php?hash=1cc460de028ad1eacc4f18ba018c9174#page=37)

## Goals and Non-Goals

The proposed platform would be public, free, open source, ad-free, and usable without an account. Original exercises and an independent visual identity are requirements. Polish is the intended launch language. Translations of controls, instruction labels, and exercises should preserve program behavior. The technology stack, hosting, and detailed architecture are outside this concept.

## Proposed Design

The playground and each exercise keep separate drafts so that opening a challenge preserves an unfinished experiment.

### Navigation and user journeys

The main navigation links to **Playground**, **Exercises**, and **Progress**. Both the catalog and the progress list link to individual exercises. Hints and test results appear alongside the program. Menu navigation and browser Back preserve the draft.

1. **First experiment.** Open the playground with input 3. Select Step and watch A become 3. Step through the increase, predict the output, and execute the final instruction. Change the input to 8 and select Run. The console should show 9. Restart clears execution state and retains the program.
2. **Build a program.** Add or remove a row, choose an instruction and its operands, enter space-separated numbers, and run. If a number is missing, use the line number in the error message to identify the read, supply the missing input, and retry. Combine text, a line break, and a number to print a label.
3. **Solve and revise.** Choose an exercise by difficulty, read its example, assemble a program, and check it. For a failed case, compare expected and actual output, enter that case's input, and step through the program. Reveal a hint if needed. Edit and recheck until all cases pass, then return to the catalog.
4. **Resume learning.** Close the tab after editing. Reopen the prototype in the same browser, select Progress, and open the started exercise. The child and caregiver can step through the saved draft together.

The current design assumes an initial audience around ages 4–8. Sessions with younger children should include a caregiver and check whether children can connect a single step to a visible change in a box.

For Set, Increase, and Decrease, the editor offers an explicit Number or Box choice. Selecting Box reveals A–D. For assignment, a sentence identifies the source and destination so a child can predict the copy before stepping.

### MVP screens

| Screen and purpose | Controls and components | States, validation, and interactions |
|---|---|---|
| Playground — experiment | Numbered instruction selectors, operands, add/remove controls, input field, Step, Run, Restart, four boxes, console | Starter example, empty program, ready, next line, finished, and line-specific error. Prompt for an instruction when empty. Validate operands, available input, and jump targets. Editing resets execution. |
| Exercises — choose a challenge | Cards with title, difficulty, objective, and progress | New, started, and solved. Select the title to open an exercise. All levels are available immediately. An empty catalog should offer a route to the playground. |
| Exercise — solve and debug | Prompt, worked input/output example, editor, two progressive hints, check button, expected and actual output | Draft, execution error, output mismatch, and all tests passed. Each test starts with empty output and zeroed boxes. The MVP should highlight the first difference and offer one-click reuse of test input. Later experiments preserve the achievement. |
| Progress — resume work | Completion count, exercise statuses, links to drafts | Starts at zero. Opening an exercise creates a draft. Resuming restores instructions and input. If storage is unavailable, explain that work lasts only for the current tab. |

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

- **Prototype.** Nine instructions including conditional and unconditional jumps, three original exercises, exact output comparison, and local drafts. Arithmetic uses JavaScript's safe integer range. Full runs pause after 1,000 steps. The prototype opens in Polish and offers an English switch.
- **MVP.** Cover all nine instructions and validate them against the reference. Include row reordering, bounded loop execution, local drafts, exercises progressing from a single read to a loop, hints, and test diagnostics. Select licenses for both code and original content before publication. Local execution and storage suffice for these journeys.
- **Later.** Test demand for importing and exporting drafts between devices, additional interface languages, and teacher-curated exercise sets.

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
