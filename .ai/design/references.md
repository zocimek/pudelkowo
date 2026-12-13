# AlgoLab design references and decisions

**Product Owner approved B01–B08 and resolved P1–P3.** This contract guides future screens for learners from early primary school through eighth grade and for parents learning alongside them. D08 establishes AlgoLab as the working name. Final logo and marketing identity are outside this scope.

## Character

**Clear, calm, modern, friendly and encouraging of experimentation.** Bring contemporary education and an algorithms lab together. A learner reading an exercise can identify the question. A learner stepping a program can explain the change. Use direct language that younger learners can act on and older learners can take seriously.

**Anti-character:** infantile, loud, corporate, cluttered or pressuring. Avoid decorative competition for attention, unexplained technical shorthand and rewards that interrupt a learner's attempt.

## Why Orbita uses restrained color

The owner selected Orbita’s neutral working surfaces and indigo action accent. The research supports directing attention to a relevant relationship. It leaves the choice of hue, exact palette and light or dark theme to design and accessibility testing. No universal learning palette follows from these studies. [Compared directions](v2/README.md)

| Research finding and limit | Application in AlgoLab |
| --- | --- |
| Eight- and nine-year-olds performed worse on cognitive tasks with a red surround than with gray. The experiment tested broad exposure. A small error marker serves a different purpose. [Brooker and Franklin](https://doi.org/10.1111/bjep.12101) | Keep the workspace neutral. Mark an invalid operand locally and give a correction beside it. |
| During six science lessons in a laboratory classroom, kindergarten children were more distracted and learned less with heavily decorated walls. The setting and age limit transfer to a self-paced editor. [Fisher et al.](https://doi.org/10.1177/0956797614533801) | Apply **coherence**. Keep the diagram that explains the question and remove unrelated rewards or decoration from the work area. |
| Across 27 multimedia studies, cues linking text and pictures helped learning, particularly with little prior knowledge. The result concerns correspondence cues across media. [Richter et al.](https://doi.org/10.1016/j.edurev.2015.12.003) | Apply **signaling**. Repeat the box letter beside its observed change and label the executed and next lines. |
| An overview of 29 reviews supports signaling, contiguity, coherence and segmentation. Benefits varied with material complexity and pacing. Self-paced websites differ from paced instruction. [Noetel et al.](https://eric.ed.gov/?id=EJ1338120) | Apply **spatial contiguity** and **segmentation**. Place the actual effect beside the instruction in the selected language, reveal one Step at a time and keep the task example one action away. |
| A reading study with 24 second- and third-graders found age-related physiological differences across backgrounds and overlays. The authors associated two colors with a calmer response in second-graders. These measures leave comprehension and programming outcomes open. [Jakovljević et al.](https://doi.org/10.3390/s21020406) | Offer both themes with equivalent legibility. Choose surface colors by measured contrast and pupil experience. |
| Children’s target-search performance depended on color difference, search difficulty and the number of items. A target located faster in a search array says little about understanding an algorithm. [Meihan et al.](https://doi.org/10.1002/jsid.70094) | Give the current action a distinct outline or fill and a name. Test whether a learner can locate Step among editing actions and explain the result. |

Cognitive load theory motivates reducing the effort spent matching related information. Teach the same operation in the selected language (B02). Identify boxes A–D by letter and value. Pair every meaningful color with wording, position, shape or another perceptible cue. Check text, control boundaries, focus and state cues on their rendered backgrounds in **both themes** against WCAG 2.2 AA. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

**Pupil check, still open.** Give younger and older pupils a fresh input. Ask each to predict B, step once, name the instruction that changed it and point to the next line. Record wrong attributions, scrolling and requests for help. Repeat with an equivalent example in the other theme and vary theme order. If a learner confuses the two lines, revise their labels and proximity before adding color.

## Reference cards

The cards record the owner's preferences. Public material corroborates selected product features. It supplies no evidence of use by AlgoLab learners.

| Card and weight | Adopt and why | Exclude | Evidence inspected |
| --- | --- | --- | --- |
| R01 Brilliant · essential | Give one problem visual priority, space for an interactive mathematical representation, graduated complexity and immediate feedback. Keep the question in view while the learner explores it. | Commercial access gates, a compulsory learning sequence and engagement unrelated to learning. | Public presentation of interactive guidance and visual problems. No signed-in lesson walkthrough. [Brilliant](https://brilliant.org/) |
| R02 Scratch · inspiration | Let learners change an input, try an instruction again and see its effect on a named value. Functional grouping can help locate instructions. | Copying the block editor, character/stage metaphor, saturated palette or simultaneous tool density. | Official illustrated editor guide, including running a block and observing a change. The live editor required JavaScript in the source viewer. [Scratch Foundation](https://cms.scratchfoundation.org/assets/c914f147-0311-4292-bf5b-f97429ccfcc8#page=3) |
| R03 InstaKod / InstaLogik · essential for terminology and mental model | Use official InstaLogik naming in PL. Preserve boxes A–D, distinct program/input/output roles and solution checking. Allow learners to work on the underlying algorithm first. | Copying the whole interface or assuming learners already have a solution method. | Public editor exposes boxes and a step action. Frequency of use by target learners is unknown. [Assembly editor](https://assembly-lang.org/app/) · [InstaKod](https://instakod.pl/) · [Competition reference](../specs/research/2026-12-05-assembly-runtime-reference.md) |
| R04 Human Resource Machine · essential for cause and effect | Connect an instruction to an input read, memory change, output or branch destination. The learner can account for the new state. | Mandatory animation, an executing character, game styling or early optimization pressure. | Publisher describes the machine and optional optimization challenges. No gameplay session was observed. [Tomorrow Corporation](https://tomorrowcorporation.com/humanresourcemachine) |
| A01 Duolingo · anti-reference for engagement mechanics | Keep personal history and understated recognition of learning. Learners can return after a break and retry after an error. | Streak pressure, public rankings, virtual currencies, lost lives, learning limits after errors and prominent rewards that displace feedback. | The publisher documents streaks, leaderboards and gems. The exclusion concerns these kinds of mechanics, with no judgement on the rest of the interface. [Duolingo guide](https://blog.duolingo.com/duolingo-101-how-to-learn-a-language-on-duolingo/) |

## Screen decisions

F numbers refer to the approved audit. Brief rule numbers are prefixed with “brief” to distinguish them from reference cards. Priorities express design intent. The backlog governs delivery scope. [Audit](audit.md) · [Product Brief](../specs/product-brief.md) · [Backlog](../specs/backlog.md)

| ID | Source | Observation | Decision | Rationale | Type and priority |
| --- | --- | --- | --- | --- | --- |
| B01 | R01, brief R01/R05 | A learner can enter a scenario at different points. | Give the current question and learner action priority. Keep examples, hints and shared context reachable. Allow free choice and revisiting of exercises. | Focus on a single problem remains compatible with free access and flexible sequencing. | Requirement · essential |
| B02 | R03, brief R04 | Box letters and instruction names carry domain meaning. | Use official InstaLogik names in PL and natural English names and parameter phrases in EN. See the [2026-12-07 Product Owner correction](../specs/2026-12-07-assembly-laboratory.md#decisions-in-play). Show each box's letter and value. Give the program, input and output distinct labels in PL and EN. | A child and parent can point to the same instruction or number. | Requirement · essential |
| B03 | R04, F6–7 | After the first step, row 1 changed A while row 2 is highlighted. | Distinguish the executed instruction from the next one. Identify the next instruction programmatically. Keep the cause and effect legible on a short phone screen. For a jump, show the selected destination even when every box retains its value. | The next-line highlight alone cannot explain the previous step. | Requirement · essential |
| B04 | Owner's theme and color decisions, R02, F10/F12 | The empty starting field border measured 1.97:1 against its panel. | Support light and dark themes from the outset. Use calm surfaces and consistent color meanings. Check text, field boundaries, focus, selection and error cues against their actual backgrounds in both themes. Supplement color with a name, letter or other perceptible cue. | A learner needs to identify the editable field and its state in either theme. | Requirement · essential. Color grouping by instruction family is optional inspiration. |
| B05 | F1/F5/F6 | At 320 × 568, Step was Tab stop 28 in both languages in the prototype. | Check the keyboard path from prompt to action to result. On a short screen the first-step prompt must lead to Step without traversing the entire editor. Preserve visible focus and meaningful reading order. | Keyboard users can follow the advertised task while keeping their place. | Accessibility criterion · high |
| B06 | R01, owner's audience, F8/F11 | PL and EN labels wrap differently; fallback fonts change text measurements. | Use short, concrete instructions. Distinguish question, explanation and program data typographically. Preserve significant whitespace in output. Check long labels in both languages with the available fallback font. | Younger learners can identify an action while older learners retain the precise meaning. | Content preference · high. Bilingual support and output fidelity are requirements. |
| B07 | R01/R02/A01, F4/F8 | The empty-input error gives a line and a recovery action. | Show the effect of an attempt. On error, identify the location, explain the problem and offer correction and retry. In an empty state, explain what can appear there. | An error provides information for the next experiment. | Requirement · essential |
| B08 | A01, owner, brief R06/N04 | Learning history belongs to the individual. | Show the learner's own attempts and results privately. An achievement may acknowledge a learning action. Keep feedback visible and continued practice freely available. | A learner can resume after a break without penalty. | Requirement · essential |

### Laboratory workspace

For an assigned task, place one full-width native disclosure between the view switcher and the workspace. Open it on first entry. The whole summary toggles with a click, Enter or Space. A collapsed summary may include a short context supplied by the author. Keep the learner’s choice across Build, Execution and Results. Standalone practice omits the panel. [Product Owner decision](https://github.com/zocimek/pudelkowo/pull/55#issuecomment-7496077191)

**Amended 2026-12-09 for narrow screens.** Below the md breakpoint, entering Execution or Results shows the task collapsed to its summary unless the learner has toggled it. An explicit learner choice still persists across all three views. Desktop is unchanged. On a 320 × 568 screen the open task placed the step effect at y = 760, which broke P2/B03. [Audit finding 3](2026-12-09-ux-audit.md)

Keep prose at reading width and group authored examples with their expected output. Reflow optional diagrams, tables, formulas and additional paragraphs into reading order on narrow screens. Opening the task changes the vertical position of the workspace. Build keeps the same editor and palette widths in either state, with the established responsive palette at smaller widths. The disclosure controls presentation only.

## Accepted resolutions

- **P1 · Focus and density.** Learning Mode organizes a lesson, exercise or scenario around one question, its representation and the learner's attempt. Lab Mode brings the editor, execution controls, boxes, input, output and trace closer together. These are two screen patterns in one design system. The task determines the layout. Both support both themes, with no separate mode switch. Sources: R01–R04, F5–6.
- **P2 · Immediate explanation and trace depth.** Keep the last executed instruction, its effect and the next instruction visible in the default lab view, including on a short screen. Derive the localized explanation deterministically from the actual execution state and name the executed instruction in the selected language. AI-generated explanations are excluded from this summary. For the audited first step, an illustrative rendering is “Linia 1 · Wczytaj do · A: 0 → 3. Następna: linia 2 · Zwiększ.” In EN it reads “Line 1 · Read into · A: 0 → 3. Next: line 2 · Increase.” The full trace may be available on demand. Sources: owner clarification, R04, B03, F6–7.
- **Functional color and quiet surfaces.** Apply B04 to both layout patterns. Give color a job, and retain readable labels and state cues. **Recognition and freedom to retry.** Apply B07–B08 to achievements and recovery. No reward gates or error penalties.
- **P3 · Everyday reference candidate.** Explore how a family writes algorithm steps, calculations and changes of value on paper. The parent reported writing out steps while working with their daughter. The candidate concerns representation of reasoning. Notebook styling and a verified learner preference are outside this decision. [Parent interview](../specs/research/interviews/family-contest-practice.md)
- **2026-12-09 audit rules.** The Product Owner approved these after the [UX audit](2026-12-09-ux-audit.md):
  - Every learner question offers a way to respond and be checked, or is visibly marked as a discussion prompt.
  - Academy predictions use a typed integer submitted with Enter, consistent with Educational Core.
  - A wrong prediction leaves the state and the illustration unchanged, gives a specific hint and allows a retry. Only a correct answer or an explicit hint advances.
  - The first visit explains the product in one line, shows box A as a MemoryBox, and after the step offers the first lesson as the primary action.
  - Child-facing result text says "checked on this device". The R08 explanation sits in a disclosure, and the four R08 statuses stay distinct.
  - "Trzy tace / żetony" (input = counters on one tray, 4 → 12) is the canonical fixture for stories, the prototype and handoffs.

## Placing Assembly instructions

The Product Owner chose explicit placement in the Build editor in PR #55. Activating a palette instruction appends it to the program and brings the new selected line into view with keyboard focus. Selection identifies the line being edited. For a different insertion position, drag a palette instruction or use the adjacent arrows after adding it. Drag an existing line by its grip. Show the instruction being carried and its destination before release, including the first, last and empty position. Escape, release outside the program and release at the original position preserve the draft, observation and verdict. A committed insertion or move uses the existing revision-change path; jumps continue to track instruction identities. [Assembly Laboratory editing contract](../specs/2026-12-07-assembly-laboratory.md#scenario-build-move-and-repair-a-conditional)

## Component foundation

The [Product Owner’s component foundation decision](https://github.com/zocimek/pudelkowo/pull/55#issuecomment-7492223748) approved shadcn/ui’s Radix compositions for AlgoLab after reviewing the open system selector, the Assembly instruction rows and the repeated form buttons in the catalog. Keep their source in the existing React application. Use scoped Radix primitives for selection, menus, context tabs and confirmation. Their interaction models cover keyboard navigation, selection, dismissal and focus recovery. Apply Orbita’s semantic roles to the trigger, popup and options in their actual theme. [shadcn/ui Select](https://ui.shadcn.com/docs/components/radix/select) · [Radix Select](https://www.radix-ui.com/primitives/docs/components/select)

Use ordinary HTML for buttons, links, labels, inputs, checkboxes and disclosures when its behavior matches the task. Reuse the same presentation in the public shell, patterns and full-screen stories. Keep sample programs, traces and simulated backend states in Storybook. The root npm package owns the reviewed source and individual Radix dependencies. [Contributor guide](../../docs/design-system.md)

## Open questions and research limits

| Question to investigate | Evidence needed |
| --- | --- |
| Can a younger learner distinguish the executed instruction from the next one and explain why A changed? | Observe a prediction, one step and the learner's explanation at 320 × 568. Verify the nonvisual experience with assistive technology. |
| After an empty-input error, can a learner identify the empty field and retry without a parent's interpretation? | Observe recovery in context. The audit established contrast and available cues; physical touch comfort and independent comprehension remain open. |
| Does an older learner use the immediate explanation or consult the full trace? | Observe debugging in a task with a branch and ask which evidence informed the next action. |
| Which materials or interfaces do families actually use, and what do they record on paper? | Observe steps, calculations, value changes and revisiting earlier work. One parent's account establishes neither frequency nor effectiveness. InstaKod remains a domain reference. |

The approved agent proposals are recorded above with their individual dispositions. P1 and P2 are design decisions. P3 authorizes a research candidate. The token contract records the approved visual values, contrast pairs and the MemoryBox comparison reserved for Storybook. [Token contract](tokens.md)
