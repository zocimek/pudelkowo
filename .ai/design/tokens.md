# Pudełkowo design tokens

**Current direction, approved 7 December 2026.** Orbita uses neutral work surfaces, indigo product accents and local Atkinson Hyperlegible Next and Mono. Its approved compact editor density is recorded below. The color tables and measured contrast pairs describe the shipped Cream and Sea Teal catalog from 5 December. Phase B replaces those values and verifies the new pairs during migration. [Gate A decision](v2/README.md#approved-at-gate-a) · [Educational rationale](references.md#why-orbita-uses-restrained-color)

## Evidence and scope

The app already named its four box fills, focus color and 44 px touch minimum. Its light canvas, ink and focus values survive the comparison. The prototype demonstrates labeled memory boxes and distinct instruction states. Its 1.97:1 empty-input boundary, decorative shadows and extensive spacing inventory did not justify adoption as defaults. The audit counted 9 fixed app spacings and 19 prototype spacings, including 1 and 10 off-grid values respectively. Source references below use the approved B/P decisions and F audit finding numbers. [Audit](audit.md) · [Authored values](evidence/authored.json) · [App styles](../../src/styles.css) · [Prototype styles](../../prototypes/style.css)

The [visual comparison](evidence/visual-comparison.pdf) shows the same Learning and Lab examples in all three directions. Pages 5–6 show C in both themes, page 7 shows glyph and whitespace specimens, and pages 12–13 show C's palette and contrast pairs. The sample exercise and program illustrate screen behavior.

## Layer 1 · Raw palette and scales

Names in grouped rows map to values in the same order. Palette entries use the prefix `palette.`. Distances are CSS px at a 16 px root. Implement type sizes and line heights in relative units to preserve resizing.

| Token | Layer | Value | Origin | Use for | Avoid for |
| --- | --- | --- | --- | --- | --- |
| cream, navy, paper, slate | Raw | #FAF7EF, #141B2A, #FFFEFA, #202A3A | C, existing light surfaces | Canvas and panel aliases | Direct component styling |
| ink, chalk, graphite, mist | Raw | #233750, #F3F2EB, #47576B, #C2CBD8 | C, B04/B06 | Text and executed-state aliases | Success or error |
| teal, seafoam, white, deepTeal | Raw | #005E66, #83DCE1, #FFFFFF, #102C30 | C, owner | Action, action label and next instruction | Default panel fills |
| steel, silver, umber, apricot | Raw | #617084, #A8B5C7, #964509, #FFC17D | C, F10, existing light focus | Control boundary and focus aliases | Feedback or box identity |
| green, mint, ochre, gold, brick, rose | Raw | #176044, #88DCAA, #785000, #FFD074, #982F38, #FFA1A6 | B04/B07 | Success, warning and error aliases | Memory box identity |
| periwinkle, denim, ice, fjord, lilac, plum, pearl, stone | Raw | #E1E8FA, #303F61, #D7E9F4, #294352, #E8E0F3, #413854, #E2E5EB, #384150 | C, B02/B04 | Box fill aliases A–D | Correctness or severity |
| space | Raw | 0, 4, 8, 12, 16, 24, 32, 48 px | P1, F12 | Layout and touch roles | Shrinking action targets |
| radius, stroke | Raw | Radii 0, 8, 12 px; strokes 1, 3 px | P1, F10/F12 | Shape, focus and control roles | Distinguishing correctness |
| font.sans, font.mono | Raw | Atkinson Hyperlegible Next, Atkinson Hyperlegible Mono; local variable WOFF2 Latin and Latin Extended | T1, B02/B06, F11 | Named text roles with local system fallback | Runtime CDN dependency |
| type.size, type.leading, type.weight | Raw | Sizes 16, 18, 24, 32 px; line heights 24, 28, 32, 40 px; weights 400, 650, 700 | Owner-approved hierarchy, T1 specimens | Assembling named type roles | Separate type systems for Learning and Lab |
| duration, icon.size, icon.stroke | Raw | Durations 0, 120 ms; icon 20 px, stroke 2 px | B03/B05–B07 | Control feedback and Lucide icons | Interpreter timing or target size |

## Layer 2 · Semantic roles

Color pairs give the light alias first and the dark alias second. Typography triples give size / line height / weight. Use the role that conveys the meaning even when another role currently resolves to the same value.

| Token | Layer | Value | Origin | Use for | Avoid for |
| --- | --- | --- | --- | --- | --- |
| surface.canvas | Semantic | cream / navy | C, B01 | Page surround | Selection |
| surface.panel | Semantic | paper / slate | C, P1 | Exercise, editor, field, feedback surface | Error emphasis |
| text.primary | Semantic | ink / chalk | B02/B06 | Prompts, labels, output and box values | Primary action label |
| text.secondary | Semantic | graphite / mist | B01/B06 | Supporting context on canvas or panel | De-emphasizing an important error |
| action.primary | Semantic | teal / seafoam | C, B01/B05 | Main action fill, e.g. Step or Check | Signaling a correct answer |
| text.onAction | Semantic | white / deepTeal | B04 | Text and icon on action.primary | Body text on panels |
| border.control | Semantic | steel / silver | B04, F10 | Field, control and box boundaries | Sole focus cue |
| focus.ring | Semantic | umber / apricot | B05, F1/F5 | Keyboard focus separated from the control by a canvas or panel gap | Selection, error or program counter |
| feedback.success | Semantic | green / mint | B07/B08 | Named or symbol-labeled confirmation on a panel | Box identity or streak rewards |
| feedback.warning | Semantic | ochre / gold | B04/B07 | Caution with an explanation on a panel | Routine hints |
| feedback.error | Semantic | brick / rose | B07 | Error with location and recovery on a panel | Penalizing retries |
| box.A, box.B, box.C, box.D | Semantic | A periwinkle / denim; B ice / fjord; C lilac / plum; D pearl / stone | B02/B04 | Corresponding box surface with its visible letter and number | Feedback, execution order |
| execution.executed | Semantic | graphite / mist | B03/P2 | Last executed instruction label and marker on a panel | Next instruction |
| execution.next | Semantic | teal / seafoam | B03/P2 | Next instruction label and marker on a panel | Attributing the previous step's effect |
| type.title, type.section | Semantic | Next 32/40/700; Next 24/32/700 | B01/B06 | Main question or screen title; section heading | Input and output data |
| type.body, type.label | Semantic | Next 18/28/400; Next 16/24/650 | B06/B07 | Prompt and explanation; control or action label | Space-aligned numeric columns |
| type.code, type.boxValue | Semantic | Mono 16/24/400; Mono 24/32/650 | B02/B03/B06 | Instructions and output; the value inside a box | Long exercise prose |
| layout.learning | Semantic | 24 px | B01/P1 | Gap between related parts of one activity, such as a prompt and its answer area | Boundary between independent learning activities |
| layout.learningSection | Semantic | 32 px | B01/P1 | Separation between distinct learning sections or activities | Prompt-to-answer gap within one activity |
| layout.labGroup | Semantic | 8 px | B05/P1 | Gap between sibling controls or boxes in the same group | Separation between subgroups |
| layout.labSubgroup | Semantic | 12 px | B05/P1 | Gap between related subgroups within one region, such as the box group and its step summary | Gap between sibling controls |
| layout.labSection | Semantic | 16 px | B05/P1 | Gap between sections of one workspace region, such as input and output in the monitor | Boundary between editor and monitor |
| layout.labRegion | Semantic | 24 px | B05/P1 | Gap between distinct Lab regions, such as editor and monitor | Interior control spacing |
| shape.row, shape.control, shape.group | Semantic | 0, 8, 12 px respectively | P1, F12 | Instruction row, control, group | Success or error cues |
| control.targetMin, control.borderWidth | Semantic | 48 × 48 CSS px minimum, 1 px boundary | B04/B05 | Ordinary navigation, form fields, disclosures, Step, Run, Check and other controls outside the compact row actions | Sizing the icon glyph |
| focus.width, focus.offset | Semantic | 3 px, 3 px | B05 | Visible separated keyboard outline | Decorative panel borders |
| depth.surface | Semantic | Flat, no shadow | B01, owner | Ordinary reading and working surfaces | Conveying execution state |
| icon.control | Semantic | Lucide, local 20 px icon with 2 px stroke | B05–B07 | Reinforcing named actions, including Step, Stop and Reset | Replacing their visible action labels |
| motion.feedback, motion.reduced | Semantic | 120 ms; 0 ms under prefers-reduced-motion | B03/B07/P2 | Optional control-state transition | Delaying state, output or error feedback |

Lucide assets can be shipped locally with their applicable notices. The icon size is independent of the touch target. [Lucide license and Feather attribution](https://lucide.dev/license)

## Layer 3 · Component tokens

The instruction row distinguishes its last and next instructions and groups compact editing actions within the program.

| Token | Layer | Value | Origin | Use for | Avoid for |
| --- | --- | --- | --- | --- | --- |
| control.editorTargetMin | Component | 24 × 24 CSS px minimum on a fine-only pointer, 48 × 48 otherwise | Gate A, 7 December 2026 | Selection, movement, removal and inline operands inside an editable Assembly row | Navigation, account forms and execution actions |
| icon.editor | Component | 16 px from the existing scale, within the accepted 12–16 px glyph range | Gate A, 7 December 2026 | Row tool glyphs inside their separate target | Sizing the hit area or operand text |
| instructionRow.executedMarker | Component | 3 px double inline-start rule in execution.executed | B03/P2, F7 | Executed row with its visible executed label | Editor selection |
| instructionRow.nextMarker | Component | 3 px solid inline-start rule in execution.next | B03/P2, F7 | Next row with visible next label and programmatic current-step indication | Keyboard focus |

Mark the editor region with `data-assembly-editor`. Apply `--control-editor-target-min` to **both** minimum dimensions of each row action and `--icon-editor` to its glyph. The tighter target applies only when the primary pointer is fine and no coarse pointer is available. A touchscreen laptop with a mouse keeps the 48 px target. Keep the whole target clickable, preserve visible focus, and reflow tools before adjacent targets overlap. Provide named move buttons for keyboard and tap input. Verify the actual hit rectangles on each input configuration. [Gate A comparison](v2/README.md)

## Contrast contract

Ratios use WCAG relative luminance in sRGB for opaque colors, rounded here to two decimals after comparison. Entries inside a cell follow the listed background order. The thresholds are 4.5:1 for normal text and 3:1 for large text and required non-text cues. All planned text pairs meet the normal-text threshold. Focus borders the gap on canvas or panel. New pairings need their own measurement. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

| Role on background | Light ratio | Dark ratio | Minimum |
| --- | --- | --- | --- |
| Primary text on canvas / panel | 11.31 / 12.00 | 15.34 / 12.87 | 4.5 |
| Primary text on A / B / C / D | 9.88 / 9.72 / 9.45 / 9.60 | 9.31 / 9.27 / 9.75 / 9.17 | 4.5 |
| Secondary text on canvas / panel | 6.90 / 7.32 | 10.52 / 8.82 | 4.5 |
| Action fill on canvas / panel | 7.02 / 7.45 | 10.89 / 9.14 | 3 |
| Action label on action fill | 7.52 | 9.33 | 4.5 |
| Boundary on canvas / panel | 4.72 / 5.00 | 8.28 / 6.95 | 3 |
| Boundary on A / B / C / D | 4.12 / 4.05 / 3.94 / 4.00 | 5.03 / 5.00 / 5.26 / 4.95 | 3 |
| Focus on canvas / panel | 6.22 / 6.60 | 10.80 / 9.06 | 3 |
| Success / warning / error on panel | 7.45 / 7.06 / 7.44 | 8.85 / 9.99 / 7.50 | 4.5 |
| Executed / next label on panel | 7.32 / 7.45 | 8.82 / 9.14 | 4.5 |

## Font delivery and rendering checks

Use local variable upright WOFF2 files with local system sans, monospace and mathematical fallbacks. Include the copyright notices and SIL OFL 1.1 licenses with shipped fonts. In Fontsource 5.3.0 the measured Next Latin / Latin Extended files were 33,996 / 19,092 bytes, and Mono 17,752 / 10,740 bytes. Both families and both subsets total **81,580 bytes (79.7 KiB)** before HTTP headers. The subsets cover all Polish letters and the basic arithmetic operators shown in the learning sample. [Next license](https://github.com/google/fonts/blob/main/ofl/atkinsonhyperlegiblenext/OFL.txt) · [Mono license](https://github.com/google/fonts/blob/main/ofl/atkinsonhyperlegiblemono/OFL.txt)

- Chromium 159 on macOS rendered the Polish specimen in Next and the arithmetic specimen in Mono. Raster comparisons found distinct glyph shapes for 0/O, 1/l/I, 5/S and 8/B in both families. Learner recognition still requires observation.
- The two subsets omit ≤, ≥, ≠, √ and →. In the mathematical specimen Chrome used the local .SF NS fallback for those five glyphs. Verify fallback and line wrapping on the other supported platforms.
- At a 320 CSS px sample width the two-column memory layout allowed 125 px for a number. The seven-character value `-999999` occupied 106.19 px on one line. Preserve the ASCII sign in program output and the mathematical minus in authored expressions.
- The preformatted output specimen retained leading, repeated and trailing spaces, a blank line and its final newline. The probe checked the exact string and the rendered whitespace mode. These are specimen checks; component keyboard, touch and assistive-technology journeys still require testing at implementation.

## Decisions expressed through behavior

| Source | Component or product contract |
| --- | --- |
| B01, P1 | One dominant learning problem, optional hints and free choice of exercise. Learning and Lab are task-specific layouts of one design system with no mode switch. |
| B02 | Preserve official Polish instruction names, distinct program/input/output roles, visible box letters and complete numeric values. Reflow boxes before a seven-character value would clip. |
| B03, P2 | Show the last executed instruction, its actual effect and the next instruction in the default view. Derive the localized explanation deterministically from the execution state. A jump can change the next line without changing a box. A full trace may be available on demand. |
| B04, B05 | Keep focus visible and follow the task in DOM and Tab order. A border or underline can reinforce hover or press. Use labels and a non-color cue for selected, executed, next and error states. |
| B06 | Support PL/EN text, fallback fonts and long labels. Preserve significant whitespace in program output. |
| B07, B08 | Locate errors and offer correction and retry. Keep personal progress and achievements private and subordinate to feedback. |
| P3 | Paper-based reasoning remains a research candidate. Observe how families represent steps, calculations and changes before translating the practice into a UI. |

**MemoryBox appearance.** The owner selected the subtly raised option on 2026-12-06. Use the existing 3 px stroke and control boundary on its lower and trailing edges. Keep A–D and their complete values visible. At 320 × 568 prefer two columns at the normal box-value size and allow a single column as text grows. [Matched comparison](https://github.com/zocimek/pudelkowo/pull/16#issuecomment-7454011058)
