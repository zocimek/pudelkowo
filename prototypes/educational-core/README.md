# Observe a guest solving an exercise

This local prototype is for a child and an observing adult. It explores the [approved screen map](screen-map.md) using the existing Learning components. The [neutral revision](../discovery/educational-core/revision-001/README.md) records the first browser walk.

## Start the preview

Use the repository's Node version and root npm installation. From the repository root, prepare the reviewer engine from your own Lesson 07 course directory and start Vite:

```sh
sh prototypes/educational-core/prepare-engine.sh ../ai-leaders/lekcja-07/silnik-przegladu
npm exec -- vite prototypes/educational-core --host 127.0.0.1 --port 4177 --strictPort
```

Open [the exercise library](http://127.0.0.1:4177/). The course directory checked for this lesson contains no explicit redistribution grant. The preparation command copies the original engine and styles to an ignored directory and sets the ID in the local comments file. The semantic CSS bridge belongs to the prototype. Running the command again restores the initial course seed. Browser-local threads use the educational-core key.

## Run the observation

Start at the library in presentation mode with Prototype review collapsed. Invite the learner to choose a scenario and work independently. Give them time to decide what to click. Record each step as independent, prompted or skipped, and capture the words or action that led to a hesitation.

1. Find an exercise in the library.
2. Describe what the question asks in your own words.
3. Enter an answer and check it.
4. After an incorrect answer, try again. If the first answer succeeds, invite the child to explore what happens with another answer and record that prompt.
5. Choose another question from the same scenario.
6. Return to the first question and inspect the response.

To review a moment afterwards, expand **Prototype review**, choose **Comment**, click an element in the learner frame, clear the prefilled **Your name for review comments** field or enter a neutral alias, then enter an anonymous note and choose **Add comment**. Use **Threads** for replies or resolution. Choose **Export Markdown** to download `prototype-feedback.md`. A screenshot or exported comment should identify only the screen and interaction. Close the panel, choose **Clickable** and collapse the review tools to resume.

## Rehearse a specific situation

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

## Verification record · 2026-12-07

The browser runner exercised all eight fixture presets in both languages and both themes at 320 × 568, 768 × 900 and 1440 × 900. Keyboard entry from the library, context disclosure focus, incorrect submissions, a shared draft, exact formatting, history, reload, reset and the review thread lifecycle are covered by explicit assertions. Enlarged text was checked at 200% in Chromium. The feedback uses one status region on the visible question. Speech output with a screen reader and the child's ability to use the flow independently remain unverified.

An independent reviewer verified all three keys from the question text: four groups of three give twelve, exactly seven full trays hold twenty-one, and the lock requires two leading zeros followed by seven. The example gives six counters. The reviewer also checked the neutral artifact manifest, link targets, preview instructions and comment export. Its author-field finding is incorporated in the observation instructions.

The prototype checker and route lookup passed 32 unit cases with 100% statement, branch, function and line coverage in simulation.ts. The application check, production build, 12 shell E2E cases and 94 Storybook cases passed. A scan of dist found no demo tray ID, prototype name or comment storage marker.
