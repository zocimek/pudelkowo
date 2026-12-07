# Lesson 07 · preview and family observation

The React preview implements the [approved 15-screen journey](screen-map.md). Start as a guest at s06, open the tray scenario and move between reasoning, the lesson and the Assembly editor. The same session also supports practice, progress and the fictional family account. The [gray revision](../discovery/educational-core/revision-001/README.md) is the separate input for the planned synthetic panel.

## Start the preview

Use the repository's Node version and root npm installation. From the repository root, prepare the reviewer engine from your own Lesson 07 course directory and start Vite:

```sh
sh prototypes/educational-core/prepare-engine.sh ../ai-leaders/lekcja-07/silnik-przegladu
npm exec -- vite prototypes/educational-core --host 127.0.0.1 --port 4177 --strictPort
```

Open [the first visit](http://127.0.0.1:4177/). The course directory checked for this lesson contains no explicit redistribution grant. The preparation command copies the original engine and styles to an ignored directory and sets the ID in the local comments file. The semantic CSS bridge belongs to the prototype. Running the command again restores the initial course seed. Browser-local threads use the educational-core key.

## Planned family observation

Begin at **s06 First visit** in presentation mode with the review tools collapsed. Use only fictional records. The facilitator records the first independent action, exact point of hesitation, first parent cue and ensuing action. Keep prompts and observations anonymous. Use the review presets between tasks to restore their starting conditions.

1. Say “Masz chwilę, żeby spróbować czegoś nowego. Pokaż, od czego chcesz zacząć.” Wait without pointing or naming a destination. Record whether the child takes a step independently, notices A change from 2 to 3 and finds the workshop. On a separate return visit, ask them to find the named unfinished task.
2. On s02 start EX01 with the hint closed. Let the child see four trays of three counted both ways (3+3+3+3 and 4+4+4), then show A+A+A. Read “Co może tu oznaczać A? Pokaż na tackach”. Record the first words or gesture, including “nie wiem”. Then record any hint, who initiated it, and the child's explanation or gesture afterwards. If the child opens the hint before responding, record that order and mark the first response as after the hint. The child may go straight to s05 without speaking, entering an answer or opening the hint; record that choice.
3. In s03 ask the child to check an answer, correct a mistake, choose another activity and return. Open s07 directly with four trays and empty B. Watch the child take one piece per tray, predict the next total, make the second move and inspect B. Record whether they can explain the change from 4 to 8. Record whether the parent helps with the problem, the algorithm or the controls.
4. Run the same F1 repair in all three editor layouts using the [comparison protocol](screen-map.md#compare-three-layouts). The moderator alone changes layouts. Before each trial restore the starter, input 4, zero boxes, cursor on line 1 and empty output. Record layout/order, source A identified, destination B identified, correct edit, independent Step, number and wording of prompts, and first parent intervention. Rotate the assigned orders across sessions and flag prior exposure. Ask what changed in the boxes and why. After all three F1 trials, give a separate Blocks task: start with Set B to 10, Print B, Increase B by 7. Ask the child to keep three blocks and print the value after taking seven away. Record first discovery of opcode replacement and movement, the first cue and whether the child distinguishes selection from the next step. Mark an interaction without an opportunity as unobserved. Use F3/F4 afterwards to inspect each branch. The palette reflects owner feedback; family observation is pending.
   After the layout comparison, restore F1 for a separate debugging task. Ask “How can you find out what happened for two trays?” Record whether the child distinguishes the expected six from the actual four, finds the failed case, predicts a value before stepping, and relates the read to box A and the printed output. Observe the first cue needed to return, repair the draft and check all cases again. Record prior exposure to the repair.
5. Give the child the timed set, then ask them to find their unfinished work and say whether their guest score has been sent (it is still on this device). Later, with the authorized demo profile, explicitly submit a saved result and ask what the pending and confirmed labels mean. Record score comprehension separately from sending status.
6. Ask the parent to choose an authorized demo profile, move selected guest work, inspect a conflict and leave the device from the active child profile. Observe what the family expects to remain on the device. Actual reload starts a fresh learning session in the prototype. The return and deadline cards illustrate production #28/#39 continuity without physical storage or an actual second device.

To review a moment afterwards, expand **Prototype review**, choose **Comment**, click an element in the learner frame, clear the prefilled **Your name for review comments** field or enter a neutral alias, then enter an anonymous note and choose **Add comment**. Use **Threads** for replies or resolution. Choose **Export Markdown** to download `prototype-feedback.md`. A screenshot or exported comment should identify only the screen and interaction. Close the panel, choose **Clickable** and collapse the review tools to resume.

## Rehearse the full journey

Expand **Prototype review** to choose a language, theme, screen, simulation or editor layout. Presentation shows the current screen. Turn it off to inspect the frames and notes. **Show hotspots** marks interactive elements. **Reset simulation** clears the session and opens s06. Reload starts fresh at a public material URL. A private URL opens the demo access screen. Review threads stay in this browser.

The [fixture and preset tables](screen-map.md) give the expected visible outcomes. Use F1 for the repair task. Insert an addition after the read or either existing addition. Switch layouts while stepping to compare the same program and cursor. Click a line number for row actions. Click an instruction, box, amount or jump target to edit that fragment. Enter a signed integer or choose a box for the source. Drag a row, use the arrows, or focus its number and press Alt+Up/Down. If the destination disappears, replace the missing target. **Reset** rewinds the current draft. An empty draft resets to F1. F3–F6 demonstrate a conditional, an invalid target and bounded playback.

Open [the block workshop](http://127.0.0.1:4177/?material=exercise/demo-program&layout=blocks#s05) for this iteration. Click a palette instruction to add below the selected block. Without a selection it appends. On a narrow screen open **＋ Dodaj instrukcję** first. Drag from the palette to a gap for a precise insertion position, including the beginning or end. Select a block by clicking, tapping or pressing Enter on its number. The selected block shows a compact ↑/↓ pair beside the grip and × on its right; the number and sentence stay in place. An arrow moves the block one position and keeps focus on that arrow. × removes that block. To move a block, drag its grip, use the arrows or press Alt+Up/Down on its number. A short block such as Wypisz pudełko B fits on one row at 320 px, while a long Jeżeli wraps beside the actions. Click the marked opcode to replace it in place. The amount, box and jump destination survive when the new instruction uses them. Replacing an unexecuted block in an unfinished run keeps the current boxes and cursor, so the next Step demonstrates the replacement.

Open **Treść i przykłady** to keep the task examples beside your work. **Przebieg** opens the current execution. **Krok** advances one instruction. Check the starter in **Układaj**, then choose **Prześledź** beside input 2. The trace starts with empty output and zeroed boxes. Step to read 2 into A, then finish to see 4 in the console. Return to the draft, insert the third addition before Print and check again to see all three cases pass. The previous results stay marked as stale until that check.

The clock uses the moderator's **Advance 5 seconds** control or the expiry preset. Only the last submitted answer for each question counts. Login, transfer, sending and conflict choices play local sample records. Use the preset accounts and shape labels. A reload clears learning data. Numeric answers and exact lock codes use local fixture checks. The inverse question and its correction guidance have a Polish-only body, identified in the English interface.

## Repeat technical checks

With the preview running, use the existing root tooling:

```sh
npm exec -- tsc -p prototypes/educational-core
npm exec -- vitest run -c prototypes/educational-core/vitest.config.ts --coverage
node prototypes/educational-core/verify.mjs
node prototypes/educational-core/verify-journeys.mjs
node prototypes/educational-core/verify-owner.mjs
node prototypes/educational-core/verify-blocks.mjs
node prototypes/educational-core/verify-trace.mjs
```

The browser runners use an isolated Chromium context and synthetic comments. Their screenshots stay in the ignored .qa directory. The root check, E2E and Storybook commands cover the existing application. The preview has its own Vite entry and loads the course engine only here. The production build uses the root application entry.

## UX handoff

The current checkpoint is the owner’s review of the [Blocks workshop](http://127.0.0.1:4177/?material=exercise/demo-program&layout=blocks#s05) and its case-tracing journey before family or synthetic sessions. After that review, walk the nine mapped flows and use the same repair in each editor. The planned native panel uses the [gray artifact, panel and two-run protocol](screen-map.md#delivery-and-research-sequence-after-approval). Record comprehension and independence during subsequent observation with a family.

## Historical verification · 2026-12-07 · 75ad946

The browser runner exercised all eight fixture presets in both languages and both themes at 320 × 568, 768 × 900 and 1440 × 900. Keyboard entry from the library, context disclosure focus, incorrect submissions, a shared draft, exact formatting, history, reload, reset and the review thread lifecycle are covered by explicit assertions. Enlarged text was checked at 200% in Chromium. The feedback uses one status region on the visible question. Speech output with a screen reader and the child's ability to use the flow independently remain unverified.

An independent reviewer verified all three keys from the question text: four groups of three give twelve, exactly seven full trays hold twenty-one, and the lock requires two leading zeros followed by seven. The example gives six counters. The reviewer also checked the neutral artifact manifest, link targets, preview instructions and comment export. Its author-field finding is incorporated in the observation instructions.

The prototype checker and route lookup passed 32 unit cases with 100% statement, branch, function and line coverage in simulation.ts. The application check, production build, 12 shell E2E cases and 94 Storybook cases passed. A scan of dist found no demo tray ID, prototype name or comment storage marker.
