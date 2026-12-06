# Design system contributor guide

## Start here

Use the repository's Node version and run these commands from the root:

```sh
npm ci
npm run storybook
```

Open [Focus and motion](http://localhost:6006/?path=/docs/foundations-focus-and-motion--docs). Change the input label or disabled state in Controls, then reset it. Open the Playground, select a language and theme, and clear the input to see the correction. Enter a whole number to recover. The [design index](../.ai/design/README.md) links the approved roles and interaction rules.

## Components

- [Button](http://localhost:6006/?path=/docs/base-button--docs)
- [TextField](http://localhost:6006/?path=/docs/base-textfield--docs)
- [Select](http://localhost:6006/?path=/docs/base-select--docs)
- [Disclosure](http://localhost:6006/?path=/docs/base-disclosure--docs)
- [Header](http://localhost:6006/?path=/docs/product-header--docs)

- [MemoryBox](http://localhost:6006/?path=/docs/product-memorybox--docs)
- [InstructionRow](http://localhost:6006/?path=/docs/product-instructionrow--docs)
- [StepSummary](http://localhost:6006/?path=/docs/product-stepsummary--docs)
- [ProgramOutput](http://localhost:6006/?path=/docs/product-programoutput--docs)

- [Feedback](http://localhost:6006/?path=/docs/product-feedback--docs)
- [Learning](http://localhost:6006/?path=/docs/patterns-learning--docs)
- [Lab](http://localhost:6006/?path=/docs/patterns-lab--docs)

## Usage and accessibility

Run `npm run build-storybook` to create the static catalog in `storybook-static/`. To verify both themes and the app and catalog under nested deployment paths, install the three browser engines once and run the complete browser gate:

```sh
npx playwright install chromium firefox webkit
npm run test:storybook
```

The terminal lists each story's declared checkpoints, including the focus specimen's invalid and recovered states. A missing scan, axe violation or incomplete finding fails the gate. The nested deployment check exercises attached MDX, Controls, reset and the ArgTypes table. The [implementation plan](../.ai/runs/2026-12-05-storybook-tooling.md) records dependency selection and negative probes.

The production shell uses the light scheme until its components are migrated. The deployment check scans its text contrast in Chromium, Firefox and WebKit under light and dark system preferences. Both Storybook theme passes verify the rendered canvas at every checkpoint with the opposite system preference.

## Inspect foundations

Open [Surfaces and roles](http://localhost:6006/?path=/story/foundations-surfaces-and-roles--specimen) for approved foreground/background pairs. Compare signed values, Polish letters, mathematical fallback and whitespace in [Typography](http://localhost:6006/?path=/story/foundations-typography--specimen). Use [Layout](http://localhost:6006/?path=/story/foundations-layout--specimen) to compare the Learning activity gap with Lab group, subgroup, section and region gaps.

Foundation panels use 16 px internal padding, the native field uses 8 px, and the marker samples use 8 px between their rule and label. The monospace grid reserves eight characters for a signed seven-character value. The named Step icon illustrates the label and glyph together. Its 20 px SVG uses a non-scaling stroke on each drawn path to retain a 2 CSS px line.

## Check an authored style

Use a semantic CSS role or its Tailwind alias from the [shared stylesheet](../src/design-system/styles/tokens.css). Run `npm run check:tokens` for focused feedback or `npm run check` for the application gate. Use complete static class strings for each state. Use background utilities for surfaces, memory fills and actions, text utilities for text, feedback and execution roles, border utilities for control boundaries, and outline utilities for focus rings. Style SVGs and Lucide icons through CSS roles. The guard checks authored presentation attributes and common direct style or class writes. Namespaced attribute setters, Typed OM, CSSOM, direct JSX runtime calls and markup embedded in HTML strings require review. Its conservative attribute checks also flag native image dimensions and select size. Changes to the token inventory require an approved contract revision and a matching guard fixture. When migrating a legacy declaration, remove its path/value occurrence from the [baseline](../tools/token-guard/baseline.json). Structural syntax and exceptions with their owner and purpose live in the [guard policy](../tools/token-guard/policy.mjs).

Locally the check compares with the merge base of HEAD and the fetched `origin/main`. Fetch main before validating a branch. Pull requests compare with the event's base SHA. Each feature-branch push compares with the merge base with the default branch. A push to the default branch compares with its previous tip. The command prints the selected SHA and fails when the revision is unavailable. Before a comparison revision contains the first baseline, the ceiling comes from the merged Stage 1a source tree.

## What is missing

The owner’s question about perceiving repeated spaces, blank lines and a final newline remains open. Inspect the exact ProgramOutput specimen with VoiceOver/Safari and NVDA/Firefox before proposing a presentation aid. Record speech and visual observations separately.
