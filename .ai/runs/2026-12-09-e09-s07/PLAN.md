# Shared-device exit (partial #36)

Issue: https://github.com/zocimek/pudelkowo/issues/36
Branch: feat/36-shared-exit
Base: PR #67 at 8b1f10eb028d302c2bc99f2953181c40b0caf8783fd1e386453e93474f3c897a, after #65 and #64.
Source: [Accepted Accounts, Profiles & Application Shell](../../specs/2026-12-07-accounts-profiles-application-shell.md).
Earlier verified stacked PR #66 head: `a2f97d567552ccf1eab48cb4691d0d878f7b575fb4268d56aae5c2608238ec8f` (signed). [Exact-head QA](https://github.com/zocimek/pudelkowo/pull/66#issuecomment-7545164490)

| Step | Acceptance | Status |
| --- | --- | --- |
| EXIT-1 | Implement durable per-session pending logout and safe memory-only fallback, immediate concealment and guest navigation, a 30-second logout request timeout, and session-scoped retry and completion. | implemented, Opus approved stacked PR head `2f26266` |
| EXIT-2 | Verify storage denial, BFCache, reload, two tabs, late responses and subsequent login in the production browser shell. Real pending learning writes remain with open #36. | `a2f97d5` passed 15 exit, 6 family, 9 preferences and 3 individual live cases. Owner verified the guest focus correction for both account kinds. The guest reconnect and temporary discovery outage follow-up addressed Opus F1–F4 and passed both native Chromium journeys. [Handoff](HANDOFF.md#guest-draft-review-follow-up) |
| EXIT-2 owner settings correction | Keep profile language, security and session actions distinct. Provide one signed-in learning return and expose the active profile in compact navigation. | Application and browser gates passed. Owner accepted the Orbita language-and-return journey on the served build. [Handoff](HANDOFF.md#owner-settings-correction) |
| EXIT-2 published Opus follow-up | Restore individual settings focus and language disclosure after same-context revalidation, preserve the guest form on passive throttling, and correct the language summary markup. | Findings addressed. Astra owns the signed-head comparison and review. [Dispositions](HANDOFF.md#published-opus-follow-up) |

Q05/Q06 real cohort and retention decisions remain open. Astra verifies commits and gates, Sol implements, Opus independently reviews each phase. Merge after #67 and only on separate owner approval.
