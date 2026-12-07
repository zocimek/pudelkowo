# Pudełkowo · complete product journey

**For owner approval in PR #52.** The original four-screen reasoning walk is available in the [neutral revision](../discovery/educational-core/revision-001/README.md). This map covers first visit, independent learning, programming, practice and a returning family. s01–s05 retain their earlier meanings. s06 becomes the default home entry. Existing direct activity and review links continue to open their intended destinations.

The [product brief](../../.ai/specs/product-brief.md#key-flows) supplies the learner journeys, the [backlog](../../.ai/specs/backlog.md) supplies E08–E10, and the [Educational Core Delta](../../.ai/specs/2026-12-07-educational-core-materials-and-library.md) governs the original exercise subset. The [expanded platform](../../.ai/specs/2026-12-04-expanded-learning-platform.md), [continuity contracts](../../.ai/specs/2026-12-04-full-stack-foundations.md), [runtime experiment](../../.ai/specs/2026-12-05-go-wasm-runtime-experiment.md) and [design guide](../../docs/design-system.md) supply the remaining boundaries. Preserve D02–D06, R01, R04–R06 and the non-goals. Product publication, validator and runtime delivery (#41/#42/#44–#47) have no learner screens of their own.

## Screen inventory

“Learner” includes guests and the active fictional profile. “Parent” means the pre-authorized fictional account holder. Each row gives the acceptance check for the simulation. Fixture accounts, devices, confirmations and scoring are labeled as demonstrations. Q01/Q04 concern learning evidence throughout. Q02 limits Assembly claims and Q03 gates production material distribution.

| ID and purpose | Role and states | Story and observable criterion | Local simulation and destinations | Design system and open questions |
| --- | --- | --- | --- | --- |
| s01 Find an exercise | Learner · populated, empty | #29. Distinguish scenarios, questions and standalone programs, then open a title by keyboard. | Fixture catalog → s02/s03/s05. Invalid material → s04. | Native links, headings, focus tokens. |
| s02 Choose a route through the trays problem | Learner · full, minimal | #22. Read shared context and enter any member without prerequisites. | Calculation or inverse → s03, lesson → s07, program → s05. Return keeps draft. | Disclosure, links, data typography. |
| s03 Answer one question | Learner · fresh, draft, empty, malformed, incorrect, correct | #21/#22. Edit clears stale feedback; numeric and exact have distinct recovery. | Shared activity ID across entries, PL-only body labeled in EN. Return → s01/s02 or s14 during practice. | Learning, TextField, Button, Feedback. |
| s04 Recover a missing link | Learner · unavailable | #29. Unknown ID or wrong membership offers keyboard recovery. | Missing fixture → s01. | Heading and native link. |
| s05 Build, predict and debug a program | Learner · empty, ready, stepping, running, stopped, finished, invalid/limited, checked | #24–#27. Edit an instruction, observe A–D and line transitions, repair a failed case. | Shared draft at both entries. Three editor layouts; guide → s08 and back. Return → s01/s02/s07/s09. | Lab, InstructionRow, MemoryBox, StepSummary, ProgramOutput, Disclosure, Feedback. Q02. |
| s06 Start or resume | Visitor/returning learner · first visit, work in progress, signed in | #28/#31/#42. Start as guest immediately; resume opens the right activity. | Home → library s01, academy s07, practice s14, progress s09, optional account s10. Signed-in profile switch → s11. | Accessible header/navigation, Button, links. Q05 only for private paths. |
| s07 Learn a method in the academy | Learner · lesson choice, prediction, instruction gap, hints, explanation, retry, completed | #23/#25. Attempt, reveal graduated help, revise, then check. Opening help alone gives no completion. | One trays lesson: predict literal output, fill a missing addition, then open the same problem in s05. Guide → s08; return → s02/s09. | Learning, Disclosure, Select, TextField, Feedback. Q01/Q04. |
| s08 Look up an instruction | Learner · index, selected entry/example | #27. Read official name, editable operands and worked trace, then return to the same draft. | Show the conditional and a data-changing instruction with hand-derived examples → originating s05/s07. | Disclosure, semantic list, data typography, MemoryBox. Q02. |
| s09 See progress and resume | Guest/active profile · empty, started, completed, local, pending, confirmed, validation error | #28/#33/#37/#40. Distinguish a draft, local score and simulated confirmation; a wrong result can be confirmed. Retry without duplicate credit. | Guest in-memory history and simulated return visit; resume → s03/s05/s07/s14. Signed-in explicit final submission on selected record. Import → s12, sync → s13. | Lists, Button, Feedback, Disclosure. Q07 concerns actual demand. |
| s10 Choose optional account access | Guest/fictional eligible adult · choice, demo registration, demo sign-in, expired session | #31. Continue as guest throughout; expired access exposes no private content. | Choose a preset adult account action without credential fields → s11. Cancel → s06. Recovery boundary explained in review notes. | Button, Feedback. Q05: eligibility, consent, recovery policy open. |
| s11 Select or manage a family profile | Simulated authorized parent · profile picker, active profile, switched | #32/#33. Switch between two preset profiles; each sees only its own records, including after a delayed simulated reply. | Select shapes as profile aliases → s09/s06. Review authorized destinations → s12; settings → s15. | Native selection, Button, heading. Q05: authority and grants remain open. |
| s12 Move selected guest work | Authorized parent · selection, partial acknowledgement, retry, done | #34. Only chosen and acknowledged originals can be removed; a retry creates no duplicate. | Select demo records and destination; cancel preserves originals. Guest originals and imported local status visible → s09/s11. | Checkboxes, Select, Feedback. Q05 limited to pre-authorized fixtures. |
| s13 Continue on another device | Active profile · saved, second device, divergent drafts, choice, resumed | #35. Both versions survive a conflict until an explicit choice; stale retry cannot overwrite silently. | Two labeled device fixtures from one base; compare draft contents, select a version → s05/s09. | Disclosure, native choice, Button, Feedback. Q07 open. |
| s14 Practise against a deadline | Learner · set choice, rules, active, manually finished, expired, summary | #39/#40. Navigate between two existing tasks, finish or expire, and inspect frozen per-task and total scores. | One short fixture set; local demo clock plus reviewer advance-to-expiry. Post-deadline edits leave score unchanged. History → s09, new set → s14. | Learning, native links, Button, Feedback, semantic results list. |
| s15 Account settings and shared-device exit | Parent/active profile · current settings, unsent edits, cancelled exit, signed out | #36/#38. Cancel retains the session; completed logout clears private views and ignores late replies. | Review active account/profile, switch → s11, cancel → previous view, sign out → s06 guest. Mark data-rights scope in notes only. | Disclosure, Button, Feedback. Q05/Q06: access, retention, deletion and unsent-copy policy open. |

**15 screens.** Persistent-learning stories are rehearsed within one browser session: a reviewer control can simulate a return visit or another device. True reload starts fresh learning data. Test #28/#39 continuity through the simulated return, explicitly record the untested physical-reload/deadline contract, and keep comments and the existing locale preference independently scoped.

## Named walks from the brief

| Brief flow | Representative walk and completion check |
| --- | --- |
| Current practice | Observe a parent and child reading the shared example on s02, explaining the rule aloud and trying s05. The paper explanation is an observation prompt. |
| Try one exercise | s06 → s01 → s03, or direct s03/s05. Submit, correct and check as a guest. |
| Explore a scenario | s02 → s03 → s02 → s05. Start from any member, switch and return to the same work. |
| Learn Assembly | s07 → s08 → s07 prediction/gap → s05 step/check/retry → s09 resume. |
| Practice under time pressure | s06 → s14 choose/start/switch/finish → s09 history. Repeat with expiry. |
| Continue elsewhere | s10 → s11 → s09 → s13 second-device conflict → s05 resumed draft. Switch profile and inspect isolation. |
| Move guest work | s09 → s10 → s11 → s12 select/partially transfer/retry → s09. Unselected original remains. |
| Check a final answer | s05 local check → s09 local record → explicit signed-in submission → pending/error/retry/confirmed. Imported work stays local until submitted. |
| Leave a shared device | s15 cancel logout with unsent work, then exit → s06 guest; verify previous private record cannot reopen. |

## Rehearsal data

Synthetic test fixtures for this experiment, separate from the public learning inventory under Q03/#47. One guest, no account and no clock. Each material starts at revision 1.

| ID | Entry / content | Independent answer and checks |
| --- | --- | --- |
| demo-trays | Scenario. Each tray holds three counters. Members in order: total, inverse, then the counting program. Example: two trays hold six counters. Minimal preset retains setting and all members, omitting optional rules and example. | 3 + 3 = 6. The reasoning questions depend only on the stated setting or their own text. |
| demo-total | Scenario-only forward calculation. Four full trays; how many counters? PL and EN. | 3 + 3 + 3 + 3 = 12. Numeric: 11 is incorrect. |
| demo-trays-needed | Shared inverse, also listed independently. Each full tray holds three counters. How many full trays hold exactly 21 counters? Polish body, PL and EN titles. | Seven groups of three exhaust 21; six give 18 and eight give 24. Numeric: blank, “3+4”, “8”, then “ +007 ” exercise entry, format, value and success. |
| demo-lock | Different standalone logic question. A three-digit lock starts with two zeros. Its last digit is one less than eight. Type the full code. PL and EN. | Last digit 7 and fixed prefix 00 give exactly “007”. Exact: “7” needs spelling guidance, “008” needs value guidance, “007” succeeds. A trailing space changes the answer. |


## One scenario, several starting points

Keep the trays of three. s02 offers the forward question, inverse question and “Write a counter program” together. The program prompt repeats the rule so the same task also works from s01 or a direct s05 URL. For four trays, one layer of counters uses four, two layers use eight, and three layers use twelve. That gives the algorithm: read the tray count into A, add A to the initially empty B three times, print B. Invite the learner to predict B after the next addition and verify by stepping (#25). The editable starter deliberately has only two additions. Adding the missing instruction before print connects prediction, repair and generalization without a separate lesson or unlock.

| Test input (trays) | Expected exact output | Starter output |
| --- | --- | --- |
| 0 | `0` | `0` |
| 2 | `6` | `4` |
| 4 | `12` | `8` |

Each check starts every case from empty boxes and fresh input/output. Show input, expected, actual and result per case. A stopped, invalid or budget-limited run cannot earn a pass. Editing invalidates old results. Repeated Step and Run on the same draft and input must agree.

## Compare three layouts on s05

| Toolbar choice | What the learner reads and edits | What to observe |
| --- | --- | --- |
| Sentence | One compact instruction per line, e.g. “Zwiększ [B] o [A]”, with the verb and operands editable in place. | Can the learner say which box changes and replace the source in reading order? |
| Blocks | A vertical stack of instruction blocks with selectable operand slots and a distinct shape for each operation family. Use the same native keyboard controls. | Can the learner follow execution order and distinguish source from destination? |
| Listing | A compact numbered program with one selected line expanded for editing, preserving a view of surrounding lines. | Can the learner locate and repair the line while retaining the whole algorithm in view? |

Switching layouts preserves the draft, input, cursor, boxes, output and current check. All layouts support insertion, editing and deletion. Keep official Polish opcodes in PL and EN. Use text markers for both last-executed and next line, including a jump back to the same line. At 320 px and enlarged text, parameters wrap in reading order. Restore focus after row deletion.


### Conditional editor example

Offer a switchable program fixture on s05 using the same trays. After reading A, “Jeżeli [A] [=] [0]” offers editable true and false destinations in sentence order. With zero trays jump to print B (zero); otherwise jump to the additions and then print B. Exercise both branches, a redirected target, an invalid target after deletion, and Stop on a short loop. Keep the starter with two additions available for the repair exercise. Step and Run consume the same bounded transitions. Show the previous and next line, box changes, input consumed and exact output. Reset preserves the editable program. Display the simulation label in PL/EN.

## Build, review and observation plan

1. Extend the existing Vite entry and review engine. The home becomes the first visit. Use review presets for identity, draft, device, timer and comparison states; keep navigation, themes, locales, presentation, comments and Markdown export working across all screens. Reuse earlier academy, workbench and timed-practice interactions from the legacy mockup. Compose missing home/list/profile layouts locally with semantic tokens. No new framework, production dependency or global config change.
2. Build the connected guest walk, academy, guide, three editor variants, two branch traces and case checks; then add the session-only progress, account, profile, transfer, sync, logout and practice fixtures. Bind records to their fictional owner. Omit real credentials, child identifiers and policy-dependent operations.
3. Exercise named walks and failure recovery with keyboard, focus, PL/EN, both themes, 320 × 568, 768 and 1440 widths, enlarged text, Back/Forward, editor swaps and the review controls. Check the tray arithmetic, scoring and trace against independent expected results; verify production isolation, configured repository gates and CI for the new head. Attach technical QA evidence natively to PR #52.
4. After technical QA, run om-synthetic-users in validate stance twice with fresh panels. Use the complete prototype as a **local static HTML subject**, with an ignored self-contained preview export of this same entry verified under file://; the original neutral revision covers only the initial reasoning flow. Map the primary walk to **Explore a scenario** with the connected task branches listed above. Capture the precise path each role actually walks and any excluded steps. If the full local export cannot be exercised, use verified flow-specific static gray revisions for native walks and report the scope of each. Conduct a separate UX review of the running design-system prototype across the complete journey and three layouts.
5. Panel composition for approval: primary-school learners in the requested grade 2–3, 4–5 and 7–8 learning contexts, and a parent managing a previously authorized demo family. Grade bands define recruitment perspectives; reading ability, confidence, time pressure and interest need sources or explicit assumption tags. Include a low-interest situation. Each run samples fresh roles in isolated contexts; the operator alone drives agent-browser, with separate browser sessions, snapshots and screenshots. Explore first visit/reading with the youngest, lesson/prediction/repair with the middle group, branching/debugging/practice with the older group, and guest transfer/profile isolation/conflict/logout with the parent. Include editor comparisons across learner perspectives. Use the single family interview as source material; no independent held-out interview exists for parity. Store persona snapshots, transcripts, screenshots and report in the skill's native research session and update its personas/calibration records. Separate hypotheses recurring in both runs from one-offs and pair each finding with a real observation that could refute it.
6. Fix reproducible defects and violations of accepted requirements on the same PR, verify the affected paths and report remaining hypotheses together. Prepare real observation tasks for children and parent; stop for real feedback and owner decisions before any production spec revision. Educational benefit, preferred editor layout, Q05/Q06 policies and real continuity demand remain open.
