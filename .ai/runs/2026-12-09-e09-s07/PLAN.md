# Shared-device exit (partial #36)

Issue: https://github.com/zocimek/pudelkowo/issues/36
Branch: feat/36-shared-exit
Base: PR #67 at 374e543a0e673aabfeae42ad8f1fb26a907e93b1394c2f0494d8e1ec1ba9a170, after #65 and #64.
Source: [Accepted Accounts, Profiles & Application Shell](../../specs/2026-12-07-accounts-profiles-application-shell.md).
Verified stacked application source: `0b9e4bc8a978c162ca592e197a4ce545857c22d36d71741e1b9a5e865cc63bbc`. [Stacked validation and review](HANDOFF.md#integrated-family-and-profile-preferences).

| Step | Acceptance | Status |
| --- | --- | --- |
| EXIT-1 | Implement durable per-session pending logout and safe memory-only fallback, immediate concealment and guest navigation, a 30-second logout request timeout, and session-scoped retry and completion. | implemented, Opus approved stacked PR head `2f26266` |
| EXIT-2 | Verify storage denial, BFCache, reload, two tabs, late responses and subsequent login in the production browser shell. Real pending learning writes remain with open #36. | `0b9e4bc` passed 15 exit, 6 family, 9 preferences, 3 individual and 18 shared cases. [Exact PR #66 evidence at `2f26266`](https://github.com/zocimek/pudelkowo/pull/66#issuecomment-7537906482). |

Q05/Q06 real cohort and retention decisions remain open. Astra verifies commits and gates, Sol implements, Opus independently reviews each phase. Merge after #67 and only on separate owner approval.
