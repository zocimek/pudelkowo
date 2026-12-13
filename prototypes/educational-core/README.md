# Lesson 07 · preview and family observation

The React preview implements the [Orbita route map](screen-map.md). Start as a guest at s06, open the tray scenario and move between reasoning, the lesson and the Assembly editor. The same session also supports practice, progress and the fictional family account. The [gray revision](../discovery/educational-core/revision-001/README.md) was the input for the [two synthetic panels](../../.ai/specs/research/walkthroughs/2026-12-08-explore-a-scenario-session-001/report.md). The Orbita audit lists the [93 click paths and simulation captions](screen-map.md#state-coverage) and the [criteria for all 20 views](screen-map.md#screen-acceptance-criteria).

## Start the preview

Use the repository's Node version and install the locked dependencies with `npm ci`. From the repository root, prepare the reviewer engine from your own Lesson 07 course directory and start Vite:

```sh
sh prototypes/educational-core/prepare-engine.sh ../ai-leaders/lekcja-07/silnik-przegladu
npm exec -- vite prototypes/educational-core --host 127.0.0.1 --port 4177 --strictPort
```

Open [guest home](http://127.0.0.1:4177/?material=home#s06), [the assigned tray task](http://127.0.0.1:4177/?material=exercise/demo-program#s05) or [the standalone Lab](http://127.0.0.1:4177/?material=playground#s19). The course directory checked for this lesson contains no explicit redistribution grant. The preparation command copies the original engine and styles to an ignored directory and sets the ID in the local comments file. The semantic CSS bridge belongs to the prototype. Running the command again restores the initial course seed. Browser-local threads use the educational-core key.

## Planned family observation

Begin at **s06 First visit** in presentation mode with the review tools collapsed. Use only fictional records. The facilitator records the first independent action, exact point of hesitation, first parent cue and ensuing action. Keep prompts and observations anonymous. Use the review presets between tasks to restore their starting conditions.

1. Say “Masz chwilę, żeby spróbować czegoś nowego. Pokaż, od czego chcesz zacząć.” Wait without pointing or naming a destination. Record whether the child takes a step independently, notices A change from 2 to 3 and finds the workshop. On a separate return visit, ask them to find the named unfinished task.
2. On s02 start EX01 with the hint closed. Let the child see three trays of four counters and the sums “Policz żetony taca po tacy: 4 + 4 + 4 = 12” and “A + A + A = 12”. Read “Jaka liczba kryje się pod A?” and let the child type an answer. Record the first words or gesture, including “nie wiem”, and the feedback they needed. Then record any hint, who initiated it, and the child's explanation or gesture afterwards. If the child opens the hint before responding, record that order and mark the first response as after the hint. The child may go straight to s05 without speaking, entering an answer or opening the hint; record that choice.
3. In s03 ask the child to check an answer, correct a mistake, choose another activity and return. Open s07 directly with three trays of four counters and empty B. Watch the child empty the first tray, type the predicted total after the next tray and inspect B once the move is made. Record whether they can explain the change from 4 to 8. Record whether the parent helps with the problem, the algorithm or the controls.
4. Run the same F1 repair in all three editor layouts using the [comparison protocol](screen-map.md#compare-three-layouts). The moderator alone changes layouts. Before each trial restore the starter, input 4, zero boxes, cursor on line 1 and empty output. Record layout/order, source A identified, destination B identified, correct edit, independent Step, number and wording of prompts, and first parent intervention. Rotate the assigned orders across sessions and flag prior exposure. Ask what changed in the boxes and why. After all three F1 trials, give a separate Blocks task: start with Set B to 10, Print B, Increase B by 7. Ask the child to keep three blocks and print the value after taking seven away. Record first discovery of opcode replacement and movement, the first cue and whether the child distinguishes selection from the next step. Mark an interaction without an opportunity as unobserved. Use F3/F4 afterwards to inspect each branch. The palette reflects owner feedback; family observation is pending.
   After the layout comparison, restore F1 for a separate debugging task. Ask “How can you find out what happened for the input 2?” Record whether the child distinguishes the expected six from the actual four, finds the failed case, predicts a value before stepping, and relates the read to box A and the printed output. Observe the first cue needed to return, repair the draft and check all cases again. Record prior exposure to the repair.
5. Give the child the timed set, then ask them to find their unfinished work and say whether their guest score has been sent (it is still on this device). Later, with the authorized demo profile, explicitly submit a saved result and ask what the pending and confirmed labels mean. Record score comprehension separately from sending status.
6. Ask the parent to choose an authorized demo profile, move selected guest work, inspect a conflict and leave the device from the active child profile. Observe what the family expects to remain on the device. Actual reload starts a fresh learning session in the prototype. The return and deadline cards illustrate production #28/#39 continuity without physical storage or an actual second device.

To review a moment afterwards, expand **Prototype review**, choose **Comment**, click an element in the learner frame, clear the prefilled **Your name for review comments** field or enter a neutral alias, then enter an anonymous note and choose **Add comment**. Use **Threads** for replies or resolution. Choose **Export Markdown** to download `prototype-feedback.md`. A screenshot or exported comment should identify only the screen and interaction. Close the panel, choose **Clickable** and collapse the review tools to resume.

The [family feedback export](prototype-feedback.md) records the parent’s observations from one session on Orbita revision `b124bc2`, in screen order s06 → s02 → s03. The Polish notes preserve the child’s words. The timestamps show when the notes were transcribed into the review tool.

## Rehearse the full journey

Expand **Prototype review** to choose a language, theme, screen, simulation or editor layout. Presentation shows the current screen. Turn it off to inspect the frames and notes. **Show hotspots** marks interactive elements. **Reset simulation** clears the session and opens s06. Reload starts fresh at a public material URL. A private URL opens the demo access screen. Review threads stay in this browser.

The [inventory and acceptance walks](screen-map.md#acceptance-walks) distinguish guest, individual, family learner and family manager entry. Public Academy opens its path, then the tray lesson. Use **Prototype review → Simulation** to load F1–F6, an empty library, conflicting devices, a pending offline exit or a trusted learner return. **Editor layout** switches the assigned task between Orbita and the three moderator studies. Use F1 again between comparison trials.

In the assigned Lab, close or reopen the task above Build, Execution or Results. Click a palette entry to append it, or drag to the marked gap. The line arrows move the instruction while incoming jumps keep their destination. Change a field in place. The number option in the operand picker accepts a typed integer. Switching PL/EN preserves the draft.

For the repair walk, check F1, replay the failed second case and Step until the program prints 4 for input 2. Return to editing, append an increase and move it above Print. The previous verdict is stale until the next check. The repaired program prints 0, 6 and 12 on fresh runs. The standalone Lab has its own draft and manual input.

The clock uses the moderator's **Advance 5 seconds** control or the expiry preset. Only the last submitted answer for each question counts. Login, transfer, sending and conflict choices play local sample records. On the sign-in form, expand **Try sample details** to fill the individual or parent credentials, then submit. To rehearse first-time registration, type a new address ending in `@example.test`, open the simulated activation link, choose a learning intent and sign in. The family path opens the first-profile form. A reload clears learning data. Numeric answers and exact lock codes use local fixture checks. The inverse question and its correction guidance have a Polish-only body, identified in the English interface.

## Repeat technical checks

With the preview running, use the existing root tooling:

```sh
npm exec -- tsc -p prototypes/educational-core
npm exec -- vitest run -c prototypes/educational-core/vitest.config.ts --coverage
node prototypes/educational-core/verify-orbita.mjs
node prototypes/educational-core/verify-routes.mjs
node prototypes/educational-core/verify-workspace.mjs
node prototypes/educational-core/verify-trace.mjs
node prototypes/educational-core/verify-blocks.mjs
```

To run the workspace check against a second preview, pass its port, for example `PROTOTYPE_PORT=4297 node prototypes/educational-core/verify-workspace.mjs`. The browser runners use an isolated Chromium context and synthetic comments. Their screenshots stay in the ignored .qa directory. The root check, E2E and Storybook commands cover the existing application. The preview has its own Vite entry and loads the course engine only here. The production build uses the root application entry.

## UX handoff

The owner reviews the running Orbita prototype and the [mapped acceptance walks](screen-map.md#acceptance-walks) before research. The verified #55 catalog provides the visual reference. Serve its extracted static artifact at port 4318 and run `node prototypes/educational-core/compare-orbita.mjs` to capture matching PL/light home, collapsed editing and failed-case frames at desktop and phone sizes in `.qa/`. Set `ORBITA_CATALOG_URL` to use another catalog root, including its trailing slash. The reviewed prototype uses its own task wording, original F1 cases and the live demonstration's session data.

The two synthetic panels followed the [gray artifact protocol](screen-map.md#delivery-and-research-sequence-after-approval). The [family observation](#planned-family-observation) records comprehension and independence after owner review.

## 2026-12-09 audit corrections

Following the [UX audit](../../.ai/design/2026-12-09-ux-audit.md) (findings 1, 4, 5, 6 and 17), the Product Owner approved these changes:

- **Canonical fixture (#17, #6).** The prototype uses Storybook's "Trzy tace / żetony" set: three trays, the input is the number of counters on one tray, the output is the total. The example is 4 → 12, the default Lab input is 4 and the illustration shows 3 trays of 4 counters. The checked cases stay 0/2/4 → 0/6/12. The "W pudełku B" caption appears only in the Lab and Academy.
- **Academy s07 (#1).** The learner empties one tray at a time into box B and types the predicted total. A blank or non-integer answer shows a validation message. A wrong integer leaves the state and illustration unchanged, keeps the typed value and gives the hint "Na razie zebrano 4 żetony. Dolicz jeszcze jedną tacę." Only the correct answer makes the move. Home (s06) offers "Zacznij pierwszą lekcję" after the first step (#4).
- **Scenario s02 (#5).** The open question about A is a typed question, "Jaka liczba kryje się pod A?", with answer 4 and feedback for a wrong and a correct answer.

The earlier [family session](prototype-feedback.md) used revision `b124bc2` with the old "Tacki z pionkami" fixture. Its notes refer to four trays of three pieces and the old prompts.

## Historical verification · 2026-12-07 · 75ad946

The browser runner exercised all eight fixture presets in both languages and both themes at 320 × 568, 768 × 900 and 1440 × 900. Keyboard entry from the library, context disclosure focus, incorrect submissions, a shared draft, exact formatting, history, reload, reset and the review thread lifecycle are covered by explicit assertions. Enlarged text was checked at 200% in Chromium. The feedback uses one status region on the visible question. Speech output with a screen reader and the child's ability to use the flow independently remain unverified.

An independent reviewer verified all three keys from the question text: four groups of three give twelve, exactly seven full trays hold twenty-one, and the lock requires two leading zeros followed by seven. The example gives six counters. The reviewer also checked the neutral artifact manifest, link targets, preview instructions and comment export. Its author-field finding is incorporated in the observation instructions.

The prototype checker and route lookup passed 32 unit cases with 100% statement, branch, function and line coverage in simulation.ts. The application check, production build, 12 shell E2E cases and 94 Storybook cases passed. A scan of dist found no demo tray ID, prototype name or comment storage marker.
