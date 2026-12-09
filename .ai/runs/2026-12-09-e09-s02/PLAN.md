# E09-S02 individual access

Issue: https://github.com/zocimek/pudelkowo/issues/31
Branch: review/e09-s02
Base: 2e33c9740e9a03f7329cf4991ae4cb923507bb58c8625a3b3dfc3d7755f41699
Source: [Accounts, Profiles & Application Shell](../../specs/2026-12-07-accounts-profiles-application-shell.md), approved blob 8983d011109cd777e628200c96c134eff3628531c791a40cfd08f1f4df45c72d.

The owner's overnight instruction authorizes phases 1 and 2 of the accepted specification. Each task has one implementer. Review each phase independently at the integrated HEAD.

| Phase | Step | Acceptance | Status |
| --- | --- | --- | --- |
| 1 | ACC-1 | Optional account entry and return to original guest route under production subpath, PL/EN and keyboard access with unavailable API or denied storage. | implemented, review pending at e2722bf |
| 2 | ACC-2.1 | Versioned individual identity API, generated bindings, additive schema, constraints and migration compatibility. | in-progress |
| 2 | ACC-2.2 | QA-only individual enrollment with test mail, atomic activation and reset, bounded attempts, concurrency, retries and revocation. Test against PostgreSQL. | pending |
| 2 | ACC-2.3 | Password login, cookie and CSRF, own-profile discovery, idle/absolute and trust bounds, activity, exit and current-password revocation of other sessions. | pending |
| 2 | ACC-2.4 | Production shell wired through the same-origin API to PostgreSQL in isolated QA. Verify activation, login, reset and revocation with synthetic accounts, preserve guest routes; record delivered Delta and full CI. | pending |

Public enrollment stays closed. Defer family management, scoped preference editing, full shared-device exit and pending-write recovery to the subsequent specification phases. Before claiming acceptance verify expired sessions, failed recovery and late replies reveal no private data. Use existing Q05/Q06 gates for real cohorts and durable private data.

Astra verifies each commit and gate. A fresh Claude Opus session independently reviews each phase at its exact HEAD. Record owner questions with recommendations and continue independent work. Morning report: PR/HEAD, verified browser-to-database journeys, CI and review, shortest manual QA, unfinished steps. Merge requires separate authorization.
