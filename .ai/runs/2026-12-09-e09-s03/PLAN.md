# Explicitly authorized synthetic family

Issue: https://github.com/zocimek/pudelkowo/issues/32
Branch: feat/32-family-profiles
Base: review/e09-s02 at 96886e0a73d268aa57f8f9e28eecb8a29b8cfec46761699de3fda455daee1dbc (PR #64), integrated before the unified sign-in contract.
Source: [Accepted Accounts, Profiles & Application Shell](../../specs/2026-12-07-accounts-profiles-application-shell.md).

| Step | Acceptance | Status |
| --- | --- | --- |
| FAM-1 | Publish additive family contract and compatible migration on top of the stable session contract, including empty picker, aliases, grants and context transitions. | Opus approved 7dbd2a0, minor findings addressed |
| FAM-2 | Implement family activation, creation, selection, re-confirmation and isolation. Verify idempotent retries, cross-account denial and two tabs in real PostgreSQL. | verified with PostgreSQL and checkout rollback smoke, final review pending |
| FAM-3 | Integrate accessible PL/EN family UI, checkout-owned synthetic QA and end-to-end evidence. | Implementation verified at signed `8dffe4c` with green CI and Opus approval. Findings 1 and 2 addressed in the signed local follow-up. Owner QA and merge authorization pending. |

Q05/Q06 real cohort and retention decisions remain open. Astra verifies commits and gates, Sol implements, Opus independently reviews each phase. Merge after #64 and only on separate owner approval.
