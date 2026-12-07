# Pudełkowo · complete product journey

**Approved for construction by the Product Owner on 2026-12-07:** 15 screens and decisions D1–D6, with the EX01 observation sequence below. The [preview and observation guide](README.md) covers the full journey and preserves historical s01–s04 evidence at `75ad946`. The table below defines the experience exercised by the prototype. Screen IDs remain stable for review comments. Each state name is scoped to its screen. Locale, theme, editor layout, fixture and entry route are independent dimensions.

The [brief and its nine Key flows](../../.ai/specs/product-brief.md#key-flows), [backlog](../../.ai/specs/backlog.md), [Educational Core Delta](../../.ai/specs/2026-12-07-educational-core-materials-and-library.md), [shared-device contracts](../../.ai/specs/2026-12-04-full-stack-foundations.md) and [design guide](../../docs/design-system.md) supply the criteria. Q02 limits execution claims, Q03 governs distribution, Q05/Q06 leave authority, access, retention and deletion policy open. This session uses fictional material and preset authorized profiles. Only guest learning is required to begin.

The owner reviewed the running build at `8ddc3b7` and revised prototype decisions D3 and D4. The following iteration awaits owner review before synthetic or family observation.

## Screen inventory and transitions

The count in parentheses includes each named primary state once. The last column gives the observable check when a grades 2–3 learner encounters the screen. Parent-only operations have a separate parent check.

| ID · purpose and role | States | Story, transition and visible outcome | Components and comprehension check |
| --- | --- | --- | --- |
| s01 · Choose an exercise, guest or profile | Populated, empty (2) | #29. “Zadanie” opens s03 or s05; “Jedna historia, kilka pytań” opens s02. An empty list explains why there is nothing to open. | Headings, links, focus tokens. Child opens a single question and points to a group of questions. |
| s02 · Understand the trays, learner and co-learning parent | Full example, minimal (2) | #22. In Full example, EX01 presents both numeric groupings, then A+A+A and its question. The meaning of A is hidden in the closed hint. Members s03/s07/s05 stay freely selectable. Minimal omits optional help. Direct s05 remains available. | Disclosure, native links, data typography. Child shows one layer and explains A. Record the first point the parent helps. |
| s03 · Answer one question, learner | Fresh, edited, checked empty, format error, wrong value, correct (6) | #21/#22. Edit clears old feedback. Return via s02 or s01 and see the same current attempt. A practice entry returns to s14 under EX08 scoring. | Learning, TextField, Button, Feedback. Child uses the correction to make and check another attempt. |
| s04 · Recover an unavailable exercise, learner | Missing material (1) | #29. Invalid or missing fixture → “Wybierz inne zadanie” → s01. | Heading, native link. Child finds another exercise without adult navigation. |
| s05 · Try a program, learner and co-learning parent | Preparing, unavailable, ready, empty draft, stepping, running, stopped, finished, invalid target, execution limit or operand error, checked pass, checked fail (12) | #24/#26. Operator presets show preparing → ready or unavailable → retry. In Blocks, insert from the palette, replace marked fields and move by grip or arrows; s08 → same draft, s02 → same scenario, s09 → work record. | Build and execution views, disclosure, native controls, MemoryBox, ProgramOutput and step effects. Child names the box that changed and points to the next line. Record first parent cue before Step or repair. |
| s06 · Start or resume, visitor or returning learner | First visit, resumable, profile active (3) | #28/#31/#42. First visit shows A=2 and “Zwiększ A o 1”. “Wykonaj krok” updates the same box to 3 and reveals a workshop link. Library, academy, practice, progress and optional adult account are secondary. Resume → saved activity fixture. | Header/navigation composition, Button, links. Child begins a task without prompting or registration. |
| s07 · Learn a method, learner and co-learning parent | Lesson entry, prediction, gap, hint, explanation, retry, completed (7) | #23/#25. EX05 prediction → hint → revision → gap → s05. Help alone leaves the lesson started. s08 returns to the current step. | Learning, Disclosure, Select, Feedback. Child predicts a value and requests a clue when needed. Parent records which clue first lets the child continue. |
| s08 · Consult instruction guide, learner | Index, worked entry (2) | #27. EX06 shows an official name, operands and resulting line or box value. Return → originating s05/s07 with draft intact. | Disclosure, semantic list, MemoryBox. Child points to the operand or destination used in the example. |
| s09 · Resume work or inspect sending, guest/active profile | Empty, started, completed, storage unavailable, damaged record, save failed, local result, pending check, confirmed score, check failed (10) | #28/#33/#37/#40. “Moje zadania” separates drafts/completions and resumes s03/s05/s07/s14. “Czy odpowiedź została wysłana?” uses the four R08 labels below, including work still on this device. Retry a save or explicit submission; imported work starts local. Guest transfer → s10/s12; device choice → s13. | Lists, Button, Feedback, Disclosure. Child resumes unfinished work, then explains whether a separate result still needs checking. |
| s10 · Choose access, guest or preset adult | Choice, demo registration, demo login, private link without session (4) | #31/#36. Private s09 record, s11–s13 or s15 URL without a session → generic s10 with no record details. Adult demo → s11; “Ucz się bez konta” → s06. Guest s09 remains public. | Button, Feedback. Child finds the guest exit. No credentials; Q05 stays open. |
| s11 · Switch authorized profile, parent/active learner | Picker, active, switched (3) | #32/#33. EX07 selection → s09 shows that alias's sample records. Active child can reach s15 via “Zakończ na tym urządzeniu”. | Native selection, Button. Child recognizes the active shape and finds the exit. Parent identifies which profile will receive work. |
| s12 · Transfer chosen work, parent | Select, partial, acknowledged (3) | #34. P12 selection → partial receipt → retry remaining item → receipt → s09. Cancel → s11. Unselected work stays listed for the guest. | Native checkboxes, Select, Feedback. Parent shows which record moved and which remains. |
| s13 · Pick a saved version, authorized learner/parent | Saved, second device, conflict, chosen (4) | #35. EX07 shows two labeled versions → choose → s05 with the selected draft or s09. | Disclosure, native choice, Button. Child distinguishes the two drafts by content; parent explains the choice. |
| s14 · Complete a timed set, learner | Rules, active, manual finish, expired, summary (5) | #39/#40. One fixture set. Start → switch tasks via s03 → submit or edit → finish manually or at expiry → frozen score → s09 history. | Learning, timer text, Button, results list. Child distinguishes entering an answer from submitting it and finds the score. |
| s15 · Leave a shared device, active child or authorized parent | Settings, unsent warning, cancelled, signed out (4) | #36/#38. From active profile navigation → s15. Cancel returns to the same draft/profile. Finish → guest s06; reopening private link → s10. Preset guest view contains only guest data. Policy-dependent export/deletion remain open. | Disclosure, Button, Feedback. Child finds “Zostań” and “Wyjdź” and explains who can see the next screen. |

**s05 workshop interaction.** Both views share the same task and draft across all three layouts. The goal and one example stay visible above the program. Opening the task disclosure reveals the input and expected output examples. It stays open when switching views. Instruction help goes to s08. Opening Execution preserves the cursor; on a fresh run it awaits line 1. Step from Build advances once. Run starts playback. Returning to Build stops playback and restores the selected block and scroll position. The trace shows the last effect, next instruction, boxes, consumed input and actual printed output (including zero).

**s05 checked fail → stepping → checked pass.** Checking F1 uses isolated runs. For inputs 0, 2 and 4 compare actual 0, 4 and 8 with expected 0, 6 and 12. Trace on the failed second case starts at input 2 with zero boxes, no consumed input and empty output. Step reads 2 into A; finishing prints 4. Inserting a third addition before Print marks the previous results stale and disables their trace actions. Checking the repaired draft yields 3/3. These interactions use the existing s05 states.

## Named walks from the brief

| Brief flow | Representative walk and completion check |
| --- | --- |
| Current practice | Observe a parent and child reading the shared example on s02, explaining the rule aloud and trying s05. The paper explanation is an observation prompt. |
| Try one exercise | s06 → s01 → s03, or direct s03/s05. Submit, correct and check as a guest. |
| Explore a scenario | s02 → s03 → s02 → s05. Start from any member, switch and return to the same work. |
| Learn Assembly | s07 → s08 → s07 prediction/gap → s05 step/check/retry → s09 resume. |
| Practice under time pressure | s06 → s14 read rules/start/switch/finish → s09 history. Repeat with expiry. |
| Continue elsewhere | s10 → s11 → s09 → s13 second-device conflict → s05 resumed draft. Switch profile and inspect isolation. |
| Move guest work | s09 → s10 → s11 → s12 select/partially transfer/retry → s09. Unselected original remains. |
| Check a final answer | s05 local check → s09 local record → explicit signed-in submission → pending/error/retry/confirmed. Imported work stays local until submitted. |
| Leave a shared device | s15 cancel logout with unsent work, then exit → s06 guest; verify previous private record cannot reopen. |

## Fixture cards and expected outcomes

All IDs below denote fictional review fixtures. The lesson has one guest space, one pretend adult account, two shape aliases and one manual practice clock. The Learning routes share revision-1 questions. PL and EN UI copy are required; the inverse exercise retains its visibly labeled Polish body in EN.

| ID | Display or interaction | Independently expected result |
| --- | --- | --- |
| EX01 · demo-trays | s02 Full example shows the same four trays with three counters each. First show both counts: “3+3+3+3 = 12” by tray and “4+4+4 = 12” by layer. Then show “A+A+A”. The facilitator reads the visible prompt “Co może tu oznaczać A? Pokaż na tackach”. Only the optional, initially collapsed hint reveals “A oznacza liczbę tacek”. The s05 link is available immediately, with no answer field or prerequisite. | Four groups of three exhaust 12 counters. Taking one counter from each tray gives four per layer; three layers exhaust the same set. The learner may interpret A by speaking or pointing, ask for help, or continue. |
| EX02 · demo-total | s03 forward, four full trays | 3, 6, 9, 12. Numeric key 12. |
| EX03 · demo-trays-needed | Shared inverse, 21 counters | Exactly seven full triples. Six leave three counters. Blank, expression, 8 and padded signed seven give entry, format, value and success feedback. |
| EX04 · demo-lock | Three-digit lock, two initial zeros, last digit one less than eight | Exact key `007`. Input `7` needs width guidance, `008` needs value guidance, trailing space differs. |
| EX05 · demo-layer-lesson | s07 starts directly with four trays of three pieces and empty B. Collect one from each, predict the next total, then perform the second move. The gap asks how to add the next four. | Trays change 3→2→1 each while B changes 0→4→8. Prediction `8`; completion `Zwiększ B o A` gives 12. Wrong choice retains attempt. |
| EX06 · demo-guide | s08 worked entries “Zwiększ B o A” and “Jeżeli A = 0”. Use F2 and F3/F4 below. | With A=4 and B=8 the addition yields B=12. Zero selects line 6, four selects line 3. |
| EX07 · demo-family | Guest records Total (done), Program (draft), Lock (started); preset adult with Circle and Triangle. Circle starts with Lesson, Triangle with Lock. Desktop holds F1; Tablet holds F2. | Switching shapes changes the visible sample. Transfer Total and Program to Circle: partial receipt lists Total received, Program retryable, Lock unselected. Final receipt lists each selected record once. Choosing Tablet opens F2. |
| EX08 · demo-minute | s14 one 60-second set, Total then Lock, one point each. During play show “Zapisano odpowiedź”; reveal correctness on finish. Unlimited revisions before the deadline; last **submitted** answer per task counts. Freeze at manual finish or at 0:00. | At 0:50 remaining submit 11, at 0:35 submit 12 for Total; at 0:20 submit 008 for Lock. Type 007 but leave unsent. At expiry show Total 1, Lock 0, sum 1/2. Submitting 007 before manual finish gives 2/2. Late edits leave the score frozen. |

### s05 editable simulation and observation baseline

Display “Symulacja przykładu” / “Example simulation” beside the controls. All fixtures start at line 1 with A=B=C=D=0, input unread and output empty. Reading consumes exactly one input. C and D stay zero in the six examples. Edited programs may use all four boxes. Each Step advances one listed transition and names its effect, executed line and next line. Run plays that trace; Stop freezes the current frame. Reset rewinds a supported draft with its original input. The reviewer restores F1 separately between observation trials. A check shows expected and actual literal output for fresh input 0, 2 and 4.

| ID | Program and input | Hand-derived trace / learner-visible result |
| --- | --- | --- |
| F1 starter | 1 read A; 2 add A to B; 3 add A to B; 4 print B. Input 4. | Lines 1→2→3→4→end. A=4; B=4 then 8; output `8`. Check actual 0/4/8 against expected 0/6/12: pass/fail/fail. |
| F2 repair | Insert a third “Zwiększ B o A” between read and print in F1. All three insertion positions produce the same ordered instructions and operands. | Lines 1→2→3→4→5→end. A=4; B=4,8,12; print `12`. Three sums of input give actual 0/6/12, all pass. Deleting the inserted row restores F1. |
| F3 zero branch | 1 read A; 2 if A=0 go to 6 else 3; 3–5 add A to B; 6 print B. Input 0. | 1→2→6→end. Read zero, test true, B stays zero, output `0`. |
| F4 other branch | Same conditional program, input 4. | 1→2→3→4→5→6→end. Test false, B=4,8,12; output `12`. For input 2 the same path yields B=2,4,6 and output `6`. |
| F5 invalid target | F3 with true target changed to 7, input 0. | After reading A=0, line 2 selects absent line 7. Mark the missing target and stop with empty output. This zero-input case fails; the other two cases follow the valid branch. Restore target 6 to recover F3. |
| F6 short loop | 1 read A; 2 jump to 2. Input 4. | After line 1, A=4. Each jump marks line 2 both executed and next, with B=C=D=0 and empty output. Stop after the first jump freezes this frame; bounded playback ends after three jumps with a limit notice. Neither outcome passes. |

All three layouts use one draft and cursor. Select a line number for row actions or select an editable fragment to edit it. Set, increase and decrease accept a signed whole number or a box. A condition compares a box with either source using <, ≤, =, ≠, > or ≥. Jump and both branches can target a line or the end. Moving lines by drag, arrow buttons or Alt+Up/Down preserves the destination instruction. Deleting it marks the target missing until replaced. End always skips subsequent rows. Steps use safe integers and one input. Three consecutive self-jumps or 1,000 executed instructions with more work pending stop the simulation. Edits rewind execution except when replacing the opcode of a block that has yet to run in the current unfinished trace. That replacement preserves the already executed steps. Reset keeps a nonempty draft and restores F1 for an empty one. The local execution rules follow the [prototype reference](../app.ts) and [documented Assembly scope](../../docs/product-concept.md#assembly-compatibility). Q02 remains open. Account, transfer, confirmation, synchronization and logout likewise show prepared before/after cards. Real authorization, timing, races, retries across processes, durable acknowledgements and cache guarantees belong to the production stories.

### Compare three layouts

One task in all layouts: “The program prints 8 for four trays. Make it print the number of counters on all four full trays, then show what your change does.” Start with F1, input 4, no hints, empty output, zero boxes and cursor on line 1. Sentence shows inline operands; Blocks uses uniform blocks and marked editable fields. On desktop the instruction palette sits to the right of the program. On mobile, **＋ Dodaj instrukcję** opens it. Click an instruction to insert below the selected block (append when nothing is selected), or drag it to a gap. The grip moves an existing block. The checkmark identifies the selected block and the play marker identifies the next step. Replacing an opcode preserves compatible operands and incoming jumps. Listing uses numbered monospaced lines. Each layout opens only the selected fragment. Official Polish instruction names remain visible in both locales. Under #24, tab through operands and branch targets in sentence order with visible focus and meaningful accessible names. At 320 px and enlarged text, complete values wrap in reading order. After deletion, focus the adjacent row or Add instruction in an empty draft. Switch layout only from the moderator toolbar. Switching alone preserves program, cursor, results, boxes, input and output.

For every trial record whether the child identifies source A and destination B, inserts the correct third addition before print, independently uses Step to explain a change, and the number and wording of prompts. Use the same initial instruction and wait for an attempt before helping. Between trials restore F1 independently of the layout selector. Rotate sentence/blocks/listing, blocks/listing/sentence, listing/sentence/blocks across sessions. Record trial position; compare first exposures separately because rotation cannot erase learning. The owner requested the palette after reviewing 78a38f6. After all three comparable trials, use the separate replacement and movement task in the observation guide. Record missing opportunities separately from cues. Observe first use before deciding on a default layout.

### Facilitator presets

Each preset has a visible endpoint. Normal navigation reaches the remaining states. A preset selects a fixture card; it does not depend on network timing.

| ID | Starting condition → action → expected endpoint |
| --- | --- |
| P01 | s06 first visit → step from A=2 to A=3 → s05. The secondary tray entry opens s02 Full example: the same four trays, both numeric groupings, then A+A+A and its question; hint closed. Open s05 directly without answering. |
| P02 | s01 empty inventory → empty message. Return to the normal inventory to see EX01/03/04 and the direct program. |
| P03 | s02 Minimal → setting and member links without optional example; Full shows EX01. |
| P04 | Direct shared EX03 → check → reopen from s02 → same input/result. Switch PL/EN → UI changes, Polish body remains labeled. |
| P05 | Invalid membership → s04 → recovery link → s01. Back/Forward restores the visited destination. |
| P06 | s05 Preparing → Ready, or Unavailable → Retry → Ready with editable F1 (#24). |
| P07 | s05 choose F1–F6 → listed frames; edit arithmetic → Step/Run on the new values; delete a target → missing → choose a replacement. |
| P08 | s07 EX05 → wrong prediction → two hints → retry → completed; s08 EX06 → return to same lesson or draft. |
| P09 | s06 simulated return → s09 started and completed records → resume started draft. A failed EX03 attempt remains started; only a correct check earns completion. Storage unavailable says work can continue for this visit; damaged record offers fresh attempt. Both preserve language and activity link (#28). |
| P10 | s09 Save failed → “Spróbuj zapisać ponownie” → reopen Circle → see the saved draft and its solution history for material revision 1. Triangle shows only its own card (#33). Local result → explicit submit → pending → confirmed or check failed → retry. Confirmation can accompany a wrong answer (#37). |
| P11 | Guest opens private deep link → s10 safe choice. Demo login/registration → s11 → Circle or Triangle → corresponding s09 records only. |
| P12 | s12 EX07 → partial receipt → retry outstanding selection → final receipt; unselected Lock remains in guest list. |
| P13 | s13 Desktop and Tablet conflict → both contents visible → pick Tablet → s05 F2. |
| P14 | s14 EX08 → manual finish or facilitator advances to expiry → frozen summary → s09 history. Simulated return during play restores the same remaining-time card (#39). |
| P15 | From child's active navigation → s15 unsent warning → cancel keeps draft/profile; confirmed exit → s06 guest → private link opens s10. Former profile records never appear on guest card (#36). |

In s09 the child reads work history as “Rozpoczęte” / “Gotowe”. Sending is a separate section. Approved prototype R08 copy: local “Wynik na tym urządzeniu”, pending “Czeka na sprawdzenie”, confirmed “Wynik potwierdzony”, execution error “Nie udało się sprawdzić. Spróbuj ponownie”. English equivalents: “Result on this device”, “Waiting to be checked”, “Score confirmed”, “Couldn’t check it. Try again”. Keep correctness in the score itself.

## Owner decisions for this prototype

| ID | Approved decision | Consequence |
| --- | --- | --- |
| D1 | Show EX01 in the approved order with its optional hint initially closed. Observe the first parent cue on s02/s05/s07. | The family can distinguish misunderstanding A from difficulty editing a line; direct entry remains free. |
| D2 | Use one F1 repair, uniform block shapes and moderator-only rotated layouts. | Layout is the intended variable; learner preference and a permanent switch stay undecided. |
| D3 | Execute edits within the seven supported instructions; keep family services simulated. | Children can trace their own operands and jumps. F1–F6 remain regression examples. |
| D4 | Start the first visit with one executable instruction. Promote the named unfinished activity on return. | Children can see A change before choosing the workshop or another learning area. |
| D5 | Use EX08 feedback, retries and expiry rule during the observation. | A saved answer can improve before finish; an unsent correction earns no credit. |
| D6 | Separate s09 work history and sending using the child-facing R08 labels. | Children can resume work and identify the submission stage independently. |

Production questions Q05/Q06 remain with their decision owners outside this approval. DS gaps for the prototype: (1) library/home link composition, (2) compact inline instruction controls, blocks and numbered listing, (3) selection and receipt for multiple guest records, (4) timer with frozen score summary. Use native controls and existing semantic tokens locally. Count: 15 screens, 68 named primary states, 9 brief flows, 15 facilitator presets, 8 content/data fixtures, 6 example program cards, 6 approved owner decisions and 4 DS gaps.

## Delivery and research sequence after approval

Build guest navigation, EX01 and the lesson/guide first, then the bounded s05 execution, family cards and practice. Verify all IDs and named flows in the existing React preview, with PL/EN, both themes, keyboard focus, 320/768/1440 widths, enlarged text, review comments and Markdown export. Preserve production build isolation and publish new exact-head technical evidence in PR #52.

**One planned native invocation**, after technical QA. Its purpose is to surface plausible comprehension barriers before a family session. The owner selected validate, four perspectives and two independent panels.

```text
om-synthetic-users prototypes/discovery/educational-core/revision-001/index.html --flow "Explore a scenario" --stance validate --panel 4 --runs 2
```

All four perspectives walk the same existing gray revision: choose a trays question, attempt, correct and return. Learner contexts are grades 2–3, 4–5 and 7–8; the parent perspective learns alongside the child. Cost: one invocation × four fresh persona contexts × two runs = **8 persona executions**. Child personas are assumption personas; the single real family account cannot independently represent the three learner groups. Before persona work confirm composition, mapping and stance per the skill. The operator alone drives isolated agent-browser sessions on the static HTML. Store native transcripts, screenshots and report under the reserved research session. Label recurring hypotheses [SYNTHETIC], retain single-run suggestions separately and pair each recurring hypothesis with a real observation prompt. The single source interview leaves no independent parity sample. Record that limitation without a calibration score.

This static revision covers s01–s04 only. It excludes the new EX01 regrouping, home, editor layouts, academy, practice, accounts and sync. Separately review the **running design-system prototype** across all nine flows, especially s05 comprehension and missing-target recovery. Use the same behavior-based repair task in each layout. A technical defect can be reproduced and fixed; hypotheses go to the owner together. The subsequent [family observation](README.md#planned-family-observation) supplies real observations. Findings and calibration await those activities.
