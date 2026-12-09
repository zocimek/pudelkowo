# Explicitly authorized synthetic family

Issue: https://github.com/zocimek/pudelkowo/issues/32
Branch: feat/32-family-profiles
Base: review/e09-s02 at a13789850cfce0d583fdad75354f104714d70a200e869b819bcf50c1b804cb42 (PR #64). Refresh from the verified predecessor before final QA and exact-head review.
Source: [Accepted Accounts, Profiles & Application Shell](../../specs/2026-12-07-accounts-profiles-application-shell.md).

| Step | Acceptance | Status |
| --- | --- | --- |
| FAM-1 | Publish additive family contract and compatible migration on top of the stable session contract, including empty picker, aliases, grants and context transitions. | review corrections implemented, re-review pending |
| FAM-2 | Implement family activation, creation, selection, re-confirmation and isolation. Verify idempotent retries, cross-account denial and two tabs in real PostgreSQL. | pending |
| FAM-3 | Integrate accessible PL/EN family UI, checkout-owned synthetic QA and end-to-end evidence. | pending |

Q05/Q06 real cohort and retention decisions remain open. Astra verifies commits and gates, Sol implements, Opus independently reviews each phase. Merge after #64 and only on separate owner approval.
