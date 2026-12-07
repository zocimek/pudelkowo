# Lesson 07 · preview and family observation

**Available today:** the local React preview implements the earlier s01–s04 guest reasoning flow. Its [historical QA evidence](https://github.com/zocimek/pudelkowo/pull/52#issuecomment-7473631019) belongs to commit `75ad946`. The [gray revision](../discovery/educational-core/revision-001/README.md) records its own offline browser walk.

**Approved scope:** the [complete map](screen-map.md) retains these IDs and adds s05–s15. The revised s01–s04 behavior and all eleven additional screens await implementation. Use the script below after technical verification of the full journey.

## Start the preview

Use the repository's Node version and root npm installation. From the repository root, prepare the reviewer engine from your own Lesson 07 course directory and start Vite:

```sh
sh prototypes/educational-core/prepare-engine.sh ../ai-leaders/lekcja-07/silnik-przegladu
npm exec -- vite prototypes/educational-core --host 127.0.0.1 --port 4177 --strictPort
```

Open [the exercise library](http://127.0.0.1:4177/). The course directory checked for this lesson contains no explicit redistribution grant. The preparation command copies the original engine and styles to an ignored directory and sets the ID in the local comments file. The semantic CSS bridge belongs to the prototype. Running the command again restores the initial course seed. Browser-local threads use the educational-core key.

## Planned family observation

Begin at **s06 First visit** in presentation mode with the review tools collapsed. Use only fictional records. The facilitator records the first independent action, exact point of hesitation, first parent cue and ensuing action. Keep prompts and observations anonymous. The following tasks describe the planned build.

1. Say “Masz chwilę, żeby spróbować czegoś nowego. Pokaż, od czego chcesz zacząć.” Wait without pointing or naming a destination. Record whether the child begins without signing in.
2. On s02 start EX01 with the hint closed. Let the child see four trays of three counted both ways (3+3+3+3 and 4+4+4), then show A+A+A. Read “Co może tu oznaczać A? Pokaż na tackach”. Record the first words or gesture, including “nie wiem”. Then record any hint, who initiated it, and the child's explanation or gesture afterwards. If the child opens the hint before responding, record that order and mark the first response as after the hint. The child may go straight to s05 without speaking, entering an answer or opening the hint; record that choice.
3. In s03 ask the child to check an answer, correct a mistake, choose another activity and return. In s07 let the child predict a value, reveal a clue if needed and complete the missing instruction. Record whether the parent helps with the problem, the algorithm or the controls.
4. Run the same F1 repair in all three editor layouts using the [comparison protocol](screen-map.md#compare-three-layouts). The moderator alone changes layouts. Before each trial restore the starter, input 4, zero boxes, cursor on line 1 and empty output. Record layout/order, source A identified, destination B identified, correct edit, independent Step, number and wording of prompts, and first parent intervention. Rotate the assigned orders across sessions and flag prior exposure. Ask what changed in the boxes and why. Use F3/F4 afterwards to inspect each branch.
5. Give the child the timed set, then ask them to find their unfinished work and say whether their guest score has been sent (it is still on this device). Later, with the authorized demo profile, explicitly submit a saved result and ask what the pending and confirmed labels mean. Record score comprehension separately from sending status.
6. Ask the parent to choose an authorized demo profile, move selected guest work, inspect a conflict and leave the device from the active child profile. Observe what the family expects to remain on the device. Actual reload starts a fresh learning session in the prototype. The return and deadline cards illustrate production #28/#39 continuity without physical storage or an actual second device.

To review a moment afterwards, expand **Prototype review**, choose **Comment**, click an element in the learner frame, clear the prefilled **Your name for review comments** field or enter a neutral alias, then enter an anonymous note and choose **Add comment**. Use **Threads** for replies or resolution. Choose **Export Markdown** to download `prototype-feedback.md`. A screenshot or exported comment should identify only the screen and interaction. Close the panel, choose **Clickable** and collapse the review tools to resume.

## Rehearse the built four-screen version

The toolbar contains locale, theme, screen map and simulation choices. Use **Simulation** for the empty library, a scenario without optional material, a direct question or an unavailable link. Turn **Presentation** off to inspect all four frames and their notes. **Show hotspots** marks actions. **Reset simulation** restores the populated library and clears attempts. Reload starts a fresh attempt at the current material URL. Thread data stays in this browser.

The two numeric fixtures accept signed and padded integer answers. The lock requires the three-character code. The fixture checks are local, single-line demonstrations. The release validator, full authoring contract, publishing pipeline and production application remain separate. The adult can switch PL/EN and theme during a question. The inverse question and its correction guidance have a Polish-only body. The library and question views label this in English.

## Repeat technical checks

With the preview running, use the existing root tooling:

```sh
npm exec -- tsc -p prototypes/educational-core
npm exec -- vitest run -c prototypes/educational-core/vitest.config.ts --coverage
node prototypes/educational-core/verify.mjs
```

The browser runner uses an isolated Chromium context and synthetic comments. Its screenshots stay in the ignored .qa directory. The root check, E2E and Storybook commands cover the existing application. The preview has its own Vite entry and loads the course engine only here. The production build uses the root application entry.

## Historical verification · 2026-12-07 · 75ad946

The browser runner exercised all eight fixture presets in both languages and both themes at 320 × 568, 768 × 900 and 1440 × 900. Keyboard entry from the library, context disclosure focus, incorrect submissions, a shared draft, exact formatting, history, reload, reset and the review thread lifecycle are covered by explicit assertions. Enlarged text was checked at 200% in Chromium. The feedback uses one status region on the visible question. Speech output with a screen reader and the child's ability to use the flow independently remain unverified.

An independent reviewer verified all three keys from the question text: four groups of three give twelve, exactly seven full trays hold twenty-one, and the lock requires two leading zeros followed by seven. The example gives six counters. The reviewer also checked the neutral artifact manifest, link targets, preview instructions and comment export. Its author-field finding is incorporated in the observation instructions.

The prototype checker and route lookup passed 32 unit cases with 100% statement, branch, function and line coverage in simulation.ts. The application check, production build, 12 shell E2E cases and 94 Storybook cases passed. A scan of dist found no demo tray ID, prototype name or comment storage marker.
