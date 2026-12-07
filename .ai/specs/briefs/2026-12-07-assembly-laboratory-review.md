# Assembly Laboratory review and handoff

[Specification](../2026-12-07-assembly-laboratory.md) · [D08 delivery sequence](../backlog.md#next-feature-specifications-under-d08)

Author gpt-6.2-astra and independent reviewer gpt-6.2-sol verified their respective turn metadata. The reviewer started in fresh context with the spec path and repo access. Findings cover the written contract, its scope and compatibility with current code, research and earlier specifications.

| Reviewed Git blob | Verdict and disposition |
| --- | --- |
| `7601128d6a6e750a9e28d766b64bd1bac26e75de4154e64d62fd48377c09510e` | Revise. Restored the reserved worker capability slug and separate #26 delivery gate. Moved persistence into Lab consumer checks. Distinguished an acknowledged Stop from the last received state after watchdog termination. Clarified valid Unicode, empty output, mismatch coordinates, pinned scenario membership, language fallback and Go coverage evidence. |
| `b8535ac855dbe28ac02a03b5ef5b5476ab610c53bad3447d9e060f614fc4d43e` | Pass for draft publication. The independent reviewer verified all material dispositions. This draft left two decisions for the owner walkthrough below. |
| `64362508cb0b131f468b6c4741d45c8bd1cec568a4eb70fc33057ebf666108c9` | Revise after the owner walkthrough. A fresh gpt-6.2-sol reviewer requested preservation of the active debugger input and observation during Check, and distinct treatment of a missing draft, a pending read and a failed restore. |
| `36cbea908f6dccd351ba2fe933488bdaedb80285e64d3200c91d95f322a4b7fc` | Pass. The reviewer verified both Check branches and protection of an unreadable draft from automatic replacement. Both owner choices are covered in the Delta. No material findings remained. |

## Owner walkthrough

At discovery the Product Owner chose restart on actual program edits, deferred Step Back and selected paced Play with Pause and resume. The Product Owner accepted both final walkthrough choices for PR #54:

- On first standalone entry the learner receives a fully editable example at step zero. Its first Step has a visible, conformance-covered effect. Starting empty, removing the last instruction and reopening an existing draft all preserve the learner's choice. Task drafts use their own optional starter.
- After replay with case input 2, editing resets execution and leaves 2 active for the next Step, Play or Run. Manual input 9 stays saved and is one action away. The previous verdict stays stale until a new Check grades all required cases on their own inputs.

The author inspected all three supplied HTML references in local Chromium and read the owner-iteration and technical evidence at PR #52. The variants have no learner-observation verdict. Repository check, build, 12 app browser checks and 94 catalog browser checks passed on the unchanged application. No runtime measurements, learning outcomes or implementation acceptance are claimed.

## Claude Opus review dispositions

[Opus review at HEAD 11e0471](https://github.com/zocimek/pudelkowo/pull/54#pullrequestreview-6222099508) requested changes on spec blob `36cbea908f6dccd351ba2fe933488bdaedb80285e64d3200c91d95f322a4b7fc`. The [Product Owner’s confirmation](https://github.com/zocimek/pudelkowo/pull/54#issuecomment-7483696296) records the first-visit and replay choices above, the material-update choice, verdict invalidation on edit and the Check/Play interaction.

| Finding | Disposition in the specification |
| --- | --- |
| 1 · Major · Material updates | Restore a current draft first. With only earlier work available, offer continuation or a fresh start and preserve history. The scenarios cover unavailable old material, isolated workspaces and concurrent creation. |
| 2 · Minor · Program identity | Persist an opaque edit-version ID with the program. Check binds to that version and the authored material and case set. Reopening, editing back to the same text and divergent offline edits have explicit outcomes. |
| 3 · Minor · Repair fixture | Provide both complete programs and the independently calculated answers for inputs 1, 2 and 4. Replay uses 2 and manual input stays 9. Production conformance belongs to #45. |
| 4 · Minor · Activity | Use the shell’s foreground activity and private-request rules. Manual actions qualify under the existing throttle. Automated playback, worker replies and catch-up remain passive. |
| 5 · Minor · Offline readiness | #24 measures production preload and memory costs, chooses how to reuse assets and tests offline first entry and forced worker replacement. D07 retains its isolated protocol and budgets. |
| 6 · Nit · Check during Play | Settle one in-flight instruction, check from fresh case states and leave a resumable debugger paused. Cover interruption, resource limits, terminal states and superseding edits. |
| 7 · Nit · Owner evidence | Link the published owner confirmation in this handoff and in the specification’s decisions. |

| Independent re-review blob | Verdict and evidence |
| --- | --- |
| `e1b3243740934ae62b7df1e712833585678031a8899050b1c99e2611c919971c` | Revise. The reviewer asked how to select among several older drafts, how to resume after Check loses its worker, and which specification owns the unavailable-material route. |
| `0c34549e7a594e5c9671dc62d72ed628defdda175919bbf6e844076d03e0d06d` | Pass. Fresh-context reviewer gpt-6.2-sol checked the revision against the previous Opus review, owner confirmation, code and contracts. Verified the source revision choice, unreadable and conflicting drafts, the planned catalog route and restoration of the acknowledged debugger state with its remaining budget. No material findings remained. |

Author and reviewer verified their respective turn metadata. Author checks passed for the two complete repair listings against the six hand-derived strings, relative links and anchors, repository check, app build, 12 app browser checks and 94 catalog browser checks. These checks cover the documents and current application. Runtime feasibility, conformance and production measurements remain with their owning stories.

## Incremental Opus review of 2b1593b

[Claude Opus 5.5 approved the reviewed revision](https://github.com/zocimek/pudelkowo/pull/54#pullrequestreview-6222315915) and verified all seven earlier dispositions. The table records the author’s dispositions. The published owner comment confirms the two task-update choices. The linked author disposition records the subsequent work-session clarification. [Owner confirmation of the two choices](https://github.com/zocimek/pudelkowo/pull/54#issuecomment-7483696296) · [Author’s updated disposition](https://github.com/zocimek/pudelkowo/pull/54#issuecomment-7483921177)

| Finding | Disposition |
| --- | --- |
| Minor · Task update choices | Continue and Start fresh are both available. Lesson 6 owns any visual emphasis. Both paths preserve the previous draft and history in the learner’s workspace. |
| Minor · Watchdog recovery | An ordinary Check pauses a live machine and permits explicit resume. Losing the worker destroys that machine. Keeping the last acknowledged observation as history and restarting at step zero protects the learner’s program and input without introducing machine-state import, checkpoint restoration or automatic replay to the former count. The Delta and #26 plan exercise both paths and distinguish completed, interrupted and unrun cases. |
| Nit · Program revision | The prepared program uses the persistent edit-version ID. The material revision, worker generation, run/request identity and persistence record revision each retain their existing purpose. |

Independent incremental specification review from `2b1593b`, blob `9c1de46a7da7ea26bb7b01028388ebd44bc236c93abc2adb7a4f868a02ee5618`: **Pass**, gpt-6.2-sol. The reviewer checked the three changed contracts, their Delta scenarios and the #26 test step. No material inconsistencies remained.

[Opus approved blob 9c1de46a](https://github.com/zocimek/pudelkowo/pull/54#pullrequestreview-6222426186) and confirmed all three dispositions. Its incremental comments clarified the effect of worker loss before Pause or Stop is acknowledged: the last received committed observation is historical, and later progress is unknown. The Delta heading now uses the same program edit-version ID as the worker contract. The source attribution above distinguishes the published owner comment from the author’s technical dispositions. Terminating the dedicated worker during Check destroys both machines it hosts.

Reviewed blob `e27798d41a7f20996a94b7d76a36a763ea9a3b7936fc67f68a2ed4607265c164`: **Pass**, gpt-6.2-sol. The reviewer verified the pre-acknowledgement loss case, edit-version heading, source attribution and dedicated-worker lifetime. No material findings in the scoped edits.

[Opus approved blob e27798d4](https://github.com/zocimek/pudelkowo/pull/54#pullrequestreview-6222493806). Its two nits are addressed above and in the Stop row. The author disposition is the source for the work-session clarification. Worker loss makes the last received observation historical even if no Stop or Pause was requested.

Reviewed blob `6687806a04a396fe3201a62aeeb8d0df4c8fa12f6652437c8ce6fda4dbf1c8c5`: **Pass**, gpt-6.2-sol. The reviewer verified both corrections against the prior review and the published author disposition. No remaining findings in scope.

[Opus approved blob 6687806a](https://github.com/zocimek/pudelkowo/pull/54#pullrequestreview-6222525639). Its remaining nit is addressed in the #24 offline worker-loss scenario. The acceptance check observes the historical label, unknown later progress and unavailable Resume before starting the replacement worker.

Final blob `ec76e472d9856d977bab091a71dc85e7c8a0ed394da3e26d4387a379588de3e1`: **Pass**, gpt-6.2-sol. The reviewer verified the forced-termination acceptance case and its disposition against the preceding Opus review. No material discrepancies.

## PR #55 language amendment · 2026-12-07

GPT-6 (Codex) authored blob `a461eec19a39b9a0fb922c15c0ae97be59157302c88337acd953c7fe41d2df20`. Claude Opus 5.5 reviewed the specification against the PR #54 final blob. Verdict: **Revise**.

| ID | Finding | Disposition for re-review |
| --- | --- | --- |
| L1 · major | Name the approved rules affected by the language correction. | The correction cites the [owner decision](https://github.com/zocimek/pudelkowo/pull/55#issuecomment-7495283915), B02 and P2. The UX rationale and Storybook design authority use the amended rule. |
| L2 · minor | An English learner reading Polish-only material needs a vocabulary reference. | The first revision proposed the guide as a vocabulary reference. The second review identified its contributor-only audience (L4 below). English controls and locale-specific task vocabulary were retained. |
| L3 · minor | English sentences and recovery paths were only partly testable. | Nine instruction examples and acceptance cases cover palette, drag, end and missing targets, invalid drafts and exact text. Implementation step 3 links the cases. |

Claude Opus 5.5 re-reviewed checkpoint `82873ad`. The Storybook spec (`455a412948d73b8f26f4f83b496363ece5adc0c4c3a899fd37470df76283be7f`) passed. The Assembly spec (`7ad8dd4cf04d9ce45bf19c90dd9de55e804dcb5c508d231fcfe897e79a4da438`) received **Revise**, with three minor findings. L1 was verified. L2 needed a release disposition for learners. L3 lacked a symbolic next target.

| ID | Finding | Correction submitted |
| --- | --- | --- |
| L4 · minor | The Storybook glossary is inaccessible as in-product help. | Accept the gap for this release. The original Polish-only body and its marking survive; the bilingual Storybook table is for contributors. |
| L5 · minor | Existing English consumers still assumed Polish display text. | PR #55 owns Home, Learning/Lab patterns and hints, Step/StepSummary, Select, the Laboratory and their existing assertions. |
| L6 · minor | The reference also supports a symbolic next destination. | Name it “the next line” and verify reorder behavior where supported. The current editor fixtures retain row IDs and End. |

The revised scenarios use GIVEN/WHEN/THEN, JSON literal notation and independent in-flight work. The P2 example now has an English counterpart. Claude Opus 5.5’s final independent verdict on Assembly blob `adf1d742517e4d34bf1cf1e825dc1a7c20c9cbb7ea409802c0b058bce3a7ce20`: **Pass**. All three minor findings closed. The controller verified the blob; the reviewer inspected the specification and affected repository contracts. The reviewer noted that D07 program B is reference evidence for future #45 work, and that reordering belongs to the editor while runtime conformance checks the resulting program order. Browser and implementation verification remain separate.
