# E09-S04 active profile preferences

Refs #33 (partial). Integrated base: PR #65 at ff438940b4af3cc18887c3548ec2298c916c7967b30f011de6f091bf4da814a8, after PR #64. Source: [accepted specification](../../specs/2026-12-07-accounts-profiles-application-shell.md).

| Step | Acceptance | Status |
| --- | --- | --- |
| PREF-1 | Versioned profile-scoped read/write, additive migration, atomic expected session/context and authorized active profile checks. Individual and family support. | verified, Go lint and migration inventory corrected, final review pending |
| PREF-2 | PL/EN UI with guest fallback and separate guest storage, visible pending/success/error/retry, stale-response rejection, actual permitted user activity. | pending-save and offline-focus corrections verified locally, [Chromium regression corrected](checkpoint-pref-2-checks.md#chromium-ci-regression), exact-head CI and re-review pending |
| PREF-3 | Real browser-to-database tests across two profiles and two tabs for failure and delayed acknowledgement. Record delivered Delta and obtain independent exact-head review. | reconnect regression and Delta updated, exact-head re-review and owner QA pending |

Leave #33 open for learning records, history and material revision dependencies. Use disposable synthetic accounts only. No live retention or guardian decisions. Merge only after #65 with separate owner approval.
