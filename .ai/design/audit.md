# Pudełkowo UI audit

**5 December 2026 · Approved in the independent re-review.**

The most consequential mismatch is in the **prototype playground**. On a 320 × 568 px screen, the prompt invites the learner to take one step. The boxes appear first, but keyboard focus visits the editor before the execution controls. The app itself currently offers bilingual navigation, section descriptions and recovery from an unknown route. Execution, traces and grading belong to the prototype. [Mobile measurements](evidence/measurements.json) · [Review disposition](audit-review.md)

## Coverage and evidence

Audited `main` at `824ba89` in an isolated checkout. The production build and prototype sources match the working copy. A temporary Open Mercato test-environment launcher built the app, served it on loopback and wrote the shared preview descriptor. The prototype was served separately at `/prototypes/index.html` on that preview. The [review record](audit-review.md#scope-of-the-original-audit) documents the limit on the audit scope.

| Probe | Routes and languages | Evidence |
| --- | --- | --- |
| Reflow, 320/768/1440 × 900 | App in PL and EN: playground, exercises, exercise/mineral-label, progress, unknown route. Prototype in PL: academy, pracownia, zadania, postepy. EN adds contests, creator, guide and zadanie-0. Document width matched viewport throughout. The PL geometry pass also inspected button, anchor, select, input and summary sizes. | [PL route measurements](evidence/initial-sample.json) · [EN scan results](evidence/english-scan.txt) |
| Initial Polish playgrounds, height 900 | App and prototype at 320, 768 and 1440 px, before stepping. | App [320](evidence/app-320.png) / [768](evidence/app-768.png) / [1440](evidence/app-1440.png) · Prototype [320](evidence/prototype-320.png) / [768](evidence/prototype-768.png) / [1440](evidence/prototype-1440.png) |
| Short phone, 320 × 568 | PL and EN in fresh contexts. Tab through the app's missing route and recover with Enter. Tab to Step in the initial playground, activate with Enter, inspect the first step, then try empty input. | [Missing page PL](evidence/missing-pl-320x568.png) / [EN](evidence/missing-en-320x568.png) · [Playground PL](evidence/playground-pl-320x568.png) / [EN](evidence/playground-en-320x568.png) · [After Step PL](evidence/after-step-pl-320x568.png) / [EN](evidence/after-step-en-320x568.png) |
| Desktop text inventory, 1440 × 900 | All five app and eight prototype routes listed above, separately in PL and EN, initial scroll position. | [Per-route values, fonts, Tab stops, rectangles, execution states and contrast](evidence/measurements.json) |
| Existing Playwright suite | **Two scenarios × three engines = six passes** on the shared preview. (1) Open the exercise deep link, switch to EN, visit Progress, go back and reload. (2) Deny storage writes, switch to EN, inspect the session-only status and visit Progress. Chromium, Firefox and WebKit each ran both. Production build and typecheck passed. | [Scenarios](../../tests/e2e/shell.spec.ts) · [Configuration](../../playwright.config.ts) |

**Measurement environment.** Chrome for Testing 158.0.8127.107, agent-browser 0.45.0, macOS 27.2.1 (26B131), arm64, Node 26.13.1. The revision probe uses Playwright over the agent-browser session's CDP connection, CSS viewport sizes and device scale factor 1. This is a desktop browser at phone dimensions. For reproduction, use a temporary checkout with the locked dependencies, run `npm run build`, copy `prototypes/` into the freshly built `dist/`, and run `npm run preview -- --host 127.0.0.1 --port 48261 --strictPort`. From the workspace containing the audit, run `node_modules/.bin/agent-browser --session audit-recheck open http://127.0.0.1:48261`, then `node .ai/design/evidence/measure.mjs`. The script prints a new temporary directory for each run and writes its JSON and six screenshots there. Close the session and preview afterwards. [Probe](evidence/measure.mjs)

**Evidence provenance.** The revision probe regenerates the mobile and desktop measurements and six short-phone screenshots. The authored inventory was derived from the source declarations and independently recounted. The initial PL inventory and EN scan are archived outputs of the first measurement pass. In the EN scan, “lowest” gives the minimum sampled text contrast at that width, followed by the text, foreground, background and route. An empty overflow list means none of the sampled routes exceeded the viewport width. [Source inventory](evidence/authored.json) · [Initial PL sample](evidence/initial-sample.json) · [EN scan](evidence/english-scan.txt)

## Principal findings

**Verified** identifies a source observation or a measurement under the conditions above. **Hypothesis** identifies an interpretation to test with learners. **Unverifiable** identifies a question beyond these data.

### Production app

| # | Status | Finding and location |
| --- | --- | --- |
| 1 | Verified · keyboard | On the missing route, Tab visits brand → three navigation links → PL → EN → recovery. The language switch sits above navigation. Document y positions in PL were **21 → 78 → 78 → 78 → 19 → 19 → 367**. In EN they were **21 → 78 → 78 → 126 → 19 → 19 → 415**. All seven stops had a 3 px outline. Enter on recovery opened the playground in the selected language. [Header](../../src/components/Header.tsx) · [Tab trace](evidence/measurements.json) |
| 2 | Verified · layout | All five route types use one panel with one heading, a description and four decorative letter blocks hidden from assistive technology. The unknown route adds a recovery link. At desktop the heading is 60 px and the panel radius is 24 px. [Section renderer](../../src/screens/SectionScreen.tsx) · [Desktop screenshot](evidence/app-1440.png) |
| 3 | Hypothesis · visual hierarchy | Repeating the same panel and decoration may make destinations look interchangeable, especially Progress and Exercises. This judgement about a generic pattern has no bearing on who designed it. Whether children distinguish those views is untested. [Section copy](../../src/locales/index.ts) · [Research limits](../specs/research/README.md) |
| 4 | Verified · recovery and empty states | The missing page gives an explanation and a named return action in both languages. A failed preference save produces a localized status while navigation still works. Exercises and Progress contain future-content descriptions. The shell has no learner-data request or loading interval. [App](../../src/App.tsx) · [Catalogs](../../src/locales/index.ts) · [Observed recovery](evidence/measurements.json) |

### Clickable prototype

| # | Status | Finding and location |
| --- | --- | --- |
| 5 | Verified · keyboard | At ≤800 px the grid places the monitor above the editor while sequential focus still follows editor → monitor. At 320 × 568, stop 10 was EN at y=210 in both locales. Stop 11 was the starting input at **1039 PL / 987 EN**. Step was stop **28**, back at **583 PL / 572 EN**. The first-step prompt and button are visually grouped, yet 17 editor stops intervene after EN. Enter still executed the step. [Grid rule](../../prototypes/style.css) · [PL and EN focus traces](evidence/measurements.json) |
| 6 | Verified · observing execution | The entire first instruction and box group require **778 px PL / 674 px EN** of viewport height, rounded up. Both can fit after scrolling at height 900. Neither pair fits at 568. Even using just the numeral inside A, the span to the end of row 1 is **744 / 640 px**. Partial glimpses of a row are possible. Desktop places the editor and monitor side by side. [Geometry below](#short-phone-geometry) · [Desktop](evidence/prototype-1440.png) |
| 7 | Verified · execution state | Starting with 3, Step changed A from 0 to 3, left B–D at 0, highlighted row 2 and updated the status to “Następna linia 2.” / “Next line 2.” Highlight and status agree. The current row has no programmatic current-step marker. The default monitor shows the new value and next line without identifying the line that changed A. The collapsed trace **does** connect them: “1. Wczytaj do · 1 → 2 · wejście 3 · A: 0 → 3”. Box letters, numeric values and localized status supplement color. [Monitor](../../prototypes/app.ts) · [Trace construction](../../prototypes/learning.ts) · [Recorded states](evidence/measurements.json) |
| 8 | Verified · instruction, output and recovery | The starter playground has seven menu links and 39 positive-width elements matching the geometry selector in PL. The numbered editor offers labeled instruction controls. Output preserves spaces and line breaks in a monospace block under its own heading. Empty input gave “Linia 1. Brakuje liczby. Dopisz ją do liczb na start i spróbuj ponownie.” and “Line 1. Another number is needed. Add it to the input and try again.” The filter's no-match message also suggests a next action. [Editor](../../prototypes/app.ts) · [Filter](../../prototypes/learning.ts) · [Error texts](evidence/measurements.json) |
| 9 | Hypothesis · cognitive load | Finding the requested first action among editing and execution controls may take more effort on a phone. Whether the learner understands the error and can recover unaided also needs direct observation. A single parent's account describes difficulties with the maths, the algorithm and expressing it in Assembly. It supplies no measurements of these screens. [Parent interview](../specs/research/interviews/family-contest-practice.md) |

### Across the two surfaces

| # | Status | Finding and location |
| --- | --- | --- |
| 10 | Verified · control and state contrast | Text in the measured active links is legible, but their tinted fills have only 1.15:1 and 1.14:1 contrast against the canvas. The prototype's light borders also affect buttons, selects and switches. The cue-by-cue assessment below distinguishes control identification from identifying its state. [Contrast measurements](#contrast-and-state-cues) |
| 11 | Verified · typography | Neither first-choice family was available to the probe via CSS local font lookup. Both documents reported zero registered web faces. Chrome's platform-font inspection of h1, body copy, navigation and a button reported **.SF NS** in the app and **Trebuchet MS** in the prototype for both locales. In a temporary system-ui comparison, prototype heading text widened from **224.91 to 225.44 px PL** and **238.34 to 242.86 px EN**. Row 1 stayed at the same y in that comparison. Fallback can affect measurements; the cause of any particular historical coordinate difference is undetermined. [Platform font and comparison data](evidence/measurements.json) |
| 12 | Verified · visual values in code | The shell names box colors, focus and minimum touch size. Canvas, ink, panel and shadow also contain direct literals. The prototype mixes four root color variables with dozens of direct values. Radius and spacing inventories differ substantially between the two sources. [Source inventory below](#visual-inventory) · [App CSS](../../src/styles.css) · [Prototype CSS](../../prototypes/style.css) |

**Focus-order interpretation.** In the header the groups remain understandable and operable. In the prototype, going through the entire editor before reaching the visually earlier action can disorient a sighted keyboard user following the prompt. These are observed navigation costs. Establishing a WCAG failure requires showing that the sequence impairs meaning or operation. Reading order should also preserve meaning where sequence matters. The probe did not test a screen reader. [WCAG 2.4.3 Focus Order](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html) · [1.3.2 Meaningful Sequence](https://www.w3.org/TR/WCAG22/#meaningful-sequence)

### Short-phone geometry

Document y in CSS px, rounded to the nearest pixel, fresh prototype with three instructions. The span for simultaneous viewing is the lowest bottom minus the highest top, using the unrounded rectangles. A 568 px window can show the boxes at initial scroll. In both languages the first execution control begins below that window.

| Region | PL top–bottom | EN top–bottom |
| --- | ---: | ---: |
| Boxes A–D | 494–558 | 494–558 |
| Numeral in box A | 528–549 | 528–549 |
| Execution controls as a group | 572–691 | 572–639 |
| Step | 583–627 | 572–639 |
| Starting input | 1039–1083 | 987–1031 |
| First instruction, executed by the first step | 1099–1271 | 1047–1167 |
| Second instruction, highlighted after that step | 1279–1593 | 1175–1405 |

The individual Run, Stop and Restart rectangles and the open/closed state of the trace are also recorded. [Before/after data](evidence/measurements.json)

### Contrast and state cues

Measured ratios use sRGB relative luminance. In the menus both versions change foreground and fill and set `aria-current`. Neither adds an underline, icon, different weight or “current” label to the active link. The destination heading supplies page context. On exercise detail, the app marks Exercises as the current location. PL/EN and prototype operand buttons expose `aria-pressed`. Their labels remain visible, and selection reverses foreground and background. Keyboard focus adds a separate outline. [App header](../../src/components/Header.tsx) · [Prototype controls](../../prototypes/app.ts) · [Styles](../../prototypes/style.css)

| Cue or pair | App | Prototype |
| --- | ---: | ---: |
| Current menu fill / surrounding canvas | 1.15:1 | 1.14:1 |
| Current label / current fill | 9.32:1 | 6.37:1 |
| Other menu label / canvas | 11.31:1 | 10.55:1 |
| Current / other label colors | 1.06:1 | 1.46:1 |
| Selected language label / fill and fill / white group | 10.05:1 | 7.70:1 |
| Focus outline / canvas (app) or panel (prototype) | 6.22:1 | 5.88:1 |

Prototype default **button, input and select** borders (#adbabe) measure **1.99:1** against their white interior. Run and starting input measure **1.97:1** against the adjacent panel. The sampled row select border measures **1.76:1** against its surrounding row after the empty-input attempt. The **Number/Box** group border (#b5c2c7) measures **1.83:1** inside and **1.64:1** outside. Its selected button uses white on blue (**7.70:1**). The default Step button has the same text contrast. The active instruction border against its fill is **3.84:1**. The status identifies its line in text. App hero text measures **10.31:1**, prototype panel text **11.11:1**, and output text **10.06:1**. [Measured pairs](evidence/measurements.json) · [Prototype stylesheet](../../prototypes/style.css)

After the empty-input error, the unfocused starting field retains its localized label and shows the placeholder “3 8”. These identify the expected content. The border against the panel (1.97:1) falls below 3:1 as a cue to the editable area. Whether learners can reliably recognize the field from the remaining cues remains an open learner-research question. [Starting input markup](../../prototypes/app.ts#L190) Button text, select arrows, grouping and surrounding context can also identify controls. For current navigation, strong text contrast establishes readability; it does not establish that the current state is visually distinguishable. Semantic attributes help assistive technology convey selection. WCAG AA thresholds are 4.5:1 for normal text, 3:1 for large text and 3:1 for required non-text cues against adjacent colors. The comparisons between two label colors are descriptive. A full conformance verdict would require assessing each cue in context. [WCAG text contrast](https://www.w3.org/TR/WCAG22/#contrast-minimum) · [W3C guidance on non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)

### Visual inventory

**Visible desktop text.** Counts are unions across initial 1440 × 900 viewports, measured separately in each language. The probe counts text ranges intersecting the viewport and visible native field values, including decorative letters and marks. It excludes closed option lists, offscreen text and generated content. Colors are text foregrounds. A formatted route-by-route result is available for checking individual screens. [Desktop data](evidence/measurements.json)

| 1440 px metric | App PL / EN | Prototype PL / EN |
| --- | ---: | ---: |
| Distinct visible text colors | 3 / 3 | 6 / 6 |
| Distinct visible text sizes | 5 / 5 | 10 / 10 |

App text sizes were 16, 18, 24, 26.4 and 60 px. Prototype sizes were 14, 14.1667, 16, 17, 18, 20, 25, 30, 48 and 56 px.

**Authored source values.** Counted production CSS and JSX utilities and the prototype stylesheet, including responsive rules and pseudo-elements. Radius counts use distinct dimension values across corners. Spacing means margin, padding and gap, including numeric stops inside clamps. A unique numeric length is counted once, independently of frequency. The app's Tailwind lengths are resolved at 16 px/rem. Borders, shadows, offsets, control dimensions and inferred browser defaults are outside the spacing denominator. [Exact values and declarations](evidence/authored.json)

| Source metric | App | Prototype |
| --- | --- | --- |
| Radius values | **3**: 8, 12, 24 px | **8**: 0, 10, 12, 14, 15, 20, 26 px and 50% |
| Fixed spacing values | **9**: 2, 4, 8, 12, 16, 28, 32, 48, 56 px | **19**: 0, 2, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 48 px |
| Distinct fixed values off the 4 px grid | **1 of 9**: 2 px | **10 of 19**: 2, 5, 6, 7, 9, 10, 14, 18, 22, 26 px |
| Other spacing | auto | auto, 2.4vw and 4vw. The fluid terms depend on viewport width. |
| Direct color literals outside token declarations | **4**: #233750, #faf7ef, #e6edfb, #0001 | **36** including white, transparent and shadow colors. The count across all declarations is **39**. #354da1 occurs both in the root palette and directly on selected switches. |

The app additionally uses four hex values inside its theme and six distinct named Tailwind palette endpoints. The prototype uses 37 distinct hex literals plus white and transparent across the stylesheet. An off-grid value indicates a candidate for design review; it does not itself constitute a defect. [Theme](../../src/styles.css) · [Header utilities](../../src/components/Header.tsx) · [Panel](../../src/screens/SectionScreen.tsx) · [Prototype stylesheet](../../prototypes/style.css)

**Other observations and limits.** The original computed-style inventory across the three widths and the five app/eight prototype PL routes found respectively **12/33 colors, 6/14 sizes, 4/8 top-left radii and 11/30 spacings**. It counted positive-width elements, including defaults and resolved auto margins. The 208 px desktop shell margin illustrates why those figures serve a different purpose from the source inventory. In the PL geometry sample all measured target dimensions rounded to at least 24 × 24 CSS px. The brand link is 40 px high and the main app controls specify a 44 px minimum. Physical touch comfort, actual assistive-technology speech, children's interpretation of the next line, and independent error recovery remain **unverifiable** here. [Initial data](evidence/initial-sample.json) · [Touch target criterion](https://www.w3.org/TR/WCAG22/#target-size-minimum)

## Five proposed decisions for owner review

1. **Make the narrow-screen keyboard path follow the task.** Test both header groups and the editor/monitor sequence in PL and EN. A learner following the Step prompt should reach it without first tabbing through the whole program. Evidence: findings 1 and 5.
2. **Test a short-phone layout that keeps the instruction and its effect in view.** Use 320 × 568 and ask a learner to predict A, take one step and point to the change. Use both locales because the wrapping differs. Evidence: finding 6.
3. **Expose the next instruction programmatically and connect a visible change to the instruction that caused it.** Preserve the distinction already present in the trace: row 1 changed A, row 2 is next. Test a non-color cue at the row and a discoverable link to the delta. The presentation remains open. Evidence: finding 7.
4. **Preserve the existing recovery pattern in both languages.** The missing page names a way back; the input error identifies the line and gives a next action. Keep those observable properties as examples for future messages. Independent comprehension remains a research question. Evidence: findings 4, 8 and 9.
5. **Agree on shared visual roles before selecting values.** Start with text, surfaces, focus, selection, boundaries and box identity. Use the source inventory and contrast measurements to decide where roles can be shared and where the meaning differs. Evidence: findings 10–12.

**Review outcome.** The independent re-review approved the audit. The five proposals above preserve its historical recommendations. The [reference contract](references.md) records the subsequent owner decisions. [Re-review record](audit-review.md#re-review-of-the-revised-audit)
