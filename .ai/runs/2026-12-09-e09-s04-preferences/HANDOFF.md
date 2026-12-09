# E09-S04 preference handoff

The owner authorized active-profile preferences from #33. PREF-1 uses the committed FAM-2 learner transaction from the integrated PR #65 predecessor. Browser UI and manual QA continue under PREF-2 and PREF-3.

## PREF-1 contract

[Profile preferences v1](../../../contracts/profile-preferences/v1/README.md) defines the typed GET/POST wire shape, context headers, activity marker, storage ownership, and localized UI recovery rules. The additive generation-1 migration leaves existing profiles unset. UI work can follow the frozen contract at `6abe5f8adeb5d508c728fa25c15224429b80c8c9d1f3041a171bd103041d9c4c`. The integration merge kept that commit and moved the unpublished migration to `20261209000300` after family account security.

The preference callback receives the live account and profile under FAM-2 authorization and commits its write with any qualifying activity. PostgreSQL tests proved a stale writer waits behind a switch and fails, a deferred commit failure rolls back the saved language and activity, and a passive retry saves successfully. The upgrade retained existing access and enforced profile ownership. Unit cases exercise valid and rejected input, unset and saved data, database errors, and access middleware short circuits.

## PREF-2 and PREF-3 acceptance

The integrated application at `afa4633` passed 465 unit tests with 100% measured per-file coverage, 11 integration tests, the production build and 69/69 standalone browser tests. The original PREF-2 checkpoint records the isolated task branch. The integrated tree contains both the corrected migration inventory and the error variable naming required by CI. The family contract now links the QA migration target and the compatibility table protects profile preferences v1.

Live QA at `dfd91e0` passed 9/9 in Chromium, Firefox and WebKit against checkout-owned HTTPS, Go and PostgreSQL. The database held six first-learner PL rows, three second-learner EN rows and three individual PL rows. All six synthetic family grants were revoked. Focus was dispatched explicitly. The tests held the actual discovery and preference responses separately in each account mode. Guest EN remained until the current-context preference read restored PL. Go checks and the shared preview suite (18/18) also passed. See the [delivered capability and owner walkthrough](../../specs/capabilities/account-sessions-and-profile-isolation.md). The outstanding gates are final CI, independent Opus review and owner QA. Leave #33 open for learning records and material revisions.

The signed PR #67 re-review of `6850111` requested changes because Back or focus could lose an unacknowledged save and offline discovery could drop a failed save. The [pending-save checkpoint](checkpoint-pref-2-checks.md#pr-67-pending-save-recovery) records the correction, the accepted guest-language fallback during the passive read and the verification for the next exact-head review.

The [Chromium checkpoint](checkpoint-pref-2-checks.md#chromium-ci-regression) records the test race in job 148197970708 and the focus assertion that gates the keyboard save before Back. Exact-head CI, independent review and owner QA remain pending.

The live suite also signs out and signs in again with a new session for the family learner and the individual profile, and verifies that the saved PL returns from the server while the guest language stays EN (12/12 in Chromium, Firefox and WebKit).
