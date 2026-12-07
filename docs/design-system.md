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

## How to choose

| Learner task | Starting point |
| --- | --- |
| Answer one question, inspect evidence, then retry | [Learning](http://localhost:6006/?path=/docs/patterns-learning--docs) with a labeled field or select, Check and Feedback. Optional help follows the result. |
| Inspect a single step and its destination | [Lab](http://localhost:6006/?path=/docs/patterns-lab--docs) with StepSummary before the editor. |
| Choose among named options or enter a free answer | Select for a finite set and TextField for editable text. Keep the parent in control of the value. |
| Read exact output or compare memory | ProgramOutput for accumulated text, MemoryBox for a box letter and its full signed value. |

## Usage and accessibility

Run `npm run build-storybook` to create the static catalog in `storybook-static/`. To verify both themes and the app and catalog under nested deployment paths, install the three browser engines once and run the complete browser gate:

```sh
npx playwright install chromium firefox webkit
npm run test:storybook
```

The terminal lists each story's declared checkpoints, including the focus specimen's invalid and recovered states. A missing scan, axe violation or incomplete finding fails the gate. The nested deployment check exercises attached MDX, Controls, reset and the ArgTypes table. The [implementation plan](../.ai/runs/2026-12-05-storybook-tooling.md) records dependency selection and negative probes.

The production shell follows the system color scheme. The deployment check scans its text contrast in Chromium, Firefox and WebKit under light and dark system preferences. Both Storybook theme passes verify the rendered canvas at every checkpoint with the opposite system preference.

## Inspect foundations

Open [Surfaces and roles](http://localhost:6006/?path=/story/foundations-surfaces-and-roles--specimen) for approved foreground/background pairs. Compare signed values, Polish letters, mathematical fallback and whitespace in [Typography](http://localhost:6006/?path=/story/foundations-typography--specimen). Use [Layout](http://localhost:6006/?path=/story/foundations-layout--specimen) to compare the Learning activity gap with Lab group, subgroup, section and region gaps.

Foundation panels use 16 px internal padding, the native field uses 8 px, and the marker samples use 8 px between their rule and label. The monospace grid reserves eight characters for a signed seven-character value. The named Step icon illustrates the label and glyph together. Its 20 px SVG uses a non-scaling stroke on each drawn path to retain a 2 CSS px line.

The [Learning composition reference](http://localhost:6006/?path=/docs/patterns-learning--docs) covers evidence order, a new multiple-choice attempt and empty-check recovery. The [MemoryBox reference](http://localhost:6006/?path=/docs/product-memorybox--docs) explains how available container width affects wrapping.

## Content

Identify every synthetic specimen visibly in its current language. Use the existing synthetic label from the [design catalog](../src/locales/design.ts), as the shipped examples do.

Write learner-facing PL and EN strings in the [typed catalogs](../src/locales/). Both locales retain official Polish instruction names. Label input, program and output separately, explain what changed and give a specific retry action. Preserve output bytes, including spaces and final newlines. See [B02, B03, B06 and B07](../.ai/design/references.md#screen-decisions) and the [reference traces](../.ai/specs/research/2026-12-05-assembly-runtime-reference.md).

## What to avoid

An editor before Step repeats the prototype’s long keyboard path. Follow the [Lab sequence](http://localhost:6006/?path=/docs/patterns-lab--docs). A color-only execution marker obscures which line comes next. Keep the legend and programmatic state from [InstructionRow](http://localhost:6006/?path=/docs/product-instructionrow--docs). Keep corrections visible beside the field and reserve Disclosure for optional detail.

## Contributing

Start with the task and [approved contracts](../.ai/design/README.md). Update the component, its typed PL/EN content, adjacent tests, attached MDX and CSF examples together. Add expected checkpoints to the [independent inventory](../.storybook/inventory.ts). Verify Controls, keyboard recovery, theme, reflow and a second perceptible state cue through the built catalog. Run `npm run check`, `npm run test:e2e` and `npm run test:storybook`. Follow the [PR and QA workflow](../SDLC.md#pr-qa-and-merge) for review and exact-head evidence.

Use a semantic CSS role or its Tailwind alias from the [shared stylesheet](../src/design-system/styles/tokens.css). Run `npm run check:tokens` for focused feedback or `npm run check` for the application gate. Use complete static class strings for each state. Use background utilities for surfaces, memory fills and actions, text utilities for text, feedback and execution roles, border utilities for control boundaries, and outline utilities for focus rings. Style SVGs and Lucide icons through CSS roles. The guard checks authored presentation attributes and common direct style or class writes. Namespaced attribute setters, Typed OM, CSSOM, direct JSX runtime calls and markup embedded in HTML strings require review. Its conservative attribute checks also flag native image dimensions and select size. Changes to the token inventory require an approved contract revision and a matching guard fixture. When migrating a legacy declaration, remove its path/value occurrence from the [baseline](../tools/token-guard/baseline.json). Structural syntax and exceptions with their owner and purpose live in the [guard policy](../tools/token-guard/policy.mjs).

Locally the check compares with the merge base of HEAD and the fetched `origin/main`. Fetch main before validating a branch. Pull requests compare with the event's base SHA. Each feature-branch push compares with the merge base with the default branch. A push to the default branch compares with its previous tip. The command prints the selected SHA and fails when the revision is unavailable. Before a comparison revision contains the first baseline, the ceiling comes from the merged Stage 1a source tree.

## What is missing

The owner’s question about perceiving repeated spaces, blank lines and a final newline remains open. The manual VoiceOver/Safari and NVDA/Firefox sessions have not been performed. The owner accepted Stage 4 and deferred both observations for later completion. Follow the [manual test sequence](https://github.com/zocimek/pudelkowo/pull/16#issuecomment-7454345782) on the revision under test before proposing a presentation aid. Record speech and visual observations separately.

## Storybook docgen

The catalog uses builder docgen with `react-docgen` on Storybook 11.0.2. Removing the two docgen settings on TypeScript 7.0.2 builds successfully but warns and falls back to the same deprecated parser. The documented side-by-side setup generated server metadata and passed the Controls and ArgTypes tests with `tsc` 7.0.2, but the workspace’s `typescript` package then exposed 6.0.3 to consumers, including editors using the workspace version. Keep the explicit fallback so the CLI and editors using the workspace version both use TypeScript 7. [Storybook’s TypeScript integration](https://storybook.js.org/docs/configure/integration/typescript#typescript-7)

Recheck at the first stable TypeScript 7.1+ upgrade, or before upgrading to Storybook 12, which removes builder docgen. Remove the fallback settings and the direct parser dependency when a clean build generates server-side component metadata and both `npx tsc --version` and the installed package named `typescript` report version 7. Run `npm run typecheck` and `npm run test:storybook`. Verify that the attached MDX ArgTypes table includes inherited props and that editing and resetting Controls updates the rendered example. A fallback warning means the migration is incomplete.
