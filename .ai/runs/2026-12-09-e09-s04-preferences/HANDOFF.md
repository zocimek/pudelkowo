# E09-S04 preference handoff

The owner authorized active-profile preferences from #33. All Steps (PREF-1 to PREF-3) are done. PR #67 is complete. It is synced with `main` after #64 and #65 merged, and it targets `main`. Code head `6c59f8f` has an independent APPROVE. Browser QA on `36eeda0` failed item 6 (focus after a page-cache Back when the profile and guest languages differ); the 2026-12-10 fix keys restored controls by a language-independent `focusKey` (see [NOTIFY.md](NOTIFY.md)). The PR waits for an independent review of that fix, exact-head CI, fresh human QA (`needs-qa`) and the owner's separate merge authorization for the exact HEAD.

## PREF-1 contract

[Profile preferences v1](../../../contracts/profile-preferences/v1/README.md) defines the typed GET/POST wire shape, the context headers, the activity marker, storage ownership and the localized UI recovery rules. The additive generation-1 migration `20261209000300` leaves existing profiles unset. The preference callback receives the live account and profile under FAM-2 authorization and commits its write together with any qualifying activity. A stale writer fails with `409 context_changed` before any update. A deferred commit failure rolls back both the language and the activity.

## PREF-2 and PREF-3 outcome

- The shell applies the saved PL/EN to the authorized active profile only, keeps the guest language in `pudelkowo-language`, conceals private state during revalidation, and recovers failed or interrupted saves through a passive read in the same scope. This includes recovery across a peer-tab context notice.
- After the learner's own successful retry from the denial state, keyboard focus returns to the restored "Profile language" control. Navigation and passive recovery never move focus.
- Review history before the sync: [checkpoint-pref-2-checks.md](checkpoint-pref-2-checks.md).

## Sync with `main` and session contract

- The four owner-accepted integration decisions and every review round are recorded in [NOTIFY.md](NOTIFY.md).
- Each preference request and result passes the session's deadline and exit gate. A successful interactive request renews the deadline once.
- Final gate at code head `6c59f8f`: [final-gate-checks.md](final-gate-checks.md).
- Follow-ups:
  - #72: notification boundaries already present on `main`.
  - #71: the tracker SHA-256 lock fix.

## Next

1. Exact-head CI must be green.
2. A human QA reviewer follows the manual QA checklist on PR #67 on the current HEAD and adds `qa-approved` or `qa-failed`.
3. The owner gives a separate merge authorization for that exact HEAD.
4. Leave #33 open for learning records, history and material revision dependencies.

Known environment notes:

- Run each live suite in a fresh QA environment, because a combined run exhausts the client sign-in quota.
- `VITE_FAMILY_ACCESS` defaults to `true` when the launcher is given `--accounts`.
- The session-expiry suite needs `--session-idle 120` (any value from 60 to 180).
