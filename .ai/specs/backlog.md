# Backlogs

## .ai/specs/product-brief.md

Backlog source: .ai/specs/product-brief.md
Last filed: 2026-12-07 (prior issue bodies). Pending tracker synchronization after final owner approval of this contract:

- Add D08 to decisions in play in #31, #32, #33 and #36. In #32 use “authorized account manager” for the actor. Q05 still governs actual authority.
- In #33 keep #31 for preferences, add #30 for material-linked records and #32 for family contexts. In #36 keep #31 for session exit, add #33 for pending learning writes and #32 for family switching.

### Next feature specifications under D08

| Order | Existing stories and scope | Delivery consequence |
| --- | --- | --- |
| 1. [Accounts, Profiles & Application Shell](2026-12-07-accounts-profiles-application-shell.md) | #31 guest and individual access, #32 authorized family profiles, the preference portion of #33, and session exit from #36. Reuse E07-S01 navigation. | Guest navigation can ship with the existing shell. Authenticated work retains #2–#4. Profile preferences and revocation can be exercised before the catalog or learning-record storage. #33 retains #30 for material-linked records. #36 retains #33 for pending learning writes. Family-specific cases depend on #32. |
| 2. [Assembly Laboratory](2026-12-07-assembly-laboratory.md) | #24 and #45 for interpreter, editor and debugger, #26 for checking. | Writing this spec follows accounts. Guest execution has no login dependency. #5, reviewed semantics and independent traces still gate implementation. |

After both specifications, revisit the design system using the three owner-provided references. Academy, achievement, synchronization and practice stories stay in their existing epics. Q05/Q06 apply to affected account operations. These priorities change neither the tracker IDs nor the release order of independent guest stories.

### Engineering Foundations

| ID | Issue | Title | Parent | Depends on | Adopted |
| --- | --- | --- | --- | --- | --- |
| E06 | [#1](https://github.com/zocimek/pudelkowo/issues/1) | Engineering Foundations | — | — | No |
| E06-S01 | [#2](https://github.com/zocimek/pudelkowo/issues/2) | A contributor can start and verify the full-stack baseline | #1 | — | No |
| E06-S02 | [#3](https://github.com/zocimek/pudelkowo/issues/3) | A maintainer can verify a database upgrade and recover the previous application | #1 | #2 | No |
| E06-S03 | [#4](https://github.com/zocimek/pudelkowo/issues/4) | An API consumer can use one verified contract from Go and TypeScript | #1 | #2 | No |
| E06-S04 | [#5](https://github.com/zocimek/pudelkowo/issues/5) | A runtime maintainer can decide whether one Go core serves native and browser execution | #1 | #6 | No |
| E06-S04-T01 | [#6](https://github.com/zocimek/pudelkowo/issues/6) | Establish independent traces and browser performance budgets for the runtime decision | #5 | — | No |

D06 authorizes planning this batch. Before implementation, close all [independent review findings](briefs/2026-12-04-full-stack-foundations-review.md), obtain independent review of the corrected revision and Product Owner approval, and satisfy the applicable [execution specification gate](../../SDLC.md). The runtime experiment can proceed independently of the service and database after its reference traces and performance budgets are agreed.

The original E06 batch was filed on 2026-12-04. PRs #7–#10 supplied specifications and reference evidence. #6 is closed under D07; #2–#5 remain open. Q02 is open beyond the experiment subset.

### Design System

| ID | Tracker | Outcome | Depends on / gate |
| --- | --- | --- | --- |
| E07 | [#17](https://github.com/zocimek/pudelkowo/issues/17) | Design System | #13, #15 |
| E07-S01 | [PR #16](https://github.com/zocimek/pudelkowo/pull/16) | Navigate and edit with accessible native controls | Stages 1a–1b (#13, #15). Verify narrow PL/EN navigation, hash and locale continuity, keyboard disclosure, field recovery and visible focus. |
| E07-S02 | [PR #16](https://github.com/zocimek/pudelkowo/pull/16) | Read instruction effects and the next step | S01. Owner selected shallow relief. Verify A–D including -999999, both themes, branches, self-loops, terminal state and exact whitespace against independent fixtures. |
| E07-S03 | [PR #16](https://github.com/zocimek/pudelkowo/pull/16) | Complete representative Learning and Lab interactions | S01 for Learning, S02 for Lab. Verify optional hint and retry, and two Tabs or fewer from the final language control to Step at 320 × 568. Show executed instruction, effect and next instruction together. Actual VoiceOver/Safari and NVDA/Firefox observations remain pending at the checked head. |
| E07-S04 | [PR #16](https://github.com/zocimek/pudelkowo/pull/16) | Build a screen from the shipped guide and catalog | S01–S03 and #14. Independently build a screen, verify cited decisions, resolve required guesses and check subpath deployment and shell behavior. Owner sign-off follows evidence. |
| E07-S04-T01 | [#14](https://github.com/zocimek/pudelkowo/issues/14) (adopted) | Verify deferred Storybook checks | Under E07-S04. PR #15 covers English contrast and reporter diagnostics. Independent in-story detection of missing test configuration remains open. |


### Educational Core

| ID | Tracker | Outcome | Depends on / gate |
| --- | --- | --- | --- |
| E08 | [#18](https://github.com/zocimek/pudelkowo/issues/18) | Educational Core | D06 permits non-code activities before #5 |
| E08-S01 | [#21](https://github.com/zocimek/pudelkowo/issues/21) | Open and solve a standalone reasoning exercise | E08-S01-T01 (#44); reviewed original prompt and answer; E07-S03 (PR #16) Learning controls for UI |
| E08-S02 | [#22](https://github.com/zocimek/pudelkowo/issues/22) | Explore an original problem scenario in any order | E08-S01 (#21); E08-S06 (#26) for programming variations only |
| E08-S03 | [#23](https://github.com/zocimek/pudelkowo/issues/23) | Learn through a short lesson and graduated hints | E08-S01 (#21); E08-S02 (#22) for scenario-based lessons |
| E08-S04 | [#24](https://github.com/zocimek/pudelkowo/issues/24) | Write, edit and step through a real program | #5 runtime decision; E08-S04-T01 (#45) for covered semantics; E07-S02 (PR #16)/S03 Lab controls; Q02 for disputed behavior |
| E08-S05 | [#25](https://github.com/zocimek/pudelkowo/issues/25) | Predict output and fill missing instructions | E08-S03 (#23); verified E08-S04 (#24) semantics for executable material; Q02 for disputed examples |
| E08-S06 | [#26](https://github.com/zocimek/pudelkowo/issues/26) | Check a written solution against authored cases | E08-S04 (#24); independently solved cases; Q02 for affected behavior |
| E08-S07 | [#27](https://github.com/zocimek/pudelkowo/issues/27) | Look up an Assembly instruction while learning | Independent references and traces per entry; Q02 blocks disputed examples and broad claims |
| E08-S08 | [#28](https://github.com/zocimek/pudelkowo/issues/28) | Return to local progress and unfinished work | E08-S01 (#21) first; extend to E08-S03 (#23) through E08-S06 (#26) as each ships |
| E08-S09 | [#29](https://github.com/zocimek/pudelkowo/issues/29) | Browse the exercise library and choose an activity or scenario | E08-S01-T01 (#44), E08-S01 (#21), E08-S02 (#22); E09-S01 (#30) only for the later API-backed catalog |
| E08-S01-T01 | [#44](https://github.com/zocimek/pudelkowo/issues/44) | Validate original activity and scenario records | Reviewed activity and scenario examples |
| E08-S04-T01 | [#45](https://github.com/zocimek/pudelkowo/issues/45) | Establish production conformance fixtures and worker parity | #5 decision; owner-backed reference per behavior; Q02 for disputed semantics |

**Deferred within Now (#22/#41).** Revisit scenario illustrations and questions that ask the learner to explain a relationship when selecting the original collection for #41. The first #22 increment uses text and uniquely checkable answers.


### Persistent Learning

| ID | Tracker | Outcome | Depends on / gate |
| --- | --- | --- | --- |
| E09 | [#19](https://github.com/zocimek/pudelkowo/issues/19) | Persistent Learning | #2–#4 for service contracts; verified runtime for programming submissions |
| E09-S01 | [#30](https://github.com/zocimek/pudelkowo/issues/30) | Read versioned educational material through the API | #2, #3, #4, E08-S01-T01 (#44); E09-S01-T01 (#46) for publication evidence |
| E09-S02 | [#31](https://github.com/zocimek/pudelkowo/issues/31) | Choose guest access or an individual account and recover access | #2, #3, #4; Q05 blocks affected minor registration and recovery |
| E09-S03 | [#32](https://github.com/zocimek/pudelkowo/issues/32) | Manage and switch between authorized family profiles | E09-S02 (#31); Q05 blocks guardian authority, family access and recovery |
| E09-S04 | [#33](https://github.com/zocimek/pudelkowo/issues/33) | Save private learning records and preferences | E09-S02 (#31) and profile isolation for preferences. Add #30 for material-linked records and #32 for family contexts. |
| E09-S05 | [#34](https://github.com/zocimek/pudelkowo/issues/34) | Transfer selected guest work safely | E08-S08 (#28), E09-S04 (#33) |
| E09-S06 | [#35](https://github.com/zocimek/pudelkowo/issues/35) | Resume on another device and resolve conflicting drafts | E09-S04 (#33); Q07 gates demand claims only |
| E09-S07 | [#36](https://github.com/zocimek/pudelkowo/issues/36) | Leave a shared device safely | E09-S02 (#31) for session exit; #33 additionally for pending record writes; #32 for family switching |
| E09-S08 | [#37](https://github.com/zocimek/pudelkowo/issues/37) | Submit a final answer for independent confirmation | E09-S01 (#30), E09-S04 (#33), E08-S06 (#26); verified backend execution for programs; Q02 for affected semantics |
| E09-S09 | [#38](https://github.com/zocimek/pudelkowo/issues/38) | Export or delete authorized profile and account data | E09-S02 (#31) through E09-S04 (#33); Q06 blocks export, deletion, unsent copies and retention; Q05 for guardian authority |
| E09-S01-T01 | [#46](https://github.com/zocimek/pudelkowo/issues/46) | Rehearse catalog import, revision replay and rollback | #2, #3, #4; E08-S01-T01 (#44); catalog import candidate from parent story |


### Practice and Public Release

| ID | Tracker | Outcome | Depends on / gate |
| --- | --- | --- | --- |
| E10 | [#20](https://github.com/zocimek/pudelkowo/issues/20) | Practice and Public Release | Existing reviewed activities for local practice; private services only for signed-in journeys |
| E10-S01 | [#39](https://github.com/zocimek/pudelkowo/issues/39) | Complete a local timed practice set | Reviewed existing activities and local graders; E08-S08 (#28); E08-S06 (#26) for sets containing programs |
| E10-S02 | [#40](https://github.com/zocimek/pudelkowo/issues/40) | Revisit private practice history and confirmed scores | E10-S01 (#39); E09-S01 (#30), E09-S04 (#33), E09-S08 (#37) for synced and confirmed history |
| E10-S03 | [#41](https://github.com/zocimek/pudelkowo/issues/41) | Learn from the first reviewed original collection | E08-S01 (#21) through E08-S07 (#27) as used; owner approval of release inventory and reviewer |
| E10-S04 | [#42](https://github.com/zocimek/pudelkowo/issues/42) | Publish a free guest release and enable eligible private journeys | E10-S03 (#41), E10-S01 (#39), E10-S04-T01 (#47) and advertised journeys including E08-S09 (#29); Q03 distribution, Q02 compatibility claims, Q05/Q06 affected account flows |
| E10-S05 | [#43](https://github.com/zocimek/pudelkowo/issues/43) | Observe independent learning and continuity alongside delivery | First usable original activity for Q01/Q04; real device-change account for Q07 |
| E10-S04-T01 | [#47](https://github.com/zocimek/pudelkowo/issues/47) | Resolve publication rights and record provenance | Q03; Product Owner and contributors |

Q01/Q04 gate learning-effect claims; Q07 gates continuity-demand claims. Product Owner and contributors own Q03, Product Owner with qualified privacy review owns Q05, and Product Owner with the operator owns Q06. The delivery gates apply per affected story. Later items and N02–N04 remain outside this filing.
