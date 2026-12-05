# UI audit review record

**Incoming verdict: changes requested.** The owner accepted the direction of all ten findings. The reviewer compared six screenshots with source, recalculated contrast and measured the prototype in Chromium at two phone heights plus tablet and desktop widths. The reviewer inspected production source without running the app. The revision reproduced the app and prototype journeys on the isolated production preview. The subsequent verdict is recorded below.

| Review finding | Change and verification |
| --- | --- |
| 1. Playground keyboard order | Finding 5 records actual Tab stops 10, 11 and 28 in both languages, CSS order, keyboard activation and the link to the learner's task. [Trace](evidence/measurements.json) |
| 2. Recovery decision | Decision 4 preserves a working pattern. Findings 4 and 8 give PL/EN examples; finding 9 isolates the learner-comprehension hypothesis. [States](evidence/measurements.json) |
| 3. Short phone | Finding 6 and the geometry table compare the full row/box span with both 568 and 900 px. The observed impossibility applies to the short viewport. [Before/after rectangles](evidence/measurements.json) |
| 4. Execution semantics | Finding 7 and decision 3 record agreement between next-row highlight and status, the absent row marker, and the explicit causal link in the collapsed trace. [Monitor](../../prototypes/app.ts) · [Trace](../../prototypes/learning.ts) |
| 5. Aesthetic inference | Finding 2 inventories the shared structure and sizes. Finding 3 identifies the possible effect on learners as a hypothesis. [Renderer](../../src/screens/SectionScreen.tsx) |
| 6. Fonts | Recorded browser, OS, locale, availability probes, glyph-level platform-font results and a controlled system-ui comparison. See finding 11. [Data](evidence/measurements.json) |
| 7. Reproducibility | Added route/language matrix, six phone screenshots, original inventory values, authored inventory, revised probe and machine-readable data. The original Stage A self-summary of its first peer check is superseded by this review record. [Audit and evidence index](audit.md#coverage-and-evidence) |
| 8. More control borders | Added Run, input, row select and operand switch measurements on inner and adjacent outer surfaces. Control identification, focus and selection are discussed separately. [Contrast](audit.md#contrast-and-state-cues) |
| 9. Active menu cue | Measured current fill, current and adjacent labels, and selected language controls. Accounted for headings, semantic current/pressed states and available visual cues. [Pairs](evidence/measurements.json) |
| 10. Focus scope and WCAG | Labeled both locale traces and examined whether order preserves operation and meaning. The report makes no automatic failure claim. The automated test count is expanded to two scenarios across three engines. [Focus criteria and routes](audit.md) |

The reusable check for future audits is to capture a short viewport, tab to the advertised action in both languages, and distinguish an absent cue from one available in a collapsed region. Keep authored values and viewport-visible text counts separate from aggregate computed values.

## Re-review of the revised audit

**Reviewer verdict supplied in this session: “approve. All ten findings from the first review are fixed.”** The reviewer independently checked the bilingual Tab sequence, phone geometry, first-step trace, errors, contrast, desktop text and authored values, fonts and Playwright scenario descriptions. They confirmed the five proposals follow from the revised findings. Their read-only checks used temporary scripts and made no repository edits. [Measured states](evidence/measurements.json) · [Source values](evidence/authored.json)

| Non-blocking point | Disposition |
| --- | --- |
| Evidence overwrite | Each probe run now prints its own temporary directory for JSON and screenshots. |
| Three historical evidence files | The audit identifies the hand-derived source inventory and the archived initial measurements, and defines the “lowest” column. |
| Earlier verification claim | This supplied re-review replaces the unlinked verification summary. |
| Empty starting input | The audit records the insufficient border contrast, the visible label and placeholder, and the recognition question then deferred to Stage B. |
| Finder metadata | The existing repository ignore rule covers the audit folder's .DS_Store. |

## Scope of the original audit

The audit originated in lesson 6 of AI Tech Leaders. The reviewer used the owner-supplied criteria for detecting generic visual design. The original course prompt was unavailable in the repository and public search, so coverage of any additional wording remains unverified.
