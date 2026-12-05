# Pudełkowo design system and Storybook

Extends: .ai/specs/2026-12-04-technology-stack.md

Only the surviving frontend and static-hosting conventions of the stack specification apply here. The [full-stack foundations](2026-12-04-full-stack-foundations.md) govern service and runtime decisions.

## TLDR

Give contributors and AI agents a runnable catalog of accessible components for the bilingual learning platform. The application currently renders a navigation shell. The separate prototype demonstrates learner journeys. Build one catalog from the accepted design contracts and verify the components in small owner-reviewed batches.

## Stage 0 status

Inventory and implementation proposal for owner review. The previous documentation migration is complete. Stage 1 requires separate authorization.

## Inventory and design authority

| Accepted decision | Source |
| --- | --- |
| Give the learner one clear question and action, with optional examples and hints and free choice of activity. | [B01](../design/references.md#screen-decisions) |
| Use Learning for an attempt and Lab for inspecting a program. Both share components and both themes. The task selects the layout. | [P1](../design/references.md#accepted-resolutions) |
| Keep official Polish instruction names, visible A–D letters and full values. Label program, input and output in both languages. | [B02](../design/references.md#screen-decisions) |
| Show the executed line, its actual effect or jump destination, and the next line by default, even on a short phone. Identify the next step programmatically. Keep detailed trace optional. | [B03 and P2](../design/references.md#accepted-resolutions) |
| Use Cream and Sea Teal, light and dark semantic roles, flat surfaces and a second perceptible cue wherever color carries state. Reserve the MemoryBox appearance decision for the comparison. | [B04 and token contract](../design/tokens.md) |
| Follow prompt → action → result in reading and Tab order. Use 48 px targets, separated visible focus, and zero-duration reduced motion. | [B05](../design/references.md#screen-decisions), [semantic roles](../design/tokens.md#layer-2--semantic-roles) |
| Use local Atkinson Hyperlegible Next and Mono, concrete PL/EN text, fallback glyphs and exact output whitespace. | [B06 and font specimens](../design/tokens.md#font-delivery-and-rendering-checks) |
| Explain an empty state. Locate errors and offer correction and retry. Keep personal recognition private and subordinate to feedback. | [B07–B08](../design/references.md#screen-decisions) |
| Build typed native React controls with Tailwind. A headless dependency needs a demonstrated complex keyboard or focus requirement. | [Component foundation](../design/references.md#component-foundation) |

**Current consumers.** Header handles navigation, current location and PL/EN. SectionScreen serves five page types with a shared panel and decorative letters. The application has a 44 px control minimum, direct palette utilities, hard-coded panel and shadow, and a named font without local assets. Its decorative blocks do not communicate memory state. Existing unit, integration and E2E tests cover routing, locale persistence and storage failure. [Header](../../src/components/Header.tsx) · [SectionScreen](../../src/screens/SectionScreen.tsx) · [CSS](../../src/styles.css) · [integration](../../tests/integration/shell.test.tsx) · [E2E](../../tests/e2e/shell.spec.ts)

**Evidence for examples.** The prototype contains instruction editing, step controls, boxes, trace, attempts and hints. Its first Step is Tab stop 28 at 320 × 568. The starting field boundary measured 1.97:1 against its panel. These are regression targets. The family interview supports exploring reasoning on paper (P3). Learner comprehension, independent recovery and any paper-inspired component need observation. The original course prompt is unavailable. The lesson alignment uses the reviewed audit and the owner's stage brief. [Playground](../../prototypes/app.ts) · [learning prototype](../../prototypes/learning.ts) · [audit](../design/audit.md) · [review limits](../design/audit-review.md#scope-of-the-original-audit) · [family interview](research/interviews/family-contest-practice.md)

**Decisions in play.** R01/R04/R05/R06, N04 and D02/D03/D06 govern free access, terminology, flexible paths, private feedback and delivery scope. Educational Core provides the examples. The filed Engineering Foundations backlog serves contributors and contributes no learner screens. Use explicitly labeled, deterministic synthetic fixtures with local story state. Production execution, grading, accounts, API, backend and persistence are outside this catalog. Q02 remains open beyond the D07 subset. [Product brief](product-brief.md) · [filed backlog](backlog.md) · [batch decision](research/decisions/D06-now-delivery-batches.md)

## Directory and ownership proposal

~~~text
.storybook/main.ts, preview.ts       CSF discovery, React/Vite framework, global controls
stories/foundations/                rendered token, typography and accessibility specimens
stories/base/, product/, patterns/   typed *.stories.tsx importing the actual components
stories/fixtures/                   synthetic examples, state transitions and labels
src/design-system/styles/           tokens.css and fonts.css imported by src/styles.css
src/design-system/fonts/            local WOFF2 assets and license notices
src/components/base/, product/      controls and domain-specific presentational components
src/components/patterns/            composed Learning and Lab layouts
src/locales/                        existing typed learner-facing catalogs
vitest.storybook.config.ts          isolated browser test target
~~~

Unit tests stay beside production subjects. Keep Header in its current module. Keep fixture data and catalog configuration outside the application import graph. The three documentation surfaces have different readers' tasks. The design index owns decisions, approved values and evidence. Storybook owns executable examples, controls, states and interaction assertions, with links to the contract IDs. Write the reserved usage guide only after components ship, for import paths, choosing a component and running the catalog. Link to specimens and contracts. Keep the prototype available as a historical reference.

## Dependency decision and integration

Checked the root lock and exact public npm manifests on 2026-12-05. Node 26.13.1 and npm 11.20.0 were used for resolution. The proposal pins four Storybook development dependencies to **10.6.9** and the browser provider to **5.1.2** in the existing root package.

| Package or integration | Compatibility evidence |
| --- | --- |
| storybook and @storybook/react-vite 10.6.9 | Framework accepts Storybook ^10.6.9, React/DOM 19.x, Vite 8.x and TypeScript >=4.9.x. Lock has React/DOM 19.3.1, Vite 8.4.0, TS 7.0.2. Renderer accepts the locked React 19 type packages. [Framework manifest](https://registry.npmjs.org/@storybook/react-vite/10.6.9) · [renderer](https://registry.npmjs.org/@storybook/react/10.6.9) |
| Vite plugins | React plugin 6.3.0 accepts Vite ^8.0.0. Tailwind Vite plugin 4.3.5 accepts Vite ^8 and matches Tailwind 4.3.5. Vite's Node range includes 26.13.1. [React plugin](https://registry.npmjs.org/@vitejs/plugin-react/6.3.0) · [Tailwind plugin](https://registry.npmjs.org/@tailwindcss/vite/4.3.5) · [Vite](https://registry.npmjs.org/vite/8.4.0) |
| @storybook/addon-a11y 10.6.9 | Accepts Storybook ^10.6.9. Use its axe integration for browser checks. [Manifest](https://registry.npmjs.org/@storybook/addon-a11y/10.6.9) |
| @storybook/addon-vitest 10.6.9 and @vitest/browser-playwright 5.1.2 | Addon accepts Vitest and browser packages ^4 or ^5. Provider pins Vitest/browser 5.1.2 and accepts Playwright *. Root Vitest and V8 coverage are 5.1.2. The locked Playwright test package supplies Playwright 1.65.1. [Addon](https://registry.npmjs.org/@storybook/addon-vitest/10.6.9) · [provider](https://registry.npmjs.org/@vitest/browser-playwright/5.1.2) |

A strict-peer npm install **simulation** in a temporary directory containing copies of both root manifest and lock resolved all five pins (exit 0 with --dry-run --strict-peer-deps --ignore-scripts). The newer 11.0.2 set matched the framework peer ranges but failed the same resolution with ETARGET under the active seven-day npm minimum release age. Keep that setting. Runtime, Linux CI and static asset loading require the stage 1 smoke test. Recheck the pins and audit development dependencies before locking. [Root lock](../../package-lock.json) · [11.0.2 manifest](https://registry.npmjs.org/@storybook/react-vite/11.0.2)

Configure manually in ESM. Use typed CSF (Meta and StoryObj), explicit story globs and a preview decorator setting lang, theme and surface on the preview document. Reset globals between runs. Import the app stylesheet once in preview. Reuse the root Vite React/Tailwind pipeline, inspect the merged plugin list for duplicate transforms and ensure Tailwind scans story classes. Keep the existing relative base. Add root scripts for storybook dev, static build to storybook-static, and isolated Vitest browser stories. Include .storybook and stories in strict typechecking, lint and formatting. No workspace, external publishing service or second app build entry is needed. A static examples page would require maintaining another state chooser and interaction runner. [Current Vite config](../../vite.config.ts) · [TS include](../../tsconfig.json) · [Storybook React/Vite](https://storybook.js.org/docs/get-started/frameworks/react-vite)

## Token and font delivery

1. Map every approved raw entry to a CSS custom property. Map semantic aliases per theme, then map only the two approved instruction-row component tokens. Expose semantic utilities through Tailwind v4 inline theme aliases where useful. Use the same entry in preview and application. Migrate shell values with each actual consumer. Keep CSS layout primitives such as grid tracks distinct from visual role values.
2. Default to the system appearance with a light fallback. Apply an explicit light/dark override on the preview root for comparison, including native control color-scheme. No persisted preference is needed for either layout pattern. Keep text, selection, focus, box identity, changes and feedback separately identifiable. Check all approved contrast pairs against the rendered adjacent surfaces before accepting either theme.
3. Bundle the four upright variable WOFF2 subsets, with matching unicode ranges, weight descriptors, swap behavior, SIL OFL and copyright. Use asset-relative URLs. Validate Polish letters, mathematical fallback, 0/O and 1/l/I, program signs, exact output whitespace and the seven-character value with fonts loaded and blocked. Reflow boxes before clipping. Verify no remote font request on a nested static deployment. [Normative values, font sources and specimen measurements](../design/tokens.md)

## Catalog menu and component inventory

Each row names sibling menu entries, the real consumer and representative stories. Counts are estimates of named CSF exports. Globals exercise language, theme and viewport on the same export.

| Menu / entries | Consumer and specimens | Stories |
| --- | --- | ---: |
| Foundations / Surfaces and roles, Typography, Layout, Focus and motion | Learning prompt and Lab panel contrast, PL glyph and whitespace specimen, Learning/Lab gaps, focus ring and reduced motion. | 4 |
| Base / Button, TextField, Select, Disclosure | Step/retry (available and unavailable), labeled starting input (empty, filled, invalid), instruction chooser (default, long label), hint and trace (closed, open). Native button, input, select and details/summary. | 9 |
| Product / Header, Feedback | Existing section/deep-link navigation and language choice (current section, exercise location, narrow header). Attempt or input result (empty, success, error with retry). | 6 |
| Product / MemoryBox, InstructionRow | Lab monitor (labeled A–D, long negative, matched flat/physical comparison). Editor (idle, executed, next, executed and next on the same line). | 7 |
| Product / StepSummary, ProgramOutput | Default monitor (read changed A, jump with unchanged boxes, terminal state). Output (empty, whitespace-sensitive). | 5 |
| Patterns / Learning, Lab | Standalone question, scenario with optional hint, failed attempt and retry. Lab ready, first step, jump, empty-input recovery. Compose the controls above. | 7 |

**Estimated total: 38 stories.** Use real anchors for navigation and existing Header locale buttons. Each specimen screen carries a localized synthetic-example label. A story may advance between predefined snapshots. The StepSummary takes executed line, observed change or destination and optional next line from its supplied snapshot. Render localized deterministic text with the official opcode name. A terminal snapshot has no current step. This makes the presentation testable without simulating Assembly.

## Verification and delivery gates

| Layer | Required evidence at implementation |
| --- | --- |
| Unit | Keep all affected src files in V8 scope with 100% statements, branches, functions and lines per file. Use independent expected DOM states, callbacks, keyboard focus, strings and recovery fixtures. Keep existing unit and integration targets. Story harness code lives outside src. [Vitest gate](../../vitest.config.ts) |
| Interaction and accessibility | Run CSF play functions in real Chromium via the separate Vitest project. Run axe with violations failing CI, including recovered and expanded states. Assert accessible names, current/pressed/invalid state, linked error text, disclosure keyboard action and retained focus. Manually check screen-reader reading order, announced result and jump destination; record browser, AT and result. Test all four PL/EN × light/dark combinations on Learning and Lab. |
| Responsive and visual | At 320 × 568 tab from prompt to Step without crossing the editor, activate it, and measure that executed line, effect and next line are visible together. Check no document overflow, 48 px targets, fallback-font wrap and zoom/reflow. Compare tablet 768 and desktop 1440 at height 900, forced reduced motion, actual contrast pairs and screenshots with the approved specimens. Collect repeatable evidence for the owner. |
| Token enforcement | Inventory existing literals by path before migration. Check changed CSS and TSX (including inline styles, Tailwind arbitrary values and default palette/scale utilities) against semantic roles. Reject new direct colors, font sizes, visual spacing, radii, shadows and durations outside the defining stylesheet. Scope legacy allowances to exact existing declarations, shrinking on migration. Allow structural grid values with an explicit reason. Test the guard with a failing hard-coded color and passing semantic alias. Review computed styles for incorrect use of a valid role. |
| CI and compatibility | Extend the existing push/PR workflow after npm ci. Preserve format, lint, typecheck, per-file coverage and artifact, integration, production build and three-engine E2E. Add token guard to npm run check. Build Storybook and run story interaction/a11y checks after browser preparation as required checks in both CI and the configured OM validation path. Smoke-test manager, iframe and fonts under a nested URL, then open/reload an old application hash URL on the subpath and verify locale with denied storage. Budget browser reuse against the existing 20-minute job, splitting required jobs if measured time demands it. [CI](../../.github/workflows/check.yml) · [Playwright](../../playwright.config.ts) · [compatibility](../../BACKWARD_COMPATIBILITY.md) |
| Open Mercato | Track future authorized work using the PR tracking plan or loop handoff. Cite this spec, B/P and brief IDs. Follow the GitHub claim protocol, independent review, agent-browser journey and head-specific QA evidence. Owner reviews the indicated batch before advancing. Preserve explicit human merge authorization for the current head. Roll back a failing batch by reverting its components, configuration and lock changes together. [Configuration](../agentic.config.json) · [delivery](../../SDLC.md) · [review](../../CODE_REVIEW.md) |

## 📝 Delta

### Capability: design-system-catalog

#### ADDED Requirement: Inspect shared learner UI in context

##### Scenario: Inspect a presentation state

- WHEN a contributor opens a synthetic Learning or Lab example and selects a locale and theme
- THEN the example renders the shared production components with corresponding labels and roles and preserves keyboard access through its advertised action.

##### Scenario: Explain a step on a short phone

- WHEN the contributor activates Step on the synthetic first-step or branch fixture at 320 × 568
- THEN the default view identifies the executed instruction, change or chosen destination and next instruction together, with the next row programmatically marked.

## Owner decisions and research limits

The owner can accept or revise the proposed batches, catalog size and local/CI delivery at stage 0. No new visual value is needed to begin. In stage 3 the owner selects flat or subtly physical MemoryBox after evaluating matched states. A new value would need separate approval and contrast checks. Independent learner recovery, interpretation of the step and family use of paper remain research questions. Keep their evidence separate from accessibility checks.

## 📋 Phasing and Implementation Plan

| Stage | Small batches, in order | Owner acceptance evidence |
| --- | --- | --- |
| 1 · Tooling and foundations | 1a resolve and lock the tested pins, configure static catalog and browser smoke. 1b add tokens, local fonts and four foundation specimens. Introduce the guard and existing-value baseline. | Clean npm ci, builds under a subpath, same rendered roles in application and preview, fonts and contrast in both themes. Show guard failing on a seeded literal. |
| 2 · Native controls | 2a Button and TextField. 2b Select and Disclosure. Connect Header as the first shell consumer where appropriate and migrate its styles. | Walk the narrow PL/EN header, field error and disclosure with keyboard. Confirm targets, selection, focus and old deep link. |
| 3 · Lab state | 3a compare MemoryBox variants and obtain selection before adoption. 3b InstructionRow and StepSummary, then ProgramOutput. | Show both variants with identical A–D labels, -999999 and states in both themes. Verify read, jump, terminal state and exact whitespace against synthetic fixtures. |
| 4 · Learning and Lab journeys | 4a Feedback and Learning compositions. 4b Lab compositions, reusing stage 2/3 controls. | Demonstrate optional hints, recovery and retry, prompt → Step → result in both locales, themes and short/tablet/desktop views. Record AT observations. |
| 5 · Adoption and handoff | 5a finish applicable shell migration, remove resolved allowances and verify both static builds. 5b publish the repository usage guide, linking executable examples and contracts, and archive the accepted Delta into the native capability record after implementation. | A developer or agent builds one synthetic activity from the guide and catalog. Review keyboard, fallback fonts, coverage, CI and exact-head QA evidence. Owner signs off the implemented scope. |
