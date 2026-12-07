---
status: accepted
created: 2026-12-04
authors: []
decision-makers: []
---

# Technology stack for the Pudełkowo MVP

> ⚠️ Superseded by `.ai/specs/2026-12-04-full-stack-foundations.md` (2026-12-04) — sections: Summary, Proposed Design, Editor and execution contract, Content and progress contracts, Repository and deployment, Alternatives (client-only topology, TS-only engine assumption, bundled catalog as sole delivery path, local-only persistence and single-toolchain deployment). See the successor for the proposed replacement and its review status.

## Summary

Ship a static React application built with Vite, strict TypeScript, and Tailwind CSS. Use shared Orbita controls for the nine-instruction editor, a dedicated browser worker for execution and grading, and local browser storage for small drafts and achievements. One repository, one package, and one static deployment cover the four product screens. The project owner accepted this stack for implementation.

The [expanded scope proposal](2026-12-04-expanded-learning-platform.md) records new requirements for offline launch, file transfers and larger local histories. Its architecture changes await separate approval.

## Problem

The existing prototype already demonstrates Polish and English labels, box-to-box operands, both jump destinations, step execution, three exercises, exact output comparison, and local drafts. Its TypeScript file also couples rendering, parsing, execution, persistence, and translation. Running all tests synchronously, reparsing the input on every step, and rebuilding the DOM on edits are manageable in a mockup but complicate cancellation, focus retention, and compatibility tests. Preserve the observed journeys as acceptance examples. [Product concept](../../docs/product-concept.md) · [Prototype entry point](../../prototypes/index.html) · [Prototype behavior](../../prototypes/app.ts)

## Goals and Non-Goals

A child should be able to predict one instruction, inspect boxes A–D, try different inputs, fix a failed case, and resume a draft on the same browser. A teacher should be able to share a direct exercise link. Initial delivery prioritizes Polish, the existing English switch, keyboard and touch input, low recurring cost, and original exercises. Formal assessment, secret test cases, account recovery, cross-device sync, and offline cold starts are outside this MVP.

## Proposed Design

The host would deliver an HTML entry point, bundled code, exercise data, styles, and a same-origin worker asset. After loading, all editing, grading, translation, and saving would happen on the device. Exercise solutions and test cases are inspectable by anyone who downloads the site. That is acceptable for practice. A shared account or authoritative competition ranking would change this assessment.

```mermaid
flowchart LR
  H[Static host] -->|App and exercise catalog| U[Browser UI]
  U -->|Validated program, input, command| W[Dedicated worker]
  W -->|Boxes, next line, output or test result| U
  U <-->|Drafts, achievements, language| L[Browser storage]
```

### Editor and execution contract

- Model an editable program as an ordered list of rows with stable IDs. Use a TypeScript discriminated union for instructions, number-or-box operands, six comparison operators, and targets of next, end, or row ID. Keep incomplete field text in the editor. Validate and resolve row IDs to indices once when preparing a run. Show one-based line numbers. Moving a row preserves references to it. Removing a referenced row marks the affected target as missing and asks the child to choose again. This proposed editor behavior avoids silently redirecting a jump.
- Use one framework-independent step function for Step, Run, and Check. From a prepared program, boxes, program counter, input cursor, and output buffer, execute one instruction or return a typed diagnostic with its row ID. Reads consume one integer. Assignment copies a value. Print text, print box, and newline have distinct output effects. Start each test with four zeroes, an empty output, and a fresh input cursor. Compare literal output including whitespace. Preserve learner text as data from editor to console.
- The worker owns the live machine. Step advances the current run once. Run starts a fresh execution, as in the mockup. Checking uses independent machines for test cases and preserves the learner's step snapshot. Send bounded results at step boundaries or completion. Associate each request with a run ID and program revision. On edit, reset, navigation, or Stop, terminate obsolete work and ignore late replies. Language changes relabel existing snapshots and diagnostics without restarting the machine. A worker load failure should leave editing and drafts available and offer a retry. [Worker termination](https://developer.mozilla.org/en-US/docs/Web/API/Worker/terminate) · [Vite worker bundling](https://vite.dev/guide/features.html#web-workers)
- Treat the following as **initial platform budgets** to tune on a low-end phone: 128 rows, 256 input integers, 4 KiB input text, 256 UTF-16 code units per text literal, 16,384 output code units, 10,000 instructions per execution, and 16 cases per exercise. Validate before copying or parsing large input. Check output capacity before each append and charge steps cumulatively across manual stepping. Grade sequentially, retain only bounded outputs, and cap a whole check at 100,000 instructions. On a limit, stop with the responsible line and a localized explanation. As an independent fallback, the UI should terminate an unresponsive worker after a proposed two seconds per full run or case. Timings and limits are product proposals, independent of contest semantics.
- Interpret only the nine enumerated operations. A small dispatch function makes every state transition testable. Generating JavaScript would add another execution model and make step counts, diagnostics, and jumps harder to match. A WASM engine could serve other clients later but would add a second toolchain before any measured need.
- Before a compatibility claim, identify the target contest edition and capture original reference traces for all operations, signed inputs, numeric bounds, overflow, exhausted input, repeated prints, blank lines, and both outcomes of each comparison. The handbook describes 16-bit boxes. The prototype uses JavaScript safe integers. Width alone does not establish signedness or overflow policy. Use only confirmed values in published exercises until the remaining rules are resolved. [Public Assembly editor](https://assembly-lang.org/app/) · [Curriculum, Appendix C](https://instakod.pl/handlers/download.php?hash=6f9cf73606c220f42e9fe0b9d8a108f7#page=132)

### Content and progress contracts

Keep reviewed exercises as typed data in the application. Each definition should carry a stable ID, difficulty, revision, localized title and prompt, ordered hints, example, optional starter rows, and test cases of ordered integer inputs plus an exact expected string. A new original case might supply the inputs 3 and 5 and expect the literal string `3\n5` (two lines). Show the first differing line and character, represent missing or extra whitespace visibly in the comparison, and offer to reuse the failing input. Keep instructional translations separate from expected program text. Build checks should reject duplicate IDs, missing locales, invalid starter rows, out-of-budget cases, and examples inconsistent with the reference solution.

Persist one versioned draft per exercise ID and one for the playground, with separate keys for achievements and language. Save bounded edits after a short debounce and flush pending edits on navigation or page hide. Never persist execution ticks. Validate each record on load. If a single record is corrupt or from a newer format, preserve the original and allow an in-memory session. On quota, policy, or private-mode failures, keep the current work usable and disclose its lifetime. Separate achievement keys by exercise so solving two exercises in different tabs does not overwrite a shared map. Detect concurrent same-draft changes with the storage event and offer a reload or explicit overwrite. Scope keys to this app since project sites can share an origin. [Web Storage API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API)

If the prototype and MVP share an origin, import known `pudelkowo-v1` tuples and the language key once, after validation. Map numbered exercises to stable IDs explicitly. Convert valid jump indices to row IDs. Preserve the old keys and avoid overwriting newer drafts on retry. A prototype opened as a local file cannot supply its drafts to a separately hosted origin.

### Repository and deployment

Proposed layout within one npm package. These paths describe future work.

```text
src/
  App.tsx, main.tsx       navigation and active screen
  screens/              playground, exercises, exercise, progress
  components/           instruction rows, operand picker, boxes, output comparison
  assembly/             instruction types, validation, step function, worker entry
  exercises/            exercise definitions, examples and test cases
  locales/              Polish and English messages
  progress.ts           versioned local records and migration
  styles.css            Tailwind entry point and shared theme tokens
tests/
  fixtures/             reference traces and original reference solutions
  e2e/                  browser journeys
docs/, prototypes/, .ai/ existing product evidence and specifications
```

Keep unit tests beside their subjects. A worker entry is a build asset in the same project. Adopt a lockfile and a supported Node version compatible with the selected stable Vite/Vitest releases when implementation begins. CI would install from the lockfile, type-check TS and TSX with the TypeScript compiler, validate exercises, run unit tests, build, and run browser checks against the built site. Deploy the tested build directory from the release branch. Use the correct project subpath for assets and workers, and exercise links such as `#/exercise/mineral-label` so refresh needs no server rewrite. Keep existing prototype links usable via its existing entry point or an explicit route mapping. Roll back by redeploying a known-good build while preserving browser records. [Vite static deployment guide](https://vite.dev/guide/static-deploy)

## Alternatives

The trade-offs below are project judgments. Where a recommendation adds a dependency, the benefit must apply to the existing learning journeys.

| Decision | Recommendation and benefit | Credible alternative, cost, and reason for selection |
|---|---|---|
| Framework and build | React + Vite with the official React plugin. The maintainer already knows React better than Vue, which reduces ramp-up for building and maintaining the MVP. Key instruction-row components by stable row ID across moves. | Vue + Vite also supports keyed rows and static delivery. Its familiar HTML templates offer little advantage given the maintainer’s React experience. Keeping vanilla TypeScript saves a framework dependency but leaves focus and DOM updates to hand-written code. React adds a runtime and build step. [Vite plugins](https://vite.dev/plugins/) · [React with TypeScript](https://react.dev/learn/typescript) |
| Language | Enable `"strict": true` in the TypeScript compiler settings for the editor, worker messages, content, and interpreter. Use TSX for components and exhaustive checks for instruction variants. | JavaScript removes annotation work but leaves more invalid operands to runtime. TypeScript still requires runtime checks for storage and user input. [React TypeScript guide](https://react.dev/learn/typescript) |
| State | Use local state for individual controls and a screen-level useReducer for linked editor changes such as moving a row or deleting a jump target. Pass values and actions to rows as props. App owns locale, navigation, and progress summaries. | A shared store would help if multiple independent editors needed coordinated updates. For one active draft, reducer actions keep updates testable with fewer dependencies. Use context if passing shared settings through intermediate components becomes cumbersome. [React reducers and context](https://react.dev/learn/scaling-up-with-reducer-and-context) |
| Styling | Use Tailwind CSS through its Vite plugin. Share theme tokens for box colors, focus indicators, spacing, and touch targets. Keep the Step action prominent on phones. | Plain CSS would remove the plugin but require maintaining more layout and state selectors. Tailwind adds utility classes to JSX; keep repeated row styles in the instruction-row component. [Tailwind with Vite](https://tailwindcss.com/docs/installation/using-vite) |
| UI components | Use native buttons, text fields and hint disclosures. Adopt the [approved shadcn/ui and Radix foundation](../design/references.md#component-foundation) for custom selects, menus, context tabs and focus-managed confirmations. | Building that dialog locally gives full control but adds keyboard and focus handling to maintain. With shadcn/ui the project owns the copied component and must test its behavior after customization. [shadcn/ui](https://ui.shadcn.com/docs) |
| Visual editor | Keyed numbered rows with Add, Remove, Move up/down, explicit Number/Box choice, and separate yes/no target lists. Make earlier lessons start with a short editable example. | Blockly offers a mature visual workspace, but a spatial canvas and custom block definitions add work for a line-addressed language. A text editor makes parsing and spelling prerequisites for a first step. Native rows still require target repair and focused keyboard tests. [Blockly overview](https://docs.blockly.com/guides/get-started/what-is-blockly/) |
| Row reordering | Start with Move up/down buttons. If learner sessions show repeated taps getting in the way of longer moves, evaluate React Aria drag and drop. Both paths should dispatch the same move action and preserve jump targets. | A drag handle adds a direct gesture but competes with scrolling on touchscreens. Keep the buttons available. Before adopting a library, verify touch scrolling, keyboard reorder and cancel, screen-reader announcements in PL/EN, and focus after a move. [React Aria drag and drop](https://react-aria.adobe.com/dnd) · [W3C dragging alternatives](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) |
| Execution | One dedicated worker per active session, with bounded interpreter state. The UI can stop a busy run independently. | Running the same engine on the main thread is simpler and avoids message overhead. Cooperative yielding needs careful scheduling and a missed yield stalls controls. The worker adds a small protocol worth testing for Stop and stale messages. [Worker termination](https://developer.mozilla.org/en-US/docs/Web/API/Worker/terminate) |
| Exercise authoring | Typed source records reviewed with changes to tests and locales. Cheap to ship and validate alongside the interpreter. | JSON plus a schema suits external authors or content imports. It introduces schema maintenance now. Typed records require contributor tooling and a release to publish edits. A CMS would become relevant with an independent editorial workflow. |
| Local data | localStorage suits small, bounded text records and restores progress with little code. Debounced writes limit synchronous work. | IndexedDB provides asynchronous structured persistence and transactions at greater migration and error-handling cost. Reconsider for large libraries of saved programs. Same-browser storage can be lost when site data is cleared. [Storage trade-offs](https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API) |
| Languages | Typed PL/EN catalogs keyed by stable message IDs, with named parameters, locale-specific phrasing, and Intl.PluralRules where needed. Default to Polish, persist the switch, and update document language. | A dedicated library such as i18next provides pluralization and fallback machinery. Two small catalogs can use a checked lookup; the team then owns interpolation and parity tests. Adopt the library if richer message grammar or translator tooling becomes necessary. [i18next](https://www.i18next.com/) |
| Accessibility and mobile | Target WCAG 2.2 AA and aim for 44 CSS-pixel square action targets for young children. Stack boxes near Step on small screens, keep reading and focus order coherent, announce the next row and errors, and label changed boxes with text. | Drag-only reorder or desktop side-by-side panels save controls and space but complicate keyboard and phone use. Extra move buttons cost room; show them in row actions. Verify with touch, keyboard, and a screen reader. [W3C dragging alternatives](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) |
| Testing | Vitest for deterministic interpreter, catalog, and migration cases. Playwright for Chromium, Firefox, and WebKit journeys on the production build. | Node's test runner is lean for the pure engine; Vitest can share Vite configuration with other modules. Browser tests cost CI time. Keep exhaustive semantic combinations in unit tests and reserve browser runs for integration. [Vitest](https://vitest.dev/guide/) · [Playwright browser support](https://playwright.dev/docs/browsers) |
| Hosting | GitHub Pages with a public GitHub repository and Actions, assuming that is where the project will live. The static release needs no paid compute or database. Hash URLs simplify deep links. | Cloudflare Pages is a good alternative when branch preview deployments matter or the repo lives elsewhere. Both have plan limits. GitHub Pages has a 1 GB published-site limit and a soft 100 GB monthly bandwidth limit. Small assets keep the MVP inexpensive; review actual traffic before changing hosts. [GitHub limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) · [Cloudflare limits](https://developers.cloudflare.com/pages/platform/limits/) |
| Repository | One package keeps UI, worker, fixtures, and content reviewable in a single change. | A workspace with separately published packages would support additional consumers. It adds release coordination before there is a second application. Maintaining only the existing mockup remains the cheapest option for further UX research. |

## Risks

The most consequential uncertainty is semantic drift from the contest. Reference traces should gate release independently of framework tests. Synchronous local writes, worker startup, and browser layout can also affect the experience on older school hardware. Measure these on the target device before adjusting the proposed budgets. Browser emulation cannot establish whether a four-year-old understands the next-line highlight.

## Validation

1. **First slice:** deliver Read → Increase → Print from the real editor through the worker and back to the boxes and console. Step and Run must agree on final state. A refreshed direct exercise link must load the worker under the production base path.
2. **Language coverage:** compare every opcode against original reference traces, including box copies, both branches, backward jumps, input exhaustion, and meaningful whitespace. Verify that row moves preserve destinations and a deleted destination blocks execution until repaired.
3. **Limits and cancellation:** try a self-jump, a printing loop, oversized pasted input, and a Stop immediately followed by a new run. Verify separate step and output limits, responsive controls, bounded grading, and rejection of obsolete results.
4. **Learning journey:** fail a test, inspect the first difference, reuse its input, step through a fix, pass, reload, and resume. Switch PL/EN mid-step without changing program state. Check independent drafts, denied storage, corrupt records, interrupted migration, and shared-tab conflicts.
5. **Accessibility and deployment:** complete the journey with keyboard alone and on a narrow touch device. Check visible focus after reordering, labels with a screen reader, zoom/reflow, contrast, and a child's ability to predict a copied value. Smoke-test the released URL and a rollback against existing progress.

## Open Questions

- Which contest edition and public editor version should determine numeric boundaries and output formatting?
- What is the oldest phone or school tablet the MVP needs to support? Calibrate resource budgets and browser targets on that device.
- Will the public source repository be hosted on GitHub? Confirm before choosing the deployment workflow.
