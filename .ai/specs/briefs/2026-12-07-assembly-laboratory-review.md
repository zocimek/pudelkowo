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
