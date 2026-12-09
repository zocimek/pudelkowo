# Shared-device exit (partial #36)

Issue: https://github.com/zocimek/pudelkowo/issues/36
Branch: feat/36-shared-exit
Base: PR #67 at 374e543a0e673aabfeae42ad8f1fb26a907e93b1394c2f0494d8e1ec1ba9a170, after #65 and #64.
Source: [Accepted Accounts, Profiles & Application Shell](../../specs/2026-12-07-accounts-profiles-application-shell.md).
Verified stacked application head: `0b9e4bc8a978c162ca592e197a4ce545857c22d36d71741e1b9a5e865cc63bbc`. [Exact-head checks and review](HANDOFF.md#logout-timeout-and-exact-head-qa).

| Step | Acceptance | Status |
| --- | --- | --- |
| EXIT-1 | Implement durable per-session pending logout and safe memory-only fallback, immediate concealment and guest navigation, a 30-second logout request timeout, and session-scoped retry and completion. | implemented, original Opus approval at `2880c3a`, stacked review pending |
| EXIT-2 | Verify storage denial, BFCache, reload, two tabs, late responses and subsequent login in the production browser shell. Real pending learning writes remain with open #36. | verified at `2880c3a`, [15 shared-exit and 3 individual-access live cases passed](HANDOFF.md#logout-timeout-and-exact-head-qa) |

Q05/Q06 real cohort and retention decisions remain open. Astra verifies commits and gates, Sol implements, Opus independently reviews each phase. Merge after #67 and only on separate owner approval.
