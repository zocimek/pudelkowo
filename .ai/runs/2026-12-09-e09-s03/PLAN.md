# Explicitly authorized synthetic family

Issue: https://github.com/zocimek/pudelkowo/issues/32
Branch: feat/32-family-profiles
Base: review/e09-s02 at 96886e0a73d268aa57f8f9e28eecb8a29b8cfec46761699de3fda455daee1dbc (PR #64), integrated before the unified sign-in contract.
Source: [Accepted Accounts, Profiles & Application Shell](../../specs/2026-12-07-accounts-profiles-application-shell.md).

## Tasks

> Authoritative status table. `Status` is `todo` or `done`. Migrated from the earlier acceptance table on resume; acceptance criteria are kept below.

| Phase | Step                | Title                                                                 | Exec   | Status | Commit  |
| ----- | ------------------- | --------------------------------------------------------------------- | ------ | ------ | ------- |
| 1     | FAM-1               | Additive family contract and compatible migration                     | inline | done   | 7dbd2a0 |
| 2     | FAM-2               | Family activation, creation, selection, re-confirmation and isolation | inline | done   | 1a4d366 |
| 3     | FAM-3               | Accessible PL/EN family UI, synthetic QA and end-to-end evidence      | inline | done   | 8dffe4c |
| 3     | FAM-3-review-fix    | Proof expiry tests (finding 1), focus note (finding 2)                | inline | done   | a6ca1b9 |
| 3     | FAM-3-review-fix-2  | Wall-clock jump coverage and focus note for Codex sol findings        | inline | done   | d261846 |
| 4     | SYNC-1              | Retarget to main and merge late #64 session expiry                    | inline | done   | 0355f09 |
| 4     | SYNC-1-fix          | Arm session expiry after family-aware sign-in                         | inline | done   | 00336af |
| 4     | SYNC-1-review-fix   | Conceal family views at the session deadline                          | inline | done   | 2b4a677 |
| 4     | SYNC-1-review-fix-2 | Keep learned family deadlines, refuse expired transitions             | inline | done   | 8b7e281 |
| 4     | SYNC-1-review-fix-3 | Check the carried deadline before headerless transitions              | inline | done   | acea122 |
| 4     | SYNC-1-review-fix-4 | Let a replacement family sign-in use its own deadline                 | inline | done   | 1ce1341 |

## Acceptance

| Step  | Acceptance                                                                                                                                                         |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FAM-1 | Publish additive family contract and compatible migration on top of the stable session contract, including empty picker, aliases, grants and context transitions.  |
| FAM-2 | Implement family activation, creation, selection, re-confirmation and isolation. Verify idempotent retries, cross-account denial and two tabs in real PostgreSQL.  |
| FAM-3 | Integrate accessible PL/EN family UI, checkout-owned synthetic QA and end-to-end evidence. Owner QA and merge authorization remain human gates outside this table. |

Q05/Q06 real cohort and retention decisions remain open. Astra verifies commits and gates, Sol implements, Opus independently reviews each phase. Merge after #64 and only on separate owner approval.
