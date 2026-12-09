# E09-S04 active profile preferences

Refs #33 (partial). Integrated base: PR #65 at 1a4d366269cefe6447f0bfd17c24658d884994e319f636ae303ebdda953bdfc1, after PR #64. Source: [accepted specification](../../specs/2026-12-07-accounts-profiles-application-shell.md).

| Step | Acceptance | Status |
| --- | --- | --- |
| PREF-1 | Versioned profile-scoped read/write, additive migration, atomic expected session/context and authorized active profile checks. Individual and family support. | implemented, review pending |
| PREF-2 | PL/EN UI with guest fallback and separate guest storage, visible pending/success/error/retry, stale-response rejection, actual permitted user activity. | implemented, see [frontend checks](checkpoint-pref-2-checks.md), integrated review in progress |
| PREF-3 | Real browser-to-database tests across two profiles and two tabs for failure and delayed acknowledgement. Record delivered Delta and obtain independent exact-head review. | real browser verification in progress |

Leave #33 open for learning records, history and material revision dependencies. Use disposable synthetic accounts only. No live retention or guardian decisions. Merge only after #65 with separate owner approval.
