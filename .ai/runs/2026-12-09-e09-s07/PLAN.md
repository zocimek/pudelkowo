# Shared-device exit (partial #36)

Issue: https://github.com/zocimek/pudelkowo/issues/36
Branch: feat/36-shared-exit
Base: PR #64 at ea3167bdfd5c0fccd29b568c5089fe0e33f881e083bda24c591cde9e848f07b0, integrated at f104ef2b6e2b57496fdcb72d3d261f310f9d08550557cbbd737ae594e7f85179.
Source: [Accepted Accounts, Profiles & Application Shell](../../specs/2026-12-07-accounts-profiles-application-shell.md).
Verified application head: `2880c3a85fc4ccf9215631d03b468eeb8764216ea790b5560992d53c09a2e3b8`. [Exact-head checks and review](HANDOFF.md#logout-timeout-and-exact-head-qa).

| Step | Acceptance | Status |
| --- | --- | --- |
| EXIT-1 | Implement durable per-session pending logout and safe memory-only fallback, immediate concealment and guest navigation, a 30-second logout request timeout, and session-scoped retry and completion. | implemented, checks passed, Opus approved `2880c3a` |
| EXIT-2 | Verify storage denial, BFCache, reload, two tabs, late responses and subsequent login in the production browser shell. Real pending learning writes remain with open #36. | verified at `2880c3a`, [15 shared-exit and 3 individual-access live cases passed](HANDOFF.md#logout-timeout-and-exact-head-qa) |

Q05/Q06 real cohort and retention decisions remain open. Astra verifies commits and gates, Sol implements, Opus independently reviews each phase. Merge after #64 and only on separate owner approval.
