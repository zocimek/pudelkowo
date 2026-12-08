# Full-stack foundations review handoff

Specification: [Full-stack foundations](../2026-12-04-full-stack-foundations.md)
Reviewed Git blob: `c2ace4a27544af483ee51a27d069df16c2049c98`
Author: Codex (GPT-6 family; exact serving model ID unavailable).
Fresh-context reviewer: `gpt-6.1-sol`.
Verdict on this blob: approve, no material findings. Product Owner approval is pending. The exact author model ID is unavailable, so the repository's formal distinct-model gate remains pending before implementation.

The first read identified recovery of pending validations after abrupt process death. The final revision requires bounded recovery and rejection of stale completion, and distinguishes OpenAPI 3.1 null unions from 3.0 nullability. The reviewer rechecked the final blob and the tagged validator documentation. This was document verification. The toolchain integration fixture and native/Wasm PoC remain future work.

## Subsequent independent review

Reviewed blob (Git SHA-1): `c2ace4a27544af483ee51a27d069df16c2049c98`. Reviewer model selected for the independent read: `gpt-6.2-astra`. Author's exact serving model remains unavailable. Verdict: changes requested. Findings remain open on the reviewed text.

- High — lines 91, 123 and 136 need acceptance checks for warning about unsent edits and cancelling logout, preserving the session and work. Verify delayed writes cannot expose records after logout.
- High — the same sections should carry the brief's selective guest-transfer guarantees into acceptance checks: retain unselected and unacknowledged originals; replay after a lost acknowledgement must avoid duplication or loss.
- Medium — line 9 narrowly supersedes one section while the earlier expanded scope also specifies bundled publication and excludes a hosted database in Proposed Design and Alternatives. Mark exactly the conflicting clauses in both specs.
- Medium — lines 99–117 and 138 put three independently delivered capabilities behind one Delta archive step. Assign each Delta to its implementing PR and capability, or delegate those Deltas to the execution specs before implementation.

## Corrected revision submitted for independent review

Candidate specification blob: `d7f10b1ffad0031970bf30fa69f5b4c3010dbad1`. Revision author: Codex (GPT-6 family, exact serving model ID unavailable). The preceding verdicts apply to the earlier blob. The following entries record the author's dispositions. Independent verification and Product Owner approval are separate gates.

| Finding on the earlier blob | Disposition in the candidate |
|---|---|
| High — cancelling logout and delayed private writes | [Private learning contracts and acceptance ownership](../2026-12-04-full-stack-foundations.md#private-learning-contracts-and-acceptance-ownership) assigns the warning, cancellation with session and work intact, confirmed logout cleanup and late-write isolation to the future account sessions and profile isolation spec. |
| High — partial guest import and lost acknowledgement | [Selective guest transfer in the same ownership table](../2026-12-04-full-stack-foundations.md#private-learning-contracts-and-acceptance-ownership) requires selection of records and destination, retention of unselected and unacknowledged originals, and safe replay after a committed transfer loses its acknowledgement. Persistent Learning owns the feature tests. |
| Medium — incomplete supersession | The matching opening annotations in the [foundations](../2026-12-04-full-stack-foundations.md) and [expanded platform](../2026-12-04-expanded-learning-platform.md) identify the conflicting clauses in Proposed Design, Alternatives and Shared evaluation contract and architecture impact. Both historical specs retain their paths. |
| Medium — shared Delta archive | [Capability ownership for future Deltas](../2026-12-04-full-stack-foundations.md#capability-ownership-for-future-deltas) assigns the three observable requirements to separate runtime, catalog and final-validation execution specs. Each implementation PR archives only its delivered requirements. The E06 PoC and fixtures do not publish those records. |

The [coverage clarification in #2](https://github.com/zocimek/pudelkowo/issues/2) is reflected under **100% meaningful unit coverage**. The [Goose acceptance criteria in #3](https://github.com/zocimek/pudelkowo/issues/3) are reflected in [Data access and migrations](../2026-12-04-full-stack-foundations.md#data-access-and-migrations). These describe future checks. This revision changes documentation only.

Fresh-context review of candidate blob `d7f10b1ffad0031970bf30fa69f5b4c3010dbad1`: **approve, no material findings**. The reviewer verified all four dispositions against the revised architecture. Reviewer model requested through the review runner: `gpt-6.1-sol`; the reviewer could not independently attest its serving model ID. The author's exact serving model ID is also unavailable. The content review is complete; the formal distinct-model gate in [SDLC](../../../SDLC.md#specification-review) and Product Owner approval remain pending before implementation.

## Issue #2 implementation decision, 2026-12-08

[Reviewed specification](../2026-12-04-full-stack-foundations.md) at main `ad6eff91842a7914922fb00ee1ba02fb0e874bef8cc87a3dbcf69ccc9bb20395`. Git blob SHA-1 `d7f10b1ffad0031970bf30fa69f5b4c3010dbad1`, Git blob SHA-256 `9d2648659389476d5191edb9d5b769417052304040e510bac186727819eddec2`. The historical author is recorded as Codex, GPT-6 family. The exact serving model ID is unknown.

The Product Owner granted a one-time exception for the missing historical author model ID for this blob and the [companion blob](2026-12-04-full-stack-development-baseline-review.md#issue-2-implementation-decision-2026-12-08), solely for issue #2. The owner accepts these versions as the basis for #2 and authorizes phase 1 once a single independent Claude Opus review approves both verified blobs individually and leaves no open material findings. A change to either specification requires review of the new blob and a new owner decision. This authorization ends at phase 1 acceptance. Merge requires separate authorization for the current HEAD.

Claude Code session `ecd831fc-df9e-4b05-9538-a6a7e9005c99` completed one independent, fresh-context OM design review of both documents. The reviewer identified itself as `claude-opus-5-5`, confirmed by the CLI model usage record. The reviewer inspected the clean checkout read-only. The runner verified its file bytes against both Git hash formats.

**Verdict: approve.** The reviewer confirmed the logout cancellation and late-write contract, selective transfer and acknowledgement replay, the supersession annotations, and the per-capability Delta assignments. The per-file Go coverage wording matches the owner's clarification. Issue #3 owns the schema compatibility check. Later changes to Orbita, theme storage, Storybook and the allowed generator package produce no material conflict for #2. No material findings remain on this blob.

The companion baseline received **request changes**. The joint phase 1 condition remains unsatisfied.

The [subsequent Product Owner decision on PR #57](https://github.com/zocimek/pudelkowo/pull/57#issuecomment-7528121328) accepted Git blob SHA-1 `d7f10b1ffad0031970bf30fa69f5b4c3010dbad1` and the complete issue #2 plan at `a1cf688`. It closes the prior pending owner decision for this execution. Merge requires a separate decision on the final PR head.
