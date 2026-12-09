# Shared-device exit (partial #36)

Issue: https://github.com/zocimek/pudelkowo/issues/36
Branch: feat/36-shared-exit
Base: review/e09-s02 at a13789850cfce0d583fdad75354f104714d70a200e869b819bcf50c1b804cb42 (PR #64). Refresh from the verified predecessor before final QA and exact-head review.
Source: [Accepted Accounts, Profiles & Application Shell](../../specs/2026-12-07-accounts-profiles-application-shell.md).

| Step | Acceptance | Status |
| --- | --- | --- |
| EXIT-1 | Implement durable per-session pending logout and safe memory-only fallback, immediate concealment and guest navigation, idempotent reconnect and no stale session revocation. | implemented, local checks passed |
| EXIT-2 | Verify storage denial, BFCache, reload, two tabs, late responses and subsequent login in the production browser shell. Real pending learning writes remain with open #36. | pending |

Q05/Q06 real cohort and retention decisions remain open. Astra verifies commits and gates, Sol implements, Opus independently reviews each phase. Merge after #64 and only on separate owner approval.
