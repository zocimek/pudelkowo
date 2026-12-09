# E09-S02 individual access

Issue: https://github.com/zocimek/pudelkowo/issues/31
Branch: review/e09-s02
Base: 2e33c9740e9a03f7329cf4991ae4cb923507bb58c8625a3b3dfc3d7755f41699
Source: [Accounts, Profiles & Application Shell](../../specs/2026-12-07-accounts-profiles-application-shell.md), approved blob 8983d011109cd777e628200c96c134eff3628531c791a40cfd08f1f4df45c72d.

| Step | Acceptance | Status |
| --- | --- | --- |
| ACC-1 | Optional account entry and return to original guest route under production subpath, PL/EN and keyboard access with unavailable API or denied storage. | in-progress |
| ACC-2 | Versioned contract, additive migrations, atomic individual account activation and reset, bounded attempts, test mail, concurrency and failure recovery. | pending |
| ACC-3 | Individual session and profile locale, scoped security settings, activity/expiry, current-password revocation, trusted choice and isolation across accounts and tabs. | pending |
| ACC-4 | Guest-safe online/offline logout, storage failures, reauthentication, BFCache and late-response checks. Archive delivered Delta, run all CI and manual QA. | pending |

Use synthetic accounts and a local test mailbox. Keep real enrollment and recovery gated by cohort-specific Q05 and operational Q06. Family management and learning-record writes belong to their owning stories. Astra verifies each commit and gate. A fresh Claude Opus session independently reviews each phase at its exact HEAD. Owner QA and merge authorization are separate.
