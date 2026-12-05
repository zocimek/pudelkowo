# Go/WASM runtime experiment specification review

Reviewed file: [Execution specification for E06-S04](../2026-12-05-go-wasm-runtime-experiment.md). Reviewed Git blob (SHA-1): `aa56ff593c03e54cf75c4e423e22e6f973b059a8`. The same bytes in the publication repository have Git SHA-256 `3795ad0fa3b67b3a477a8ef5454e3ce008fc4eeda00f6662a7a51148b428cd0a`.

Author: Codex, GPT-6 family. The exact author model ID was unavailable. Fresh-context reviewer selected by the runner: `gpt-6.1-sol`. The reviewer received the spec path alone and could not independently attest its serving model ID.

**Content verdict: proceed, no material findings.** The reviewer checked the single decision scope, all 14 reference rows, silent-loop cap, Stop quiescence, fresh restart, per-engine/cache reductions, invalid versus failed trials, compatibility and corrected foundations. External version/source inspection was performed by the author. The review covered the written design.

The Product Owner chose cooperative batching with acknowledgement at the interactive skeleton gate. Final owner approval and formal distinct-model evidence remain pending under [SDLC](../../../SDLC.md#specification-review). The [foundations handoff](2026-12-04-full-stack-foundations-review.md) records its separate gate. No implementation or measurements took place.

## Claude Opus 5.5 review and owner dispositions

Independent reviewer `claude-opus-5-5` requested changes on the SHA-1 blob above, PR head `26bb38ae`. GitHub records the review as a comment from the PR author's account. The written verdict was **revise and re-review**. The Product Owner accepted all eight recommendations and selected the load and invalidation rules in [D07](../research/decisions/D07-runtime-experiment-reference.md). [Original review](https://github.com/zocimek/pudelkowo/pull/10#pullrequestreview-6199257538)

| Finding | Disposition in the revision |
|---|---|
| High — mostly idle timed loop | Immediate MessageChannel tasks, at most 256 instructions and one queued token. Save batch and gap timings, rate and duty cycle. Interpret results at achieved load with no duty floor. |
| High — incomplete browser memory account | Browser launcher joins the delegated leaf before exec. Verify process roles, membership and permissions, Noble HWE and both peak descriptors. Save stat/events and swap evidence. The physical machine and 128 MiB gate are unchanged. |
| Medium — caps below the batch boundary | Hand-derived 32/256/257/600 loop cases and A at cap 3/4 in repeated Step and Run on both adapters. |
| Medium — ambiguous quiescence/readback | Watch starts at Stopped receipt. Sequence all run messages and accept pre-acknowledgement progress. A read-only second Stop returns live Go state, exact output and count. |
| Medium — failed samples and unlimited replacement | Any valid functional failure vetoes Go. Rank failed applicable latencies over threshold and preserve raw observations. Fourth invalid pair per engine ends replacement as inconclusive. |
| Medium — target coverage and CI | Native handwritten Go under #2, target vet/build for the binding, exact mechanical exclusions, handwritten TS in the existing per-file Vitest gate. Functional CI and physical evaluation have separate results. |
| Low — environment manifest | Record actual display backend, compositor, session and kernel. The server counts completed compressed response bodies per asset. |
| Low — edition and fixture attribution | Research owns the rows. Finalist programs 2.1, 2.3 and 2.4 support the adjacent box-output case. |

## Revised candidate for independent re-review

Specification Git SHA-256: `a4195f8996682058819e8064e43b6e082f2deb612c9f4e57defbaaef6816c4c6`. Revision author: Codex, GPT-6 family, exact model ID unavailable. Supplementary fresh-context reviewer selected by the runner: `gpt-6.1-sol`. Verdict: keep, no material findings on the revised spec, D07 and research. **Claude Opus 5.5 re-review of this revision is pending.** Acceptance of the review direction and D07 amendments does not supply final implementation approval.

Verified the seven budget rows against the previous version, the candidate's local document links and current repository gates. Local application checks passed (20 unit, one integration and six browser tests). Hardware, kernel capabilities on the physical machine, performance and Go/WASM parity await the experiment.
