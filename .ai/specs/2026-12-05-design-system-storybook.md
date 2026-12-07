# Pudełkowo design system and Storybook

Extends: .ai/specs/2026-12-04-technology-stack.md

Only the surviving frontend and static-hosting conventions of the stack specification apply here. The [full-stack foundations](2026-12-04-full-stack-foundations.md) govern service and runtime decisions.

## TLDR

Give contributors and AI agents a runnable catalog of accessible components for the bilingual learning platform. The application currently renders a navigation shell. The separate prototype demonstrates learner journeys. Build one catalog from the accepted design contracts and verify the components in small owner-reviewed batches.

## Stage 0 status

The owner accepted the technical direction, directory structure, component inventory and estimate of 38 stories in PR #12. Final acceptance awaits review of the lesson 6 documentation and verification requirements below. Stage 1 requires separate authorization.

## Inventory and design authority

| Accepted decision | Source |
| --- | --- |
| Give the learner one clear question and action, with optional examples and hints and free choice of activity. | [B01](../design/references.md#screen-decisions) |
| Use Learning for an attempt and Lab for inspecting a program. Both share components and both themes. The task selects the layout. | [P1](../design/references.md#accepted-resolutions) |
| Use official InstaLogik names in PL and natural English instructions in EN. Keep A–D letters and full values visible. Label program, input and output in both languages. | [B02](../design/references.md#screen-decisions), [2026-12-07 Product Owner correction](2026-12-07-assembly-laboratory.md#decisions-in-play) |
| Show the executed line, its actual effect or jump destination, and the next line by default, even on a short phone. Identify the next step programmatically. Keep detailed trace optional. | [B03 and P2](../design/references.md#accepted-resolutions) |
| Use Cream and Sea Teal, light and dark semantic roles, flat surfaces and a second perceptible cue wherever color carries state. Reserve the MemoryBox appearance decision for the comparison. | [B04 and token contract](../design/tokens.md) |
| Follow prompt → action → result in reading and Tab order. Use 48 px targets, separated visible focus, and zero-duration reduced motion. | [B05](../design/references.md#screen-decisions), [semantic roles](../design/tokens.md#layer-2--semantic-roles) |
| Use local Atkinson Hyperlegible Next and Mono, concrete PL/EN text, fallback glyphs and exact output whitespace. | [B06 and font specimens](../design/tokens.md#font-delivery-and-rendering-checks) |
| Explain an empty state. Locate errors and offer correction and retry. Keep personal recognition private and subordinate to feedback. | [B07–B08](../design/references.md#screen-decisions) |
| Use typed React controls with Orbita tokens. The approved shadcn/ui and Radix foundation supplies selection, menus, context tabs and confirmations. Keep simple controls semantic HTML. | [Component foundation](../design/references.md#component-foundation) |

**Current consumers.** Header handles navigation, current location and PL/EN. SectionScreen serves five page types with a shared panel and decorative letters. The application has a 44 px control minimum, direct palette utilities, hard-coded panel and shadow, and a named font without local assets. Its decorative blocks do not communicate memory state. Existing unit, integration and E2E tests cover routing, locale persistence and storage failure. [Header](../../src/components/Header.tsx) · [SectionScreen](../../src/screens/SectionScreen.tsx) · [CSS](../../src/styles.css) · [integration](../../tests/integration/shell.test.tsx) · [E2E](../../tests/e2e/shell.spec.ts)

**Evidence for examples.** The prototype contains instruction editing, step controls, boxes, trace, attempts and hints. Its first Step is Tab stop 28 at 320 × 568. The starting field boundary measured 1.97:1 against its panel. These are regression targets. The family interview supports exploring reasoning on paper (P3). Learner comprehension, independent recovery and any paper-inspired component need observation. The original course prompt is unavailable. The lesson requirements here come from the reviewed audit and the owner's explicit brief and revision request. [Playground](../../prototypes/app.ts) · [learning prototype](../../prototypes/learning.ts) · [audit](../design/audit.md) · [review limits](../design/audit-review.md#scope-of-the-original-audit) · [family interview](research/interviews/family-contest-practice.md)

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

Unit tests stay beside production subjects. Keep Header in its current module. Keep fixture data and catalog configuration outside the application import graph. Keep the prototype as a historical reference.

## Documentation ownership and acceptance

The approved rules, values, evidence and decision IDs live in [.ai/design/](../design/README.md). Storybook owns the component reference and executable specimens. The future docs/design-system.md is the contributor entry point. Give it the following navigable sections as each part becomes usable, with final acceptance in stage 5.

| Guide section | Reader task and destination |
| --- | --- |
| Start here | Run the catalog and find the first working example. Link to setup commands and the design index. |
| Components | Find the shipped component by name and follow its Storybook reference. |
| How to choose | Start with a task, such as selecting one instruction or revealing a hint, and follow the relevant component or layout choice. |
| Usage and accessibility | Discover how to run browser, keyboard and both-theme checks and where their evidence is recorded. Link to component-specific keyboard contracts. |
| Content | Locate the typed catalogs and approved terminology, tone, error recovery and output-fidelity rules. |
| What to avoid | Route common mistakes to their canonical contract or annotated component counterexample. |
| What is missing | Identify observed gaps, unresolved decisions and their existing issue, handoff or decision owner. |
| Contributing | Describe how to propose a change, add or revise the owning reference and stories, obtain review and verify the result. |

Keep a single authored copy of each page beside its CSF source in stories/base/, stories/product/ or stories/patterns/. Use attached MDX and reference the named story exports. Link from the guide to those pages and from each page to the relevant contract IDs. When a contract changes, update its owner and verify downstream examples and links. Stage 5 checks all eight guide destinations in the built catalog or repository.

**Reference contract.** Every base component, product component and layout pattern in the inventory needs the full field table before its batch passes. A field may be N/A only with a component-specific reason. Learning and Lab must explain region order, reading and Tab sequence, approved spacing roles and when to choose each layout. Reviewers must be able to answer each of these questions from that component's page:

| Required fields | Observable acceptance |
| --- | --- |
| What, when, when not | Identify the native element and the learner task. Give a suitable case, an unsuitable case and the alternative for that case. |
| Anatomy, variants, states | Name the visible and accessible parts, their relationships, supported variants and reachable states. Explain any inapplicable state or absence of variants. |
| Accessibility, content, responsiveness | Specify accessible name, keyboard and focus behavior, state announcements where applicable, PL/EN label or error guidance, target and reflow behavior on the short phone. Reference the governing rules. |
| API | Supply import path, typed props, required values, defaults, supported values, callbacks and native behavior. Check the reference against the exported TypeScript API. |
| Examples, good and bad usage, related components | Embed a working example and annotate a correct use and a counterexample with its consequence and repair. Keep inaccessible counterexamples as explanatory text or code. Link related components and explain when to choose each. |

**Playground and Controls.** Use the default exportable example for each base and product component as its named Playground story. Patterns may omit Playground with a reason and a linked runnable journey. Bind Controls to supported public args with typed metadata. Changing a control must update the rendered example and reset must restore its default. Embed the same story in the component page. Give each important state a directly reachable example or a reproducible interaction. Show Button available, disabled and keyboard-focused; TextField empty, filled, invalid and recovered; Select default, selected and long localized option; Disclosure closed, keyboard-opened and reclosed. Demonstrate visible focus on each. Use about nine base exports and their play functions. Docs pages, controls and theme test runs add no CSF exports to the estimate.

## Dependency decision and integration

**Stage 1a implementation record (2026-12-05).** The owner selected the verified Storybook 11.0.2 cutoff graph under a one-time age exception. Use direct react-docgen 8.0.4 with builder docgen, Vitest/browser-playwright 5.1.2 and axe-core 4.14.1. The TypeScript docgen plugin remains an optional peer and is absent from the installed graph. Builder docgen is deprecated for removal in 12. Review that migration before upgrading. The [implementation plan](../runs/2026-12-05-storybook-tooling.md) links the decision, lock inventory and full audit. The original Stage 0 comparison follows.

Checked the root lock and exact public npm manifests on 2026-12-05. Node 26.13.1 and npm 11.20.0 were used for resolution. The verified six-package candidate used five Storybook development dependencies at **10.6.9** and the browser provider to **5.1.2** in the existing root package.

| Package or integration | Compatibility evidence |
| --- | --- |
| storybook and @storybook/react-vite 10.6.9 | Framework accepts Storybook ^10.6.9, React/DOM 19.x, Vite 8.x and TypeScript >=4.9.x. Lock has React/DOM 19.3.1, Vite 8.4.0, TS 7.0.2. Renderer accepts the locked React 19 type packages. [Framework manifest](https://registry.npmjs.org/@storybook/react-vite/10.6.9) · [renderer](https://registry.npmjs.org/@storybook/react/10.6.9) |
| Vite plugins | React plugin 6.3.0 accepts Vite ^8.0.0. Tailwind Vite plugin 4.3.5 accepts Vite ^8 and matches Tailwind 4.3.5. Vite's Node range includes 26.13.1. [React plugin](https://registry.npmjs.org/@vitejs/plugin-react/6.3.0) · [Tailwind plugin](https://registry.npmjs.org/@tailwindcss/vite/4.3.5) · [Vite](https://registry.npmjs.org/vite/8.4.0) |
| @storybook/addon-docs 10.6.9 | Required for the selected attached MDX pages and embedded Canvas, Controls and ArgTypes blocks. The ordinary CSF Playground and manager Controls panel work without Docs. Register the addon and discover stories/**/*.mdx alongside CSF. Its manifest exports the MDX loader and blocks and accepts Storybook ^10.6.9 and React 19 types. Verify the static page renders and a control updates the live example in stage 1. [Exact manifest](https://registry.npmjs.org/@storybook/addon-docs/10.6.9) · [Storybook 10 MDX setup](https://storybook.js.org/docs/10/writing-docs/mdx) · [Controls](https://storybook.js.org/docs/10/essentials/controls) |
| @storybook/addon-a11y 10.6.9 | Accepts Storybook ^10.6.9. Use its axe integration for browser checks. [Manifest](https://registry.npmjs.org/@storybook/addon-a11y/10.6.9) |
| @storybook/addon-vitest 10.6.9 and @vitest/browser-playwright 5.1.2 | Addon accepts Vitest and browser packages ^4 or ^5. Provider pins Vitest/browser 5.1.2 and accepts Playwright *. Root Vitest and V8 coverage are 5.1.2. The locked Playwright test package supplies Playwright 1.65.1. [Addon](https://registry.npmjs.org/@storybook/addon-vitest/10.6.9) · [provider](https://registry.npmjs.org/@vitest/browser-playwright/5.1.2) |

A strict-peer npm install **simulation** in a temporary directory containing copies of both root manifest and lock resolved all six pins including Docs (exit 0 with --dry-run --strict-peer-deps --ignore-scripts). The newer 11.0.2 set matched the framework peer ranges but failed the same resolution with ETARGET under the active seven-day npm minimum release age. The repository policy for new resolutions is a minimum release age of seven days. Enforce it in npm configuration for clean local and CI installs in 1a. Compare eligible stable releases on the 10 and 11 lines at implementation time. Choose the supported compatible line and patch on peer, runtime, security and migration evidence. Record dates, exact pins, tradeoffs and strict-peer resolution with a direct axe-core dev dependency compatible with the addon. Repeat MDX build, TS7 typecheck, browser and nested-path checks on the selected set. Compare full npm audits including dev dependencies against the original lock. The Opus review reported two new moderate transitive advisories on the six-pin candidate. Analyze every new advisory for path, exposure and remediation. High or critical findings block rollout. Retaining a lower-severity finding requires a documented rationale, owner approval and follow-up. An unavailable audit supplies no passing evidence. [Root lock](../../package-lock.json) · [11.0.2 manifest](https://registry.npmjs.org/@storybook/react-vite/11.0.2)

Configure manually in ESM. Use typed CSF (Meta and StoryObj), explicit story globs and a preview decorator setting lang, theme and surface on the preview document. Reset globals between runs. Import the app stylesheet once in preview. Reuse the root Vite React/Tailwind pipeline, inspect the merged plugin list for duplicate transforms and preserve the application stylesheet’s explicit source boundary. Use production component styles in stories. Any necessary fixture-only utility belongs in a preview-only stylesheet with explicit story sources. Keep the existing relative base. Add root scripts for storybook dev, static build to storybook-static, and isolated Vitest browser stories. Include .storybook and stories in strict typechecking, lint and formatting. No workspace, external publishing service or second app build entry is needed. A static examples page would require maintaining another state chooser and interaction runner. [Current Vite config](../../vite.config.ts) · [TS include](../../tsconfig.json) · [Storybook React/Vite](https://storybook.js.org/docs/get-started/frameworks/react-vite)

Use react-docgen with TypeScript 7.0.2. The reviewed toolchain lacks the compiler API required by react-docgen-typescript. Inherited native props can also be absent from inferred docs. Give each component a finite exported public prop surface, including supported native attributes and callback signatures. Require an explicit exhaustive argTypes map keyed by those props (including disabled, type and onClick where supported), reject missing/extra keys at typecheck, and check actual defaults, callback payloads and rendered ArgTypes against the public API. Disable interactive Controls for callable values and exercise callbacks in play tests. Prove an omitted inherited prop fails the 1a typecheck.

## Token and font delivery

1. Map every approved raw entry to a CSS custom property. Map semantic aliases per theme, then map only the two approved instruction-row component tokens. Expose semantic utilities through Tailwind v4 inline theme aliases where useful. Use the same entry in preview and application. Migrate shell values with each actual consumer. For internal padding and spacing use the approved raw space.* scale directly. Record each use in the component anatomy, including Header. Keep inter-region and layout gaps on their named roles. This introduces no values or additional aliases.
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

**Estimated total: 38 stories.** Use real anchors for navigation and existing Header locale buttons. Each specimen screen carries a localized synthetic-example label. A story may advance between predefined snapshots. The estimate may change with justified state coverage. InstructionRow fixtures reproduce the native row anatomy from the audit: line and opcode, applicable destination, operand mode/value, branch controls and a focusable remove action. Use fixture-local edits and action callbacks. Program CRUD, persistence and execution remain Educational Core work. Test with the starting input and all three populated editable rows attached, enabled and reachable. At 320 × 568 in PL and EN, start at the last header language control, Tab naturally to Step in at most two presses, with zero intervening editor stops. Press Enter, inspect the default summary and then reach the editor by keyboard. Record the sequence and geometry. Reverting to editor-first focus order must fail. [Audit F5–7](../design/audit.md#clickable-prototype)

StepSummary consumes previous and current snapshots plus the executed instruction descriptor. Use the existing trace conventions: one-based executed and next line (or END), A–D, consumed-input count, exact accumulated output, per-step branch outcome. Resolve the next instruction name from fixture program metadata. A pure PL/EN formatter derives effects from these observations. Cover box changes, input consumed even on a same-value read, exact appended output including whitespace, true and false branches with their actual destinations, and completion including a final effect. Use independent expected localized strings and trace rows, including a self-loop. Keep the formatter under src with 100% per-file statement, branch, function and line coverage. Fixtures supply transitions. No opcode evaluation or worker is needed. [Approved fixture semantics](research/2026-12-05-assembly-runtime-reference.md) · [P2](../design/references.md#accepted-resolutions)

## Verification and delivery gates

| Layer | Required evidence at implementation |
| --- | --- |
| Unit | Keep all affected src files in V8 scope with 100% statements, branches, functions and lines per file. Use independent expected DOM states, callbacks, keyboard focus, strings and recovery fixtures. Keep existing unit and integration targets. Story harness code lives outside src. [Vitest gate](../../vitest.config.ts) |
| Interaction and accessibility | Run CSF play functions in real Chromium via the separate Vitest project. Run axe with violations failing CI, including recovered and expanded states. Assert accessible names, current/pressed/invalid state, linked error text, disclosure keyboard action and retained focus. Manually check screen-reader reading order, announced result and jump destination; record browser, AT and result. Test all four PL/EN × light/dark combinations on Learning and Lab. |
| Responsive and visual | At 320 × 568 tab from prompt to Step without crossing the editor, activate it, and measure that executed line, effect and next line are visible together. Check no document overflow, 48 px targets, fallback-font wrap and zoom/reflow. Compare tablet 768 and desktop 1440 at height 900, forced reduced motion, actual contrast pairs and screenshots with the approved specimens. Collect repeatable evidence for the owner. |
| Token enforcement | Run a repository-owned static check over every authored UI source in src/, stories/, .storybook/ and root index.html on each invocation. Parse CSS declarations (including custom properties, @apply and fallbacks), HTML/JSX class and style attributes, JS/TS class maps, inline style objects and rendered MDX JSX. Check Tailwind variants, arbitrary values/properties, CSS functions and default utilities. Inert fenced counterexamples, generated assets and historical prototypes are outside the rendered-source scope. Restrict token definitions to their named stylesheet and internal spacing to documented scale uses. Accept finite maps of complete statically checked classes. Reject unresolvable class/style inputs, interpolation or concatenation that constructs utilities. Test literals in unchanged files, inline styles, dynamic classes and a passing semantic utility. |
| Structural exceptions and baseline | Commit an exact allowlist for layout syntax such as w-full, display/grid and grid-cols-[1fr_auto]. A size cap such as max-w-lg needs a documented layout purpose. A scoped exemption carries path, property/class, reason and owner. Legacy entries match path, declaration and occurrence count. CI compares with the base revision, rejects additions, increases and stale entries, and requires removal on migration. End stage 5 at zero legacy entries or publish the owner-approved residual list. |
| CI and compatibility | In stages 1a–b extend the existing verify job with the token check inside npm run check and keep coverage, integration, production build and three-engine E2E. Add a separate storybook CI job for clean install, browser preparation, static catalog build and both theme passes. Add a separate browser-dependent Storybook command to OM validation after browser preparation. Each gate exits nonzero on failure. Branch protection is an independent repository setting. Automate Playwright serving app and catalog at nested paths: assert manager/iframe render, local font responses and actual loaded faces, zero external requests or HTTP 404s; reload a legacy app hash with saved locale and with denied storage. [CI](../../.github/workflows/check.yml) · [Playwright](../../playwright.config.ts) · [compatibility](../../BACKWARD_COMPATIBILITY.md) |
| Open Mercato | Track future authorized work using the PR tracking plan or loop handoff. Cite this spec, B/P and brief IDs. Follow the GitHub claim protocol, independent review, agent-browser journey and head-specific QA evidence. Owner reviews the indicated batch before advancing. Preserve explicit human merge authorization for the current head. Roll back a failing batch by reverting its components, configuration and lock changes together. [Configuration](../agentic.config.json) · [delivery](../../SDLC.md) · [review](../../CODE_REVIEW.md) |

### Blocking story accessibility checks

Target WCAG 2.2 level AA across applicable learner journeys, supplemented by the approved product contracts. Record the applicable A/AA criteria and evidence per journey, including reasons for inapplicable criteria. The following cases have distinct acceptance evidence. [WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [Approved contrast pairs](../design/tokens.md#contrast-contract)

| Criteria or product requirement | Automated blocking evidence in each theme | Manual verification or research |
| --- | --- | --- |
| 1.4.1, 1.4.3, 1.4.11 | Compare computed foreground/background values against an independently transcribed contract fixture and compute unrounded sRGB contrast. Enforce each approved pair’s minimum (planned text 4.5:1, required non-text cues 3:1), including field boundaries, focus gap, selection and execution markers on their actual surfaces. | Check state meaning without color and focus visibility on real surfaces. Resolve new pairings before adoption. |
| 2.5.8 plus product control target | Measure the interactive hit rectangle of each standalone learner control: width and height each at least 48 CSS px, including icon actions. Document any link embedded within a sentence under the inline text exception; navigation links remain standalone. | Verify hit areas remain usable when wrapped or zoomed. |
| Product reduced motion | Emulate prefers-reduced-motion: reduce. Assert all control feedback transition durations compute to 0s, animations are absent or zero-duration, and the result is immediately available. | Inspect feedback and focus during activation. |
| 1.3.1–2, 1.4.10, 2.1.1–2, 2.4.3/7/11, 3.3.1–3, 4.1.2–3 | Check labels, roles, errors, focus sequence, disclosure interaction, reflow and current-step state. | At minimum exercise VoiceOver/Safari on macOS and NVDA/Firefox on Windows, keyboard-only and screen-reader use, recording versions, locale, theme, sequence, spoken status, result and recovery. |
| Learner comprehension | No automated conformance score measures learning. | Separately observe prediction, cause/effect explanation and independent retry with learners. Keep these observations in research. |

Run two required Chromium browser test passes with the same story inventory. Each pass explicitly selects its theme before rendering and verifies the effective semantic surface against the expected light or dark role. Set global `parameters.a11y.test` to `error` and enable axe color-contrast. Await fonts and settled rendering. Exercise the initial state and each materially different interaction state, including invalid, corrected, open and closed, with an explicit scan at the checkpoint or a separately initialized state story. The final post-play scan alone cannot establish intermediate coverage. [Storybook 10 accessibility test behavior](https://storybook.js.org/docs/10/writing-tests/accessibility-testing)

In 1a pin axe-core directly and use one typed checkpoint function in play to await axe.run on the settled story canvas, record rule/node details and attach serializable results to the Vitest task metadata. A small reporter reads task.meta and compares with the independent expected tuples. Prove browser-to-reporter transport on the selected versions, including initial, invalid and recovered checkpoints. Preserve the addon's final scan. Fail on any violation or unresolved incomplete result. A manual disposition must identify story, theme, state, rule, node, evidence, reviewer and tested revision; a confirmed defect fails. Revalidate dispositions when affected evidence changes. No generic testing framework is needed.

Compare executed story IDs in each pass with all CSF story IDs in the built index and fail on an empty index. For every story, declare its expected initial and interaction checkpoints in typed story metadata independently of the scan calls. Compare the expected (story ID, checkpoint, theme) tuples with the actual completed scans. Prove removal of a required invalid-state scan fails even when every story ran. Require a completed scan and zero violations for every expected story and state checkpoint in each theme. A missing, skipped, warning-only or failed scan, a wrong theme or a missing pass fails the required CI check and the OM validation command. Report story ID, theme, state and failing rule. Reject local overrides that disable or downgrade the gate. Prove the gate with a temporary violation visible only in dark mode, observe green light/red dark and a failed aggregate, then restore and verify both passes. Keep unit coverage separate. Manual focus, reading order and AT checks still apply.

### Stage 5 independent screen exercise

After the component catalog and guide exist, give a fresh agent independent of their authors a synthetic activity brief, the contributor entry point and access to the shipped repository and built Storybook. Supply no prior chat, implementation rationale, completed screen or author coaching. Before giving the brief to the agent, compare it with the shipped story index and journeys, and record the novel combination and required decisions. For example, combine prediction, one Step and a branch explanation in Lab on a short phone if that composition is absent. Choose another unrepresented composition if an equivalent story exists. Require a runnable screen in an isolated checkout. Freeze the required choice list (layout, region and Tab order, component/API, spacing, labels, state transitions and recovery, both themes and reflow) before the attempt. Use synthetic local states and the shipped components. Run the journey with keyboard in both locales and themes at 320 × 568. Retain the screen diff or artifact and observed results with the existing PR QA evidence.

For each material choice (component, composition, token, wording, state, responsive behavior and keyboard interaction), record the choice, one classification and its source. **RULE** requires a citation to an explicit contract or documented API. **EXAMPLE** cites an applicable shipped specimen and identifies the adaptation. **GUESS** records a missing or conflicting source, the assumption made and its impact. A second independent reviewer checks completeness against the frozen choice list, opens every citation at the tested head and verifies it actually supports the choice or adaptation. Reclassify unsupported claims as GUESS and record disagreements, corrected classifications and both agent identities. An example cannot override a rule. Record the model ID, tested head, brief, evidence and decision table in the native handoff. Acceptance requires a working journey, traceable choices and zero unresolved guesses affecting a required decision. Surface gaps in What is missing, fix the owning source or seek the owner's decision and repeat with another fresh agent before sign-off. This exercise runs at final adoption.

## 📝 Delta

### Capability: design-system-catalog

#### ADDED Requirement: Inspect shared learner UI in context

The catalog SHALL expose the documented components and patterns with executable locale, theme and accessibility examples.

##### Scenario: Inspect a presentation state

- WHEN a contributor opens a synthetic Learning or Lab example and selects a locale and theme
- THEN the example renders the shared production components with corresponding labels and roles and preserves keyboard access through its advertised action.

##### Scenario: Explain a step on a short phone

- WHEN the contributor activates Step on the synthetic first-step or branch fixture at 320 × 568
- THEN the default view identifies the executed instruction, change or chosen destination and next instruction together, with the next row programmatically marked.

The shell migration changes shipped visuals (44 to 48 px controls, palette and local typography). Keep decorative A–D letters aria-hidden and style them with approved flat surfaces. Reserve stateful MemoryBox for actual memory fixtures. Preserve the protected hash and locale contracts and the existing [shell E2E cases](../../tests/e2e/shell.spec.ts) as characterization tests.

## Owner decisions and research limits

The owner retains final approval of this revised plan. No new visual value is needed to begin. In stage 3 the owner selects flat or subtly physical MemoryBox after evaluating matched states. A new value would need separate approval and contrast checks. Independent learner recovery, interpretation of the step and family use of paper remain research questions. Keep their evidence separate from accessibility checks.

## 📋 Phasing and Implementation Plan

| Stage | Small batches, in order | Owner acceptance evidence |
| --- | --- | --- |
| 1 · Tooling and foundations | 1a select and lock the reverified dependency set, configure the static catalog and exercise Docs and both theme checks with a minimal accessible interactive specimen for Foundations / Focus and motion. Implement the minimum approved light/dark canvas, panel, text, control boundary, error and focus roles needed for this proof in the shared stylesheet and retain them. In this first foundation export, exercise a labeled native input through initial, invalid and recovered checkpoints in both themes. Use its narrow typed native-input fixture props for the missing inherited-prop check (remove disabled from argTypes, verify typecheck fails, then restore it). A stage 2 component is unnecessary for the proof. 1b completes the remaining tokens, fonts and four foundation specimens. Introduce the guard and existing-value baseline. | Clean npm ci, builds under a subpath, same rendered roles in application and preview, fonts and contrast in both themes. Show guard failing on a seeded literal. |
| 2 · Native controls | 2a Button and TextField. 2b Select and Disclosure. Deliver the complete component page, Playground and Controls with each batch. Connect Header as the first shell consumer where appropriate and migrate its styles. | Walk the narrow PL/EN header, field error and disclosure with keyboard. Confirm targets, selection, focus and old deep link. |
| 3 · Lab state | 3a compare MemoryBox variants and obtain selection before adoption. 3b InstructionRow and StepSummary, then ProgramOutput. | Show both variants with identical A–D labels, -999999 and states in both themes. Verify read, jump, terminal state and exact whitespace against synthetic fixtures. |
| 4 · Learning and Lab journeys | 4a Feedback and Learning compositions. 4b Lab compositions, reusing stage 2/3 controls. | Demonstrate optional hints, recovery and retry, prompt → Step → result in both locales, themes and short/tablet/desktop views. Record AT observations. |
| 5 · Adoption and handoff | 5a finish applicable shell migration, remove resolved allowances and verify both static builds. 5b publish the repository usage guide, linking executable examples and contracts, and archive the accepted Delta into the native capability record after implementation. | Pass the independent screen exercise and review its RULE/EXAMPLE/GUESS evidence. Review keyboard, fallback fonts, coverage, CI and exact-head QA evidence. Owner signs off the implemented scope. |

### Implementation details assigned to their first consumer

- **Stage 1a:** disable Storybook telemetry in local scripts and CI. Ignore storybook-static/ in Git, Prettier and Oxlint, explicitly include .storybook/ and stories/ in lint and format, and keep preview-only CSS isolated. Enforce restricted imports from production into story/fixture modules, including relative paths. Check the production bundle for absence of a fixture-only sentinel that is present in the catalog build.
- **Stages 1b and 2:** automate the nested-deployment/font check when the fonts land. Use the approved local Lucide icon.control role with its notice for named actions such as Step. Keep visible action labels and 48 px targets.
- **Stages 3 and 5:** ProgramOutput retains exact whitespace. Put the open owner question about making repeated spaces and newlines perceivable visually and with AT under What is missing. Test the specimen with AT before proposing any presentation aid.
- **Stage 5:** link the guide to stable Storybook IDs using the documented catalog base plus `?path=/docs/<id>` or `?path=/story/<id>`; validate IDs against the built index. Update the design index and AGENTS UI routing to point to the shipped guide and catalog.
