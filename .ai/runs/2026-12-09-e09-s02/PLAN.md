# E09-S02 individual access

Issue: https://github.com/zocimek/pudelkowo/issues/31
Branch: review/e09-s02
Base: 2e33c9740e9a03f7329cf4991ae4cb923507bb58c8625a3b3dfc3d7755f41699
Source: [Accounts, Profiles & Application Shell](../../specs/2026-12-07-accounts-profiles-application-shell.md), approved blob 8983d011109cd777e628200c96c134eff3628531c791a40cfd08f1f4df45c72d.

The owner approved all four phases of the Accounts, Profiles & Application Shell specification. Deliver #31 first in PR #64. Each task has one implementer. Review each phase independently at the integrated HEAD.

| Phase | Step | Acceptance | Status |
| --- | --- | --- | --- |
| 1 | ACC-1 | Optional account entry and return to original guest route under production subpath, PL/EN and keyboard access with unavailable API or denied storage. | done, Opus approved corrections at 9297b7e |
| 2 | ACC-2.1 | Versioned individual identity API, generated bindings, additive schema, constraints and migration compatibility. | done, c6fc8bc integrated across a5def5f and 7ff90b7 |
| 2 | ACC-2.2 | QA-only individual enrollment with test mail, atomic activation and reset, bounded attempts, concurrency, retries and revocation. Test against PostgreSQL. | done, handlers c7c4af1; HTTP/PostgreSQL verified |
| 2 | ACC-2.3 | Password login, cookie and CSRF, own-profile discovery, idle/absolute and trust bounds, activity, exit and current-password revocation of other sessions. | done, integrated 35661bd |
| 2 | ACC-2.4 | Production shell wired through the same-origin API to PostgreSQL in isolated QA. Verify activation, login, reset and revocation with synthetic accounts, preserve guest routes; record delivered Delta and full CI. | implemented; final exact-head CI, re-review and owner QA pending |
| 2 | ACC-2.4-review-fix | Resolve the independent GPT sol review: discard a login reply that straddles a cross-tab change or exit, conceal the account while a credential change is revalidated, and remount private controls on each session/context generation. | done |
| 2 | ACC-2.4-review-fix-2 | Resolve the GPT sol re-review: recheck the durable exit marker and same-tab credential changes before applying a login reply, rediscover a newer login after the overlapping exit is acknowledged, and keep focus on the Account heading when replacement remounts its controls. | done |
| 2 | ACC-2.4-review-fix-3 | Resolve the second GPT sol re-review: any transition during sign-in, including pagehide, ends in concealed discovery whatever the reply was, and a logout conflict for an older session rediscovers the live session instead of replacing its UI. | done |
| 2 | ACC-2.4-review-fix-4 | Resolve the third GPT sol re-review: never resend an acknowledged exit whose marker storage refused to remove, and rediscover a session another tab announces while an older exit is pending. | done |
| 2 | ACC-2.4-review-fix-5 | Resolve the fourth GPT sol re-review: remember every acknowledged exit so successive unremovable markers cannot block sign-in, and ignore a delayed notice for an exit this document already completed. | done |
| 2 | ACC-2.4-expiry | Conceal the account UI at the service idle/absolute deadline (GPT sol finding 2). The owner chose a single server-computed effective `OwnSession.expiresAt` (2026-12-09). | superseded by the three steps below |
| 2 | ACC-2.4-expiry-spec | Minimal spec, Delta and v1 contract change: optional additive `OwnSession.expiresAt` (the earlier of the idle and absolute deadlines on the service clock), a local deadline derived from the response `Date` header, concealment at the deadline and on wake, renewal through passive discovery, cross-tab adoption, and fallback for older clients and servers. Independent spec review by Astra. | done, Astra spec review recorded in NOTIFY |
| 2 | ACC-2.4-sync-main | Merge `origin/main` (QA npm entry points from #69) and resolve the conflicts. | todo |
| 2 | ACC-2.4-expiry-impl | Service returns `expiresAt` from login and discovery. Regenerate the Go and TypeScript bindings. The shell deadline timer reuses the existing conceal and revalidate paths, with wake checks, binding-scoped timers, renewal discovery and a cross-tab notice. Tests cover the three owner cases and the fallback. | todo |
| 3 | ACC-3 (#32, separate PR after stable #31 session contract) | Synthetic family with explicit manager grant. Create and select authorized aliases, idempotent retry, isolate siblings, require fresh confined proof and deny stale requests. Verify in browser and database. | in-progress, [PR #65](https://github.com/zocimek/pudelkowo/pull/65) |
| 4 | ACC-4.1 (#33, separate partial PR) | Active profile language, storage ownership, error/retry and delayed save during switch. Depend on #32 for family contexts. Leave learning records and material revisions on open #33. | in-progress, [PR #67](https://github.com/zocimek/pudelkowo/pull/67) |
| 4 | ACC-4.2 (#36, separate partial PR) | Shared-device exit, guest return, Back/BFCache, reload, offline intent, denied storage, stale replies and a newer login. Leave real pending learning writes on open #36. | in-progress, [PR #66](https://github.com/zocimek/pudelkowo/pull/66) |

Record actual branch, base SHA, merge order and claim before each dependent implementation. Freeze the session contract first. Run disjoint tasks in separate worktrees. Public enrollment stays closed. Q05 blocks real cohort enrollment, guardian authority and third-party recovery. Recommendation: use explicitly authorized synthetic fixtures until the owner and qualified reviewer resolve each real cohort. Q06 blocks live private-data retention, durable private copies and erasure policy. Recommendation: restrict testing to disposable synthetic data until operator and owner approval. Before claiming acceptance verify expired sessions, failed recovery and late replies reveal no private data. Use existing Q05/Q06 gates for real cohorts and durable private data.

Astra verifies each commit and gate. A fresh Claude Opus session independently reviews each phase at its exact HEAD. Record owner questions with recommendations and continue independent work. Morning report: PR/HEAD, verified browser-to-database journeys, CI and review, shortest manual QA, unfinished steps. Merge requires separate authorization.
