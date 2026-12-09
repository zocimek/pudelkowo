# E09-S04 active profile preferences

Refs #33 (partial). Base: feat/32-family-profiles at bd97c54d2edc849373bbd08cc3b10e7d71f645d98605212d50d48cd0d8bc05c6, PR #65, after PR #64. Source: [accepted specification](../../specs/2026-12-07-accounts-profiles-application-shell.md).

| Step | Acceptance | Status |
| --- | --- | --- |
| PREF-1 | Versioned profile-scoped read/write, additive migration, atomic expected session/context and authorized active profile checks. Individual and family support. | contract published, service pending |
| PREF-2 | PL/EN UI with guest fallback and separate guest storage, visible pending/success/error/retry, stale-response rejection, actual permitted user activity. | pending |
| PREF-3 | Real browser-to-database tests across two profiles and two tabs for failure and delayed acknowledgement. Record delivered Delta and obtain independent exact-head review. | pending |

Leave #33 open for learning records, history and material revision dependencies. Use disposable synthetic accounts only. No live retention or guardian decisions. Merge only after #65 with separate owner approval.
