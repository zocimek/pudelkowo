# AlgoLab design tokens

Orbita uses local Atkinson type, neutral learning and working surfaces, and indigo for an action or a named state. Use the same roles for both languages. These are product decisions. Classroom evidence and the questions for future pupil observation are recorded separately. [Gate A](v2/README.md#approved-at-gate-a) · [Research and B01–B08/P1–P3](references.md)

## Raw palette and scales

Use the raw layer inside the token sheet. Component styles consume a role. The inventory includes 24 UI colors and two pigments for the counted pieces in the educational illustration. Its light and dark surfaces share a few pigments by design. [Declarations](../../src/design-system/styles/tokens.css) · [Exact inventory and scoped overrides](../../tools/token-guard/contract.json)

`frost` #f4f6fb, `navy` #171b28, `white` #ffffff, `slate` #212738, `charcoal` #282e40, `periwinkle` #eceaff, `plum` #35314e, `ink` #1d233a, `chalk` #eff2fc, `graphite` #525d73, `mist` #b3bdd3, `indigo` #5144b9, `lilac` #b8adff, `deep-indigo` #221b48, `pewter` #cbd1df, `gunmetal` #485267, `steel` #617084, `silver` #a8b5c7, `green` #22674d, `mint` #96dbb4, `bronze` #87570a, `honey` #f7ce8c, `brick` #982f38, `rose` #ffa1a6, `gold` #ffd074, `ochre` #785000

| Raw scale | Values at a 16 px root |
| --- | --- |
| Space | 0, 4, 8, 12, 16, 24, 32, 48 px |
| Radius and stroke | Radii 0, 8, 12 px. Strokes 1, 2, 3 px |
| Type | Sizes 14, 16, 18, 24, 32, 48 px and leading 20, 24, 28, 32, 40, 52 px in rem. Weights 400, 650, 700. Display tracking −0.025em |
| Motion and icon | Durations 0, 120 ms. Ordinary icon size 20 px, stroke 2 px |

## Semantic and component roles

The names below correspond to CSS properties with a leading `--`. Choose the role for its meaning even when two roles resolve to the same pigment.

| Paint roles | Light / dark raw | Use |
| --- | --- | --- |
| `surface-canvas`, `surface-panel`, `surface-subtle`, `surface-selected` | frost/navy, white/slate, frost/charcoal, periwinkle/plum | Page, primary content, inset example or disabled field, and a named selection or change respectively |
| `text-primary`, `text-secondary` | ink/chalk, graphite/mist | Main text, values and exact I/O. Use secondary for supporting content and routine save labels |
| `surface-scrim` | 80% canvas mixed with transparency | Backdrop behind a modal confirmation. The dialog keeps its own opaque panel, text and focus surfaces. |
| `action-primary`, `text-on-action`, `focus-ring` | indigo/lilac, white/deep-indigo, indigo/lilac | Primary fill and outer perimeter use the same pigment. Use a distinct selected surface and the appropriate programmatic state. Keep focus outside a neutral gap |
| `border-control`, `border-divider` | steel/silver, pewter/gunmetal | Use control ink for fields, required boundaries, tray contours and box relief. Use a divider for decorative grouping |
| `feedback-success`, `feedback-warning`, `feedback-error` | green/mint, bronze/honey, brick/rose | Attach a named outcome, recoverable warning, or location and correction. Preserve the verdict's source |
| `execution-executed`, `execution-next` | graphite/mist, indigo/lilac | Last executed instruction and next destination. The component roles `instruction-row-executed-marker` and `instruction-row-next-marker` draw a double 3 px start rule and a solid 3 px end rule. One row can carry both |
| `box-a` through `box-d` | all frost/charcoal | Neutral box fill. Existing Tailwind `bg-memory-a` through `bg-memory-d` continue to paint the background |
| `memory-box-mark-a/b/c/d` | green/mint, indigo/lilac, bronze/honey, graphite/mist | Color the corresponding letter. Keep numeric values primary. Pair a changed fill with an accent edge, previous/current values and explanatory text |
| `instruction-row-input/arithmetic/output` | green/mint, indigo/lilac, bronze/honey | Short named instruction families. Preserve official Assembly verbs in PL and EN. Use primary ink and the explicit destination for jumps/conditions |
| `counting-tray-piece` | gold/ochre | Local counted geometry only. Contours use control ink. The three tray planes use panel, subtle and selected. Decorative grid lines use divider ink |

| Type role | Size / leading / weight | Placement |
| --- | --- | --- |
| `type-title` | 32/40/700, 48/52/700 above 47rem | Main learning question or page title. Pair with `type-title-tracking` |
| `type-section`, `type-subheading` | 24/32/700, 18/24/700 | Content section, then local panel or group |
| `type-body`, `type-interface`, `type-label`, `type-meta` | 18/28/400, 16/24/400, 16/24/650, 14/20/400 | Reading, brief UI copy, action label, secondary metadata. Use `type-emphasis-weight` for emphasis within the same recipe |
| `type-code`, `type-box-value` | Mono 16/24/400, 24/32/650 | Assembly/data/exact output and full box values |

| Layout, shape or motion | Contract |
| --- | --- |
| `layout-learning`, `layout-learning-section` | 24 px within one learning activity, 32 px between activities |
| `layout-lab-group/subgroup/section/region` | 8 px between sibling controls, 12 between subgroups, 16 between sections inside a workspace region, 24 between regions |
| `layout-inline`, `inset-control`, `inset-panel` | 4 px between an operand and verb or an icon and label, 8 px control padding, 16 px ordinary panel inset |
| `shape-row/control/group`, `depth-surface` | Use the flat role for plain lists, the 8 px control radius for editable instruction rows and the 12 px group radius for panels. Ordinary surfaces cast no shadow. A MemoryBox has three projected faces with 1 px outlines. A changed value has a 3 px front contour through `memory-box-relief-width` and visible previous-value text |
| `control-target-min`, `control-border-width`, `focus-width`, `focus-offset` | Ordinary controls minimum 48 × 48 px, boundary 1 px, separate keyboard outline 3 px with a 3 px offset |
| `control-editor-target-min`, `icon-editor` | Only inline operands and individually named row actions inside `[data-assembly-editor]` may use 24 × 24 px when the primary pointer is fine and no coarse pointer is available. Touch, hybrids and unknown capabilities keep 48 × 48. Glyph 16 px. Give each control its own actual hit area and reflow at enlarged text |
| `icon-control-size`, `icon-control-stroke` | Ordinary icons 20 px with a 2 px stroke. Give icon-only buttons a localized name. Keep the existing local icon notices |
| `motion-feedback`, `motion-reduced` | Optional feedback 120 ms, reduced to 0 ms under prefers-reduced-motion. Execution pace is an independent learner choice |

## Contrast and state

The browser contract compares actual foregrounds, outlines and adjacent fills with the approved hex values in each theme. Minimum 4.5:1 for normal text and 3:1 for required graphical cues. Ratios below are rounded after comparison. Include explicit labels, shapes, edge placement, keyboard focus and semantic state in the consuming control. Add a measurement when a component introduces a new adjacent color. [Browser test](../../tests/storybook/foundations.spec.ts) · [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

| Consumer groups (same swatch, preserve separate meanings) | Foreground role | Background order | Light / dark, by background |
| --- | --- | --- | --- |
| Body, prose, exact I/O, box value, errors’ explanatory text | text.primary | canvas, panel, subtle, selected | 14.35 / 15.34 · 15.51 / 13.30 · 14.35 / 12.07 · 13.13 / 11.04 |
| Supporting, saving, saved locally, syncing, unexecuted, disabled | text.secondary | canvas, panel, subtle, selected | 6.12 / 9.10 · 6.62 / 7.89 · 6.12 / 7.16 · 5.61 / 6.55 |
| Active link, selected or changed boundary, Step foreground off primary, focus with separate gap | action.primary | canvas, panel, subtle, selected | 6.75 / 8.55 · 7.30 / 7.41 · 6.75 / 6.73 · 6.18 / 6.15 |
| Step, Run, Check, Retry main-button text/icon | text.onAction | action.primary | 7.30 / 7.93 |
| Control edge, field, box outline and relief | border.control | canvas, panel, subtle, selected | 4.67 / 8.25 · 5.05 / 7.15 · 4.67 / 6.49 · 4.27 / 5.94 |
| Local pass, server acknowledgement, correct prediction, read label and A letter | feedback.success | panel, subtle, selected | 6.74 / 9.27 · 6.23 / 8.42 · 5.71 / 7.70 |
| Offline, memory-only, reauthenticate, conflict, stale, interrupted, limit, output label and C letter | feedback.warning | panel, subtle, selected | 6.18 / 10.03 · 5.72 / 9.11 · 5.23 / 8.33 |
| Save failure, access denied, invalid operand, wrong check, runtime failure | feedback.error | panel, subtle, selected | 7.50 / 7.72 · 6.94 / 7.01 · 6.35 / 6.41 |
| Last executed label and D letter | execution.executed | panel, subtle, selected | 6.62 / 7.89 · 6.12 / 7.16 · 5.61 / 6.55 |
| Next instruction, arithmetic label and B letter | execution.next | panel, subtle, selected | 7.30 / 7.41 · 6.75 / 6.73 · 6.18 / 6.15 |
| Tray outline/counter rim | art.edge | top, side, floor, piece | 5.05 / 7.15 · 4.67 / 6.49 · 4.27 / 5.94 · 3.49 / 3.43 |

Disabled controls use readable secondary text on a quiet surface and expose their disabled state. Explain an unavailable action when its cause is unclear. Use an opaque tint for current navigation and tabs, a check mark for the selected option, and an independent focus ring. Reserve underlining for links embedded in prose. Exact whitespace, case outcome and the last actual effect stay visible independently of color.

For D09, use secondary ink and distinct text for saving, saved locally and syncing. Reserve success for a genuine server acknowledgement. Offline, memory-only work, expired authentication and conflicts use warning. A save error or access denial uses error and offers a relevant recovery action. Identify any fixture representing server state. [D09](../specs/research/decisions/D09-local-first-autosave.md)

## Font delivery and rendering checks

Use local variable upright WOFF2 files with local system sans, monospace and mathematical fallbacks. Include the copyright notices and SIL OFL 1.1 licenses with shipped fonts. In Fontsource 5.3.0 the measured Next Latin / Latin Extended files were 33,996 / 19,092 bytes, and Mono 17,752 / 10,740 bytes. Both families and both subsets total **81,580 bytes (79.7 KiB)** before HTTP headers. The subsets cover all Polish letters and the basic arithmetic operators shown in the learning sample. [Next license](https://github.com/google/fonts/blob/main/ofl/atkinsonhyperlegiblenext/OFL.txt) · [Mono license](https://github.com/google/fonts/blob/main/ofl/atkinsonhyperlegiblemono/OFL.txt)

- Chromium 159 on macOS rendered the Polish specimen in Next and the arithmetic specimen in Mono. Raster comparisons found distinct glyph shapes for 0/O, 1/l/I, 5/S and 8/B in both families. Learner recognition still requires observation.
- The two subsets omit ≤, ≥, ≠, √ and →. In the mathematical specimen Chrome used the local .SF NS fallback for those five glyphs. Verify fallback and line wrapping on the other supported platforms.
- At a 320 CSS px sample width the two-column memory layout allowed 125 px for a number. The seven-character value `-999999` occupied 106.19 px on one line. Preserve the ASCII sign in program output and the mathematical minus in authored expressions.
- The preformatted output specimen retained leading, repeated and trailing spaces, a blank line and its final newline. The probe checked the exact string and the rendered whitespace mode. These are specimen checks; component keyboard, touch and assistive-technology journeys still require testing at implementation.
