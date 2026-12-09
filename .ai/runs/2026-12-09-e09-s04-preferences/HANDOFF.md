# E09-S04 preference handoff

The owner authorized active-profile preferences from #33. All Steps (PREF-1 to PREF-3) are done. PR #67 is complete and was synced with `main` after #64 and #65 merged (see the 2026-12-09 autopilot entry in [NOTIFY.md](NOTIFY.md)). It waits for exact-head CI, an independent re-review of the sync merge, fresh human QA (`needs-qa`), and the owner's separate approval to merge the exact HEAD.

## PREF-1 contract

[Profile preferences v1](../../../contracts/profile-preferences/v1/README.md) defines the typed GET/POST wire shape, the context headers, the activity marker, storage ownership and the localized UI recovery rules. The additive generation-1 migration `20261209000300` leaves existing profiles unset. The preference callback receives the live account and profile under FAM-2 authorization and commits its write together with any qualifying activity. A stale writer fails with `409 context_changed` before any update. A deferred commit failure rolls back both the language and the activity.

## PREF-2 and PREF-3 outcome

- The shell applies the saved PL/EN to the authorized active profile only, keeps the guest language in `pudelkowo-language`, conceals private state during revalidation, and recovers failed or interrupted saves through a passive read in the same scope. This includes recovery across a peer-tab context notice.
- After the learner's own successful retry from the denial state, keyboard focus returns to the restored "Profile language" control. Navigation and passive recovery never move focus.
- Review history and fixes: [checkpoint-pref-2-checks.md](checkpoint-pref-2-checks.md). Final gate at code head `8dfd7b8`: [final-gate-checks.md](final-gate-checks.md).
  - The independent Codex CLI review (`gpt-6.2-sol`) approved `8dfd7b8`.
  - Exact-head CI passed 8/8.
  - Live QA passed: preferences 12/12 (including restoration after a fresh sign-in), shared-device exit 15/15, family 8 passed with 4 skipped by design, individual 3/3.

## Next

1. An independent reviewer re-reviews the sync merge, especially `src/account/session.ts`.
2. A human QA reviewer follows the manual QA instructions on PR #67 again on the new HEAD and adds `qa-approved` or `qa-failed`.
3. The owner gives a separate merge authorization for the exact new HEAD of #67.
4. Leave #33 open for learning records, history and material revision dependencies.

Known environment notes:

- Run each live suite in a fresh QA environment, because a combined run exhausts the client sign-in quota.
- `VITE_FAMILY_ACCESS` defaults to `true` when the launcher is given `--accounts`.
