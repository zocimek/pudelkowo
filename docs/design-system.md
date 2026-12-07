# Design system contributor guide

## Start here

Use the repository's Node version and run these commands from the root:

```sh
npm ci
npm run storybook
```

Open [Focus and motion](http://localhost:6006/?path=/docs/foundations-focus-and-motion--docs). Change the input label or disabled state in Controls, then reset it. Open the Playground, select a language and theme, and clear the input to see the correction. Enter a whole number to recover. The [design index](../.ai/design/README.md) links the approved roles and interaction rules.

## Screen map

Use the locale and theme toolbars alongside Controls. The Theme toolbar and the learner header edit one preview preference. System follows changes to the operating system while the story is open. Navigating to another full-screen example carries the preference in its URL. Each screen shares the product header and Orbita controls. Use the [component foundation decision](../.ai/design/references.md#component-foundation) when choosing between HTML and a Radix interaction. Story navigation stays within the catalog. Only the public shell and its available guest interactions ship in the app. A recorded trace, send-mail response, verdict, clock, account grant or sync acknowledgement is a presentation fixture.

| Screen | Story | Relevant states and learner actions | Existing requirement |
| --- | --- | --- | --- |
| Public home / unavailable | [Home](http://localhost:6006/?path=/story/screens-learning--home), [Returning](http://localhost:6006/?path=/story/screens-learning--returning), [Unavailable](http://localhost:6006/?path=/story/screens-learning--unavailable) | First prediction and step, resume an activity, language, appearance, guest navigation and recovery | #31, D08, B01/B05 |
| Academy | [Path](http://localhost:6006/?path=/story/screens-learning--academy), [Lesson](http://localhost:6006/?path=/story/screens-learning--lesson) | Representation, prediction, hints, retry, effect and continuation | [Educational Core](../.ai/specs/2026-12-07-educational-core-materials-and-library.md), P1/P2 |
| Library | [Catalog](http://localhost:6006/?path=/story/screens-learning--library), [Exercise](http://localhost:6006/?path=/story/screens-learning--exercise), [Scenario](http://localhost:6006/?path=/story/screens-learning--scenario), [Member](http://localhost:6006/?path=/story/screens-learning--scenario-member), [Revision](http://localhost:6006/?path=/story/screens-learning--revision) | Search, no matches, independent task, shared context, free order, unavailable content, revision choice | Educational Core, B01/B08 |
| Build | [Build](http://localhost:6006/?path=/story/screens-laboratory--build) | Shared task disclosure across Build, Execution and Results; rich or short material, inline operands, empty/invalid row, reorder or remove with focus recovery, scratch versus assigned task | [Assembly Laboratory](../.ai/specs/2026-12-07-assembly-laboratory.md), B02/B05 |
| Execution | [Execution](http://localhost:6006/?path=/story/screens-laboratory--execution) | Step, Play/Pause, speed, Run, Stop, Reset, return to edit, branch/limit/error, historical step, exact output and memory | #54, B02/B03, P2 |
| Check and save | [Check](http://localhost:6006/?path=/story/screens-laboratory--check), [Repair walkthrough](http://localhost:6006/?path=/story/screens-laboratory--repair-walkthrough), [Draft status](http://localhost:6006/?path=/story/screens-laboratory--draft-status) | Compare exact output, replay, repair, stale result, recheck, restore input. Select a D09 state to inspect the actual storage boundary | #54, D09, B07/B08 |
| Accounts and family | [Access](http://localhost:6006/?path=/story/screens-account--access), [Profiles](http://localhost:6006/?path=/story/screens-account--profiles), [Session](http://localhost:6006/?path=/story/screens-account--session) | Registration, explicit verification, recovery, sign-in, individual/family, profile selection/creation, password confirmation, trust, refusal/expiry, online and incomplete offline exit | [Accounts and profiles](../.ai/specs/2026-12-07-accounts-profiles-application-shell.md), Q05/Q06 |
| Work continuity | [Drafts](http://localhost:6006/?path=/story/screens-continuity--drafts), [Conflict](http://localhost:6006/?path=/story/screens-continuity--version-conflict) | Transfer selected guest work, inspect and choose revisions, restore work, sync acknowledgement, wrong-profile return | D04/D09, #53 |
| Timed practice / progress | [Set](http://localhost:6006/?path=/story/screens-practice--timed-set), [History](http://localhost:6006/?path=/story/screens-practice--history) | Rules, attempt, manual/expired finish, frozen local result, private history, pending or failed independent validation | E10-S01/S02, #39/#40 |

For a new screen, identify the learner's immediate action, the source of each status and the return destination. Start with LearnerShell and compose a single main landmark, visible heading, related controls and local feedback. The shell owns the main landmark. Catalog screens use the shared [StoryShell](../stories/learning/StoryShell.tsx) to connect those controls to preview preferences and destinations. The camera-ready activity diagram shows the same count in the drawing and its accessible description. A decorative picture does not need counting-tray tokens. [Orbita decision](../.ai/design/v2/README.md#approved-at-gate-a) · [Component roles and contrast](../.ai/design/tokens.md)

## Shared interaction foundation

| Learner intent | Shared presentation | Interaction contract |
| --- | --- | --- |
| Choose a box, instruction, appearance or account type | Select, using the shadcn/ui Select composition and Radix Select | The trigger opens a listbox. The check marks the chosen value. Arrow keys move the highlight, Enter commits and Escape returns focus. Use compact density only in the editor. |
| Navigate to another section | Header links and the shadcn/ui Dropdown Menu composition | More opens a menu of destinations. The current location is exposed programmatically. Escape closes one level and restores its trigger. Underlines identify links embedded in prose. |
| Switch between editing, observing and results | Radix Tabs in the Laboratory | Tabs select a panel. Step and Check are actions inside their context. Preserve the documented focus destination for a transition started by one of these actions. |
| Confirm a consequential action | Confirmation, using the shadcn/ui Alert Dialog composition | The dialog has a title and description. Cancel receives initial focus. Dismissal restores focus, and completing a transition takes the learner to the resulting state. |

The root package pins the scoped Radix Select, Dropdown Menu and Alert Dialog primitives as runtime dependencies. The Tabs dependency serves the catalog’s Lab composition. The Build example uses the dnd-kit React pointer sensor, overlay and auto-scroll to share one insertion gesture between the palette and the program. The ordered gaps also accept a new instruction when the program is empty. Move the catalog dependencies to runtime dependencies when their respective consumers enter the application. The Vite and Tailwind configuration and local Atkinson fonts supply the application’s existing styling. Button, icon-only Button, labeled Input, native checks and disclosures use HTML semantics. The input, trigger and visible item are separate elements with their own keyboard contracts. [Component foundation decision](../.ai/design/references.md#component-foundation) · [shadcn/ui license](../public/licenses/shadcn-ui.txt)

The [Laboratory workspace contract](../.ai/design/references.md#laboratory-workspace) governs task placement. Try the [extended task](http://localhost:6006/?path=/story/screens-laboratory--extended-task) for reading layout and the [conditional program](http://localhost:6006/?path=/story/screens-laboratory--conditional-program) for long instructions.

## Components

- [Button](http://localhost:6006/?path=/docs/base-button--docs) and [Confirmation](http://localhost:6006/?path=/docs/base-confirmation--docs)
- [TextField](http://localhost:6006/?path=/docs/base-textfield--docs)
- [Select](http://localhost:6006/?path=/docs/base-select--docs)
- [Disclosure](http://localhost:6006/?path=/docs/base-disclosure--docs)
- [Header](http://localhost:6006/?path=/docs/product-header--docs)

- [MemoryBox](http://localhost:6006/?path=/docs/product-memorybox--docs)
- [InstructionRow](http://localhost:6006/?path=/docs/product-instructionrow--docs)
- [OperandField](http://localhost:6006/?path=/docs/product-operandfield--docs)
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
| Choose what an arithmetic or conditional instruction reads | [OperandField](http://localhost:6006/?path=/docs/product-operandfield--docs) offers A–D and a directly editable integer. Keep the written draft through errors and preserve the observed step when the option list is dismissed. Use a text field for `Wypisz napis`. [Compare control anatomy](http://localhost:6006/?path=/story/base-select--control-anatomy) |
| Read exact output or compare memory | ProgramOutput for accumulated text, MemoryBox for a box letter and its full signed value. |

## Usage and accessibility

Run `npm run build-storybook` to create the static catalog in `storybook-static/`. To verify both themes and the app and catalog under nested deployment paths, install the three browser engines once and run the complete browser gate:

```sh
npx playwright install chromium firefox webkit
npm run test:storybook
```

The terminal lists each story's declared checkpoints, including the focus specimen's invalid and recovered states. A missing scan, axe violation or incomplete finding fails the gate. The nested deployment check exercises attached MDX, Controls, reset and the ArgTypes table. The [implementation plan](../.ai/runs/2026-12-05-storybook-tooling.md) records dependency selection and negative probes.

The production shell follows the system color scheme until the learner selects a theme. The explicit selection applies to the document and browser chrome and persists when local preference storage is available. The deployment check scans its text contrast in Chromium, Firefox and WebKit under light and dark system preferences. Both Storybook theme passes verify the rendered canvas at every checkpoint with the opposite system preference.

## Inspect foundations

Open [Surfaces and roles](http://localhost:6006/?path=/story/foundations-surfaces-and-roles--specimen) for approved foreground/background pairs. Compare signed values, Polish letters, mathematical fallback and whitespace in [Typography](http://localhost:6006/?path=/story/foundations-typography--specimen). Use [Layout](http://localhost:6006/?path=/story/foundations-layout--specimen) to compare the Learning activity gap with Lab group, subgroup, section and region gaps.

Foundation panels use 16 px internal padding, the native field uses 8 px, and the marker samples use 8 px between their rule and label. The monospace grid reserves eight characters for a signed seven-character value. The named Step icon illustrates the label and glyph together. Its 20 px SVG uses a non-scaling stroke on each drawn path to retain a 2 CSS px line.

The [Learning composition reference](http://localhost:6006/?path=/docs/patterns-learning--docs) covers evidence order, a new multiple-choice attempt and empty-check recovery. The [MemoryBox reference](http://localhost:6006/?path=/docs/product-memorybox--docs) explains how available container width affects wrapping.

## Content

Identify every synthetic specimen visibly in its current language. Use the existing synthetic label from the [design catalog](../src/locales/design.ts), as the shipped examples do.

Write shipped PL/EN strings in the [typed catalogs](../src/locales/). Catalog-only examples can own a typed PL/EN fixture beside their stories, as in [Learning](../stories/learning/copy.ts). Render the complete Assembly sentence from the stable opcode, operands and selected locale. Use the [Assembly Laboratory language contract](../.ai/specs/2026-12-07-assembly-laboratory.md#decisions-in-play) for palette, editor, trace and accessible names. Keep display strings out of program identity and saved data. Write each task body using the instruction vocabulary for its declared language. The Storybook Laboratory glossary is a contributor reference. English learners may encounter an authored Polish-only body with its language label. The product accepts that reading gap for this release. Label input, program and output separately, explain what changed and give a specific retry action. Preserve output bytes, including spaces and final newlines. See [B02, B03, B06 and B07](../.ai/design/references.md#screen-decisions) and the [reference traces](../.ai/specs/research/2026-12-05-assembly-runtime-reference.md).

## What to avoid

An editor before Step repeats the prototype’s long keyboard path. Follow the [Lab sequence](http://localhost:6006/?path=/docs/patterns-lab--docs). A color-only execution marker obscures which line comes next. Keep the legend and programmatic state from [InstructionRow](http://localhost:6006/?path=/docs/product-instructionrow--docs). Keep corrections visible beside the field and reserve Disclosure for optional detail.

## Contributing

Start with the task and [approved contracts](../.ai/design/README.md). Update the component, its typed PL/EN content, adjacent tests, attached MDX and CSF examples together. Add expected checkpoints to the [independent inventory](../.storybook/inventory.ts). Verify Controls, keyboard recovery, theme, reflow and a second perceptible state cue through the built catalog. Run `npm run check`, `npm run test:e2e` and `npm run test:storybook`. Follow the [PR and QA workflow](../SDLC.md#pr-qa-and-merge) for review and exact-head evidence.

Use a semantic CSS role or its Tailwind alias from the [shared stylesheet](../src/design-system/styles/tokens.css). Run `npm run check:tokens` for focused feedback or `npm run check` for the application gate. Use complete static class strings for each state. Use background utilities for surfaces, memory fills and actions, text utilities for text, feedback and execution roles, border utilities for control boundaries, and outline utilities for focus rings. Style SVGs and Lucide icons through CSS roles. The guard checks authored presentation attributes and common direct style or class writes. Namespaced attribute setters, Typed OM, CSSOM, direct JSX runtime calls and markup embedded in HTML strings require review. Its conservative attribute checks also flag native image dimensions and select size. Changes to the token inventory require an approved contract revision and a matching guard fixture. When migrating a legacy declaration, remove its path/value occurrence from the [baseline](../tools/token-guard/baseline.json). Structural syntax and exceptions with their owner and purpose live in the [guard policy](../tools/token-guard/policy.mjs).

Locally the check compares with the merge base of HEAD and the fetched `origin/main`. Fetch main before validating a branch. Pull requests compare with the event's base SHA. Each feature-branch push compares with the merge base with the default branch. A push to the default branch compares with its previous tip. The command prints the selected SHA and fails when the revision is unavailable. Before a comparison revision contains the first baseline, the ceiling comes from the merged Stage 1a source tree.

## What is missing

The independent attempt-history exercise found two decisions without a product contract. A per-case Check result does not define the aggregate status of a whole attempt with mixed, interrupted or unrun cases. Keep fixture outcomes explicit until a history consumer defines its taxonomy. The Library has a zero-match message; a live announcement of every positive filter count needs assistive-technology evidence before adoption. For private work, verify a return link reaches the intended task **and learner context**, retaining locale and appearance. [Assembly contract](../.ai/specs/2026-12-07-assembly-laboratory.md) · [Account scope](../.ai/specs/2026-12-07-accounts-profiles-application-shell.md)

The history, account and Lab screens show example records. A future real consumer must supply the actual owner, save boundary, material revision and local or independent result from its service. Public enrollment and durable private autosave remain subject to Q05/Q06. Physical touch comfort and independent understanding of the diagrams need learner observation. [Accounts](../.ai/specs/2026-12-07-accounts-profiles-application-shell.md) · [Lab](../.ai/specs/2026-12-07-assembly-laboratory.md)

The owner’s question about perceiving repeated spaces, blank lines and a final newline remains open. The manual VoiceOver/Safari and NVDA/Firefox sessions have not been performed. The owner accepted Stage 4 and deferred both observations for later completion. Follow the [manual test sequence](https://github.com/zocimek/pudelkowo/pull/16#issuecomment-7454345782) on the revision under test before proposing a presentation aid. Record speech and visual observations separately.

## Storybook docgen

The catalog uses builder docgen with `react-docgen` on Storybook 11.0.2. Removing the two docgen settings on TypeScript 7.0.2 builds successfully but warns and falls back to the same deprecated parser. The documented side-by-side setup generated server metadata and passed the Controls and ArgTypes tests with `tsc` 7.0.2, but the workspace’s `typescript` package then exposed 6.0.3 to consumers, including editors using the workspace version. Keep the explicit fallback so the CLI and editors using the workspace version both use TypeScript 7. [Storybook’s TypeScript integration](https://storybook.js.org/docs/configure/integration/typescript#typescript-7)

Recheck at the first stable TypeScript 7.1+ upgrade, or before upgrading to Storybook 12, which removes builder docgen. Remove the fallback settings and the direct parser dependency when a clean build generates server-side component metadata and both `npx tsc --version` and the installed package named `typescript` report version 7. Run `npm run typecheck` and `npm run test:storybook`. Verify that the attached MDX ArgTypes table includes inherited props and that editing and resetting Controls updates the rendered example. A fallback warning means the migration is incomplete.
