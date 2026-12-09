# Shared-device exit (partial #36)

Issue: https://github.com/zocimek/pudelkowo/issues/36
Branch: feat/36-shared-exit
Base: PR #67 at 685011102f52694cd41a10a2410fabff55c4f7fc19af43cffac0ac2cdfdb24b6, after #65 and #64.
Source: [Accepted Accounts, Profiles & Application Shell](../../specs/2026-12-07-accounts-profiles-application-shell.md).
Verified stacked PR #66 head: `a2f97d567552ccf1eab48cb4691d0d878f7b575fb4268d56aae5c2608238ec8f` (signed). [Exact-head QA](https://github.com/zocimek/pudelkowo/pull/66#issuecomment-7545164490)

| Step | Acceptance | Status |
| --- | --- | --- |
| EXIT-1 | Implement durable per-session pending logout and safe memory-only fallback, immediate concealment and guest navigation, a 30-second logout request timeout, and session-scoped retry and completion. | implemented, Opus approved stacked PR head `2f26266` |
| EXIT-2 | Verify storage denial, BFCache, reload, two tabs, late responses and subsequent login in the production browser shell. Real pending learning writes remain with open #36. | `a2f97d5` passed 15 exit, 6 family, 9 preferences and 3 individual live cases. The preceding cumulative preflight passed 501 unit, 11 integration and 87 static browser cases. Owner verified the guest sign-in draft correction on the preview for both account kinds. [Handoff](HANDOFF.md#stacked-head-and-guest-sign-in-draft-correction) |
| EXIT-2 owner settings correction | Keep profile language, security and session actions distinct. Provide one signed-in learning return and expose the active profile in compact navigation. | Application and browser gates passed. Owner accepted the Orbita language-and-return journey on the served build. [Handoff](HANDOFF.md#owner-settings-correction) |

Q05/Q06 real cohort and retention decisions remain open. Astra verifies commits and gates, Sol implements, Opus independently reviews each phase. Merge after #67 and only on separate owner approval.
