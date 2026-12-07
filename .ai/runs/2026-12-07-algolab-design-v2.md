# AlgoLab design system v2

Goal: Choose a visual language for independent learning across Academy, Lab and accounts, then migrate the existing catalog in one PR.
Source doc: [Assembly Laboratory](../specs/2026-12-07-assembly-laboratory.md), [Accounts, Profiles & Application Shell](../specs/2026-12-07-accounts-profiles-application-shell.md), [Educational Core](../specs/2026-12-07-educational-core-materials-and-library.md).
Status: in-progress

Compare the existing application, catalog and PR #52 to the three supplied studies in a browser. Use matched scenes and hand-derived data. The owner selected Orbita, the indigo/neutral direction and 24/48 px compact editor targets at Gate A. Private data policy and disputed interpreter semantics retain their existing owners.

Gate A handoff: [comparison and owner decisions](../design/v2/README.md). Local evidence includes 144 baseline observations, 192 proposal layout checks, 12 interactive journeys and eight matched screenshot boards. The accepted editor exception is guarded and exercised with mouse, touch and hybrid input. The final browser run included 32 automated WCAG scans. The owner accepted the [consolidation](https://github.com/zocimek/pudelkowo/pull/55#issuecomment-7486695603) and [color mappings](https://github.com/zocimek/pudelkowo/pull/55#issuecomment-7486630138). The 24 UI colors and two illustration colors describe this revision; future decisions follow an actual consumer and measured contrast. Phase 2 is authorized.

## Progress
PR: #55

### Phase 1: Compare and choose

- [x] 1.1 Audit the three surfaces, inspect the course and visual references, and verify three rendered alternatives — 48fe5c5
- [x] 1.2 Record the owner's Gate A decision — fd70da9

### Phase 2: Migrate and document

- [x] 2.1 Update foundations, guards, components and screen compositions in the existing Storybook after approval — 7d723dd

### Phase 3: Verify and hand off

- [x] 3.1 Verify the technical and browser gates, run the fresh-agent experiment and resolve independent review
- [x] 3.2 Report lesson checklist evidence, migration plan for PR #52 and current HEAD for owner acceptance

**2.1 implementation checkpoint, 7 December.** The accepted Orbita tokens, guard, shared public shell, learner components and full-screen catalog are implemented. The guide links screens to their source contracts. The local check and production build pass with 100% in every covered source file. Isolated token and accessibility probes failed for the planted violations and passed after removal. Continue at 3.1 with the independent exercise, current-head browser gates and Opus review.

**3.1 independent exercise.** In an isolated checkout of 7d723dd the contributor recorded 14 decisions before implementation (8 rule, 6 example, 0 guess). The read-only audit split per-case presentation from whole-attempt taxonomy and identified two unrecorded choices. Audited inventory: 8 rules, 7 examples, 2 guesses across 17 choices. The two gaps and profile-return check are recorded in the contributor guide. The local exercise uses synthetic history with filter, first-use empty, zero matches, recovery and return to task; 28 small-phone browser checkpoints covered both locales and themes. The exercise added no presentation literals.

**3.1 code review.** Independent Claude Opus 5.5 reviewed 7d723dd in a clean detached checkout. Its initial request for changes covered the production root, usable destinations, menu/appearance behavior and missing production-consumer regression evidence. Browser observations below belong to the author and exercise runner.

**3.1 corrections, 7 December.** Restored the production root, established destinations and route labels. Added document theme persistence, menu recovery, correct Polish pronunciation, same-profile draft return and short-phone recovery wrapping. The React editor now has direct mouse, touch and hybrid geometry checks. On macOS, the native test entry points detect the restricted Codex GUI context before launching an engine. The standalone E2E passed in all three engines with a single native worker.
The [isolated GitHub Actions run](https://github.com/zocimek/pudelkowo/actions/runs/47859709144) rejected a planted literal color and an unnamed button. Its logs identify the stylesheet and five full-screen Laboratory stories in both themes. Re-run independent review on the corrected commit and attach the final browser comparisons.

**3.1–3.2 delivery, 7 December.** [Opus re-review of 8911cc0](https://github.com/zocimek/pudelkowo/pull/55#issuecomment-7487933445) confirmed both major findings closed. The final patch carries the device-save status into Mika’s draft, protects the documented browser provider before launch, applies stored appearance before React loads and keeps missing jump targets in the correct spoken language. The Polish 320 × 568 Build screen shows the entire first instruction while retaining full touch targets. The isolated exercise is reproducible on local branch `qa/orbita-55-independent` at 2cd62fc.

[Lesson checklist and negative CI proof](../design/v2/references.md#lesson-6-handoff) · [Screen map and remaining evidence limits](../../docs/design-system.md#screen-map) · [PR #52 migration sequence](../design/v2/README.md#adopting-orbita-in-draft-pr-52). The [PR timeline](https://github.com/zocimek/pudelkowo/pull/55) carries the exact reviewed SHA, four comparison boards and the downloadable static catalog. The [checks for the current HEAD](https://github.com/zocimek/pudelkowo/pull/55/checks) are independent of the deliberately failed probe. Merge authorization remains with the Product Owner.

**Acceptance handoff, 7 December.** Independent review approved b3e03c1 and identified a missing accessible description for the sample sign-in waiting state. The shared Button now connects to the visible explanation. A browser regression verifies its computed description and the guest route. Product Owner acceptance is pending.

**Acceptance evidence, 7 December.** On 0246822 the disabled sign-in description and guest continuation passed in Chromium. The complete nested suite passed 141 cases across its configured Chromium, Firefox and WebKit projects. Both themes passed 58 catalog stories. The shared Button unit test covers the presence and removal of the described-by relationship. All 57 unit tests passed, with 100% in every covered file. The review and CI receipts in the PR identify the final test-only revision.

**7 December verification receipts for the preceding entry.** Commands ran in the PR worktree. The revision column identifies the source used for each result.

| Revision | Command | Observed result |
| --- | --- | --- |
| 0246822 | `npm run test:storybook -- --workers=1` | Static build passed, 58 stories passed in light and 58 in dark, then 141 Playwright cases passed (83 Chromium, 29 Firefox, 29 WebKit). The disabled sign-in description and guest continuation ran in Chromium. |
| 0246822 | `npm run test:e2e -- --workers=1` | Production build and 18 application cases passed across Chromium, Firefox and WebKit using the local production preview. |
| c9f8c35 | `npm run check` | Formatting, lint, token guard (75 tests), typecheck, unit coverage (57 tests, 100% of all four metrics in every affected source file) and integration passed. |
| c9f8c35 | `npm run build` | Typecheck and the Vite production build passed. |

The only changes from 0246822 to c9f8c35 are the Button unit test and this tracking plan. The exact-head CI and independent source review for delivery are linked from the PR description.


### Phase 4: Component foundation revision

- [x] 4.1 Migrate the shared controls, Lab, navigation and educational forms to the owner’s revised foundation.
- [x] 4.2 Compare the built screens and open controls at matching sizes, verify accessibility and dependencies, obtain incremental review and publish evidence on PR #55.

**Owner revision, 7 December.** The owner retained Orbita’s palette, type and 24/48 px contract and approved a shadcn/ui foundation using Radix Primitives. The starting revision is 430b038. Capture the same scenes at 1440, 768 and 320 px before applying the new components. The final gate includes open/select/dismiss journeys, built catalog and app checks, contrast, token guard, CI and a clean-checkout review.

**4.1 implementation and verification, 7 December.** Four pinned Radix packages power the adapted Select, More menu, context tabs and confirmation. Base controls, Patterns and full screens share the Lab editor and educational response form. A clean install under the seven-day policy, dependency audit, per-file coverage and token guard passed. All 18 application browser cases passed serially. Browser review exposed the Library filter name, the missing Select documentation Controls and the signed value crossing the memory face at 200%. The corrected box comparison passed eight focused geometry and contrast cases. The PR records the final catalog run, before/after boards and incremental independent review against their commit.

**4.2 verification and review corrections, 7 December.** [Matched screenshots and open controls](https://github.com/zocimek/pudelkowo/pull/55#issuecomment-7492024376) compare 430b038 and 50b672f. On 50b672f all 150 catalog browser checks and 18 application cases passed. The isolated probe rejected a literal color and reported an unnamed button in both themes. The original contributor’s four experiment stories passed against the revised components in both themes (62 stories including the regular 58). Four short-phone filter-to-task journeys preserved locale and theme; no experiment code entered the product.

[Independent Opus source review of 50b672f](https://github.com/zocimek/pudelkowo/pull/55#issuecomment-7492223748) requested visible Theme and Pace labels and corrections to focus, CSS exception scope, dependency placement and notices. This patch restores the labels, gives the empty program a stable keyboard destination, tests standalone Escape and modal cleanup, and scopes structural exceptions to their actual consumers. The [PR description](https://github.com/zocimek/pudelkowo/pull/55) records the exact corrective revision, final re-review verdict, latest screenshots and CI artifact.

### Phase 5: Discoverable Assembly operands

- [x] 5.1 Replace the raw arithmetic operand with one inline choice of box value or editable integer. Preserve the source draft, execution context on open/dismiss, and literal text from the official instructions.
- [x] 5.2 Verify the shared field recipes, visible labels, open list states and effective theme with matched browser captures, keyboard/touch, code review and CI.

**Owner iteration, 7 December.** Compare against 50b672f. The existing Assembly Laboratory specification and #45 determine the supported forms. The design exposes them without expanding runtime semantics. Verify actual edits and cancellation separately, and inspect controls side by side at desktop and small-phone widths.

**5.1–5.2 implementation evidence, 7 December.** Arithmetic and conditional rows now share a typed box-or-number OperandField. Numeric drafts retain the exact input through blur and validation, including a partial minus and invalid letters. The browser journey confirms dismissing the list preserves the observed step. Literal output uses its separate text input. The product and base stories expose the operand states and side-by-side standard/compact anatomy. Theme, header selection, portalled options and actual page surfaces share one preference.

The 272-case Chromium matrix passed. At 320 px a long literal initially made the document 1264 px wide. After correcting the shared intrinsic input measure the value remains editable inside a 320 px page. Local verification covered both themes, enlarged text, keyboard and touch, 70 unit tests with per-file coverage and 81 token guard tests. Repeated native macOS Firefox content crashes stopped local retries; the full cross-engine gate runs on Linux. Exact-head test counts, screenshots, independent review and CI artifacts belong to the [PR handoff](https://github.com/zocimek/pudelkowo/pull/55).

**Corrective verification, 7 December.** [Opus approved 3f77a95 with three minor fixes](https://github.com/zocimek/pudelkowo/pull/55#issuecomment-7492864338). Operand letters now drive closed-trigger typeahead, the error copy explains both recovery actions, and obsolete sizing exceptions are gone. At 320 px a short unselected opcode stays on one line at 200% root text while the 100% layout retains its original density.

Firefox on macOS and Linux crashed during the catalog accessibility scan with duplicate naming references on Select triggers and options. A visible label now names its trigger through HTML, and each option uses its visible text. The 38 Linux Firefox catalog checks and a native macOS replay of the failed theme selection passed with the original accessibility rules. The isolated negative probe still rejected a literal color and the unnamed Lab button in both themes. All 74 unit tests and 81 guard tests passed. Exact-head independent signoff, CI and the published visual evidence are recorded on PR #55.

**Select documentation signoff, 7 December.** Opus approved the implementation at 23a5dcb. Its remaining wording note was confirmed against the pinned Radix click handler. The catalog now describes the visible label’s naming and focus behavior. Runtime and learner stories match the published comparison images. The final review and CI receipts are linked on PR #55.

### Phase 6: Place instructions and experiment with input

- [x] 6.1 Revise the task, palette and program layout. Append on activation, preview an exact insertion boundary during a drag, and preserve the observed revision on cancellation and no-op moves. Separate editable input from its samples.
- [x] 6.2 Exercise the real mouse, keyboard and touch paths. Compare the reviewed baseline, publish a drag recording and obtain incremental review and current-head CI.

**Baseline, 7 December.** At 1440 px with the task open the palette was 247 px wide. The longest opcode wrapped; at 1152 px two opcodes wrapped. With row 2 selected a palette click inserted row 3 in a six-row program. The existing grip supported only row-to-row native drops and displayed no insertion preview. The accepted OperandField remains part of the integration journey.

**Placement and input implementation, 7 December.** Build uses a 19rem palette and a flexible editor. Below the three-column reading width the prompt moves above the workspace. On a small phone both closed disclosures share a line so the learner can see the first instruction. A palette click appends; a drag shows a localized insertion gap before committing. The current dnd-kit pointer sensor preserves immediate independent clicks and the row receives focus after React commits.
The browser demonstrated the actual insert and free-form input. All 78 unit tests, 82 guard tests and the per-file coverage gate passed. The focused Linux suite exposed a release-coordinate discrepancy after a long scroll in Firefox. Complete the cross-engine placement gate and independent signoff on the PR before owner acceptance.

**Placement verification, 7 December.** Reserving one marker height keeps the last gap under a stationary pointer during autoscroll. The original Firefox failure passed three repeated releases. The palette follows the workspace and its text size; at 1152 px all nine labels fit in its 304 px column. The provider observed the insertion marker before release and focus on the new line afterward. Returning a drag to its palette button, a no-op move and the next ordinary click have separate regression coverage.

Opus’s first incremental review prompted explicit handling of releases without a native event, Polish pronunciation inside the English announcement and feedback when the row stays in place. The cold accessibility run now includes the drag dependencies in its initial bundle. The [PR handoff](https://github.com/zocimek/pudelkowo/pull/55) records the exact-head CI, source review, matched screenshots and drag recording. Owner authorization is required to merge.

**Responsive keyboard focus, 7 December.** Opus approved d5959c6 with a finding on palette focus during text enlargement. Preserve the focused opcode across disclosure and sidebar layouts; return from its summary to the first desktop choice. The regression exercises both directions and keeps focus elsewhere when the learner is editing a line. A second test rejects a provider-driven release when the layout moves the program away from the tracked pointer. The exact-head review and Actions results are tracked in PR #55.

### Phase 7: Size the insertion marker and present Assembly in the interface language

- [x] 7.1 Review the revised Assembly presentation contract.
- [x] 7.2 Verify the temporary row-sized insertion marker and PL/EN instructions throughout the learner journey. [Browser comparison](https://github.com/zocimek/pudelkowo/pull/55#issuecomment-7495643303). The PR tracks independent signoff, CI and owner authorization for the exact head.

**Owner correction, 7 December.** Polish retains official InstaLogik naming. English presents complete English instructions and parameters while execution, draft identity, jump references, literal data and interchange remain locale independent. The baseline English Build reproduced the Polish opcode labels. The original slot measured 24 px, including idle space. Submit the revised Assembly requirement to independent specification review before implementing the localization change.

**Specification review, 7 December.** Opus requested explicit B02/P2 amendments, a reference for learners reading Polish source material and testable English examples. The revised contract and guide address the findings. The [owner decision](https://github.com/zocimek/pudelkowo/pull/55#issuecomment-7495283915) and the [spec review record](../specs/briefs/2026-12-07-assembly-laboratory-review.md) identify the change. Submit both amended specification blobs for signoff.

**Contract clarification, 7 December.** The Storybook specification passed. For the Assembly re-review, distinguish contributor glossary examples from learner-facing features, name the affected existing consumers and clarify the existing symbolic Next destination. Switching languages preserves in-flight work and its committed observation.

**Assembly and insertion verification, 7 December.** Both specification blobs passed independent Opus review. The localized editor, drag preview and execution share opcode identifiers across languages. Switching from either Storybook’s toolbar or the learner header preserves the edited draft and replay. The browser measured an active slot of 74 px beside a 78 px desktop row and 58 px beside a 58 px touch row in both locales and themes. No slot occupied space before or after release. Final source-review and CI receipts are tracked on [PR #55](https://github.com/zocimek/pudelkowo/pull/55).

**Review corrections, 7 December.** Opus identified repeated progress announcements, an early layout shift during palette pickup, numeric jump typeahead, stale account notices and a weak locale assertion. Browser and DOM regressions now cover each affected path. Before entering either a populated or empty program, the input stays at its original position. A visible insertion gap follows text enlargement along with the stacked movement controls; a release with no displayed destination cancels. See the [PR handoff](https://github.com/zocimek/pudelkowo/pull/55) for the incremental re-review, CI, final recording and current merge decision.

**Incremental verification, 7 December.** Language changes replace the localized status container for account notices and educational grading and hints. The next genuine action updates the new region. A held-pointer regression exposed a stale collision rectangle after the first slot expanded the list. Refreshing the existing dnd-kit droppable after layout kept the indicated gap available in nine repeated cross-browser runs. The PR links the independent source verdict and GitHub Actions for the submitted head.

### Phase 8: Share the assigned task across Laboratory views

- [x] 8.1 Replace the earlier side panel with the approved top disclosure and show representative authored content.
- [x] 8.2 Exercise the shared view state, responsive layout and editor gestures. The [PR handoff](https://github.com/zocimek/pudelkowo/pull/55) records visual comparisons, independent source review, CI and owner authorization for the current head.

**Owner decision, 7 December.** The top disclosure starts open on an assigned task. Closing it retains access in one action throughout Build, Execution and Results. Standalone Lab has no task panel. The previous reviewed commit ead1e26 supplies the before images. [Decision and prior review](https://github.com/zocimek/pudelkowo/pull/55#issuecomment-7496077191)

**Workspace verification, 7 December.** Assigned tasks use a shared native disclosure inside the active tabpanel. The desktop editor stays 944 px wide with the task open or closed at a 1440 px viewport. The earlier open layout measured 625 px. The 304 px palette, active case, step and draft survive toggles. The catalog includes short, extended, conditional, collapsed and standalone examples. Across 64 measured open/closed configurations the page fit its viewport. Check, build, 100% per-file coverage and the 83 guard tests passed. The PR links exact-head browser and source-review receipts.

**Reading at 200%, 7 December.** At 320 px the two Polish table headings broke inside words. Short column labels and a caption identifying the quantities preserve the mathematical context. Browser text ranges confirmed both headings fit on one line in PL and EN. In an isolated build an unnamed button added to Extended Task produced the expected button-name violation in both themes. The clean catalog and published comparisons are recorded on PR #55.

**Incremental Codex review, 7 December.** The independent reviewer found that the browser test still expected the earlier caption, matching the failure in all three CI engines. The assertion now uses the published accessible name and continues to verify the table, exact examples and standalone workspace. The focused case passed in Chromium and WebKit. The PR records the final review and full CI run.
