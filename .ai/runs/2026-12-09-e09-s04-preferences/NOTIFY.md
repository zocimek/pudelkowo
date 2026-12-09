# E09-S04 preference notifications

2026-12-09: Issue claim verified and a separate stacked worktree prepared. Keep guest and profile locale ownership distinct.

2026-12-09: Published the versioned preferences contract, generated bindings and additive migration for UI implementation. Verified contract lint and both generators. Next, bind the preference operations to the committed FAM-2 learner transaction and run the populated PostgreSQL and pipeline checks.

2026-12-09: Integrated PREF-1 with the verified FAM-2 parent and mounted the generated routes in supervised account QA. PostgreSQL verified a populated upgrade, explicit family grants, stale context denial, and rollback with a clean passive retry. PREF-2 and PREF-3 remain in their own tracking steps.

2026-12-09: The full PostgreSQL suite exposed a fixed migration inventory in the fresh-production-schema fixture. Added revision 00300 to the expected inventory. The targeted schema test now passes. Rerun the full suite and the committed OpenAPI gate.

2026-12-09: Corrected the preference test sentinel name for Staticcheck ST1012. The targeted lint and unit coverage checks passed. Run the full Go gate on the cumulative tip.

2026-12-09: Reproduced and corrected the PR #67 pending-save and offline-focus finding. The browser regression and live reconnect checks passed. Request independent review of the signed correction when the commit-specific gates finish.

2026-12-09: Reproduced the keyboard race from job 148197970708 with controlled event ordering in Linux Chromium. The E2E test now waits for destination focus before starting the save. See the [CI regression checkpoint](checkpoint-pref-2-checks.md#chromium-ci-regression).

2026-12-09: Added live checks that a fresh sign-in restores the saved profile language from the server for the family learner and the individual profile while the guest language stays EN. Owner-run live suite against the accounts environment at https://127.0.0.1:62225 passed 12/12 in 25.2 s (4 cases each in Chromium, Firefox and WebKit); application code is unchanged from `939afaf`. Changing the new family re-entry assertion to expect EN failed the Chromium family test at that line, then the file was restored. `npm run check` and `npm run build` passed. Next: exact-head CI and an independent Opus review.

2026-12-09: Fixed the PR #67 minor review finding. A peer context notice now keeps `preferenceContext()` suspended in both modes, so a failed or in-flight language save survives until rediscovery confirms the same scope. New App tests fail on the previous code and pass now. `npm run check`, `npm run build` and the 93 static E2E cases passed. The live suites are pending because the sandbox blocked the environment start (EPERM on `cert.pem`). Next: run the live suites outside the sandbox and request the independent Codex (GPT sol) review of the final head.

2026-12-09: Fixed the Codex review finding on `4b460a8`. After a learner-triggered retry of a preference denial succeeds, focus moves once to the "Profile language" summary. Passive recovery, a repeated denial and focus that already moved elsewhere are untouched. New App tests and a static E2E assertion cover this. `npm run check` (534 unit tests, 100% coverage) and `npm run build` passed. The static E2E suite and live suites are pending. Next: request Codex re-review of the signed commit.

2026-12-09: Reworked the denial-retry focus fix after the Codex re-review of `7872261` returned REQUEST CHANGES with three findings: a crash on learning routes, focus stolen after the learner moved it, and an intent not bound to its retry. The preference store now owns the intent: it is created by the learner's denial retry, becomes ready only when that exact request succeeds in its context, and is consumed once by the account-settings card on mount. Any failure, context change, route change or focus loss clears it, and a missing target can no longer throw. New App and store tests fail on `7872261` and pass now. `npm run check` and `npm run build` passed. Browser E2E, live QA and the Codex re-review are pending.

2026-12-09: The Codex re-review of `210b08d` returned REQUEST CHANGES with two P2 findings; the three earlier findings were verified fixed. A route change now cancels the recovery focus intent in the `hashchange` handler before the new route renders, and every explicit retry while denied arms a fresh intent, including after a 503 that leaves the denial in place. New App and store tests fail on `210b08d` and pass now. `npm run check` (545 unit tests, 100% coverage, 11 integration tests) and `npm run build` passed. Live QA passed on `210b08d` (preferences 12/12; shared-device exit 15/15 in a fresh environment). Next: Codex re-review, static E2E and CI on the new head.

2026-12-09: Resumed by `om-auto-continue-pr-loop` (run `claude-pr67-a87efddd7c5448eaae3df64cfd26755c`) after a forced takeover authorized by the owner from run `astra-accounts-67-fe2aa43f69024c02acc01c0d65ab7444`. Every Tasks row is done, and the final gate at `8dfd7b8` passed. The independent Codex `gpt-6.2-sol` review returned APPROVE. The `om-auto-review-pr` verdict was APPROVE, recorded as a comment because GitHub rejects self-approval. The PR is complete and ready, labelled `merge-queue` plus `needs-qa`: https://github.com/zocimek/pudelkowo/pull/67. Next: human QA and the owner's separate approval to merge the exact HEAD, after #65.

2026-12-09: `om-pr-autopilot` (run `autopilot-67-43b1dc93b029442a81deae04c897988e`) synced the branch with `main` after #65 merged. It merged the feat/32 tip, which shares history with this branch, and resolved six conflicts. It then recorded `main` with the `ours` strategy, because `main`'s tree equals that tip. PR #65's session deadlines now run in this branch's multi-exit model. After every pending exit ends, a logout conflict now rediscovers the current session, as #65 does. Family focus restores through a stable context identity. A discarded login still announces the replaced cookie, as #66 does. Three tests changed with these decisions, and one test was added for the pending-exit guard. Passed: `npm run check` (686 unit tests, 100% per-file coverage, 11 integration tests), `npm run build`, Go unit and integration tests, and static E2E 93/93. Next: retarget to `main`, run exact-head CI, an independent re-review of the merge, then fresh human QA, because `qa-approved` and the merge authorization applied to `2e5f9a6`.

2026-12-09: The owner accepted the four integration decisions from the `main` sync. Added regression guards in [sessionSync.test.ts](../../../src/account/sessionSync.test.ts), a separate offline-focus test in `sessionExpiry.test.ts`, and three page-cache tests in `App.test.tsx`. They cover a delayed login that replaced the cookie, which notifies peers but restores nothing. They cover one passive check after a conflicted logout, which never restores the exited instance or revokes a newer one, including with overlapping exits, a learner change and no BroadcastChannel. They also cover concealment before an offline revalidation, and focus restoration only for the same re-authorized learner, without old proof or picker. Mutation checks: five of six session mutants and the identity mutant fail these tests. The sixth (dropping the `finishExit` pending guard) is equivalent, because `resumeExit` already returns early. `npm run check` passed (698 unit tests, 100% per-file coverage). Next: the Astra review, then live browser QA on the pushed head.

2026-12-09: Codex `gpt-6.2-astra` returned REQUEST CHANGES on `d0fece0`, with seven majors and one minor. Live QA on `d0fece0` had passed all five suites. All eight findings are fixed, each with a test that failed first in [sessionContract.test.ts](../../../src/account/sessionContract.test.ts), `preferenceStore.test.ts` or `App.test.tsx`:

- A resumed roster is refused when the discovery deadline passes while it loads (this regressed in the sync).
- Event handlers commit concealment with `flushSync` before the request leaves.
- A forwarded `exited` notice carries `replaced`, so each tab rediscovers after its own exits.
- Without BroadcastChannel, peer changes travel through a `pudelkowo-access-changed` storage notice.
- Preference requests and results check the binding deadline, and an interactive success renews once.
- A committed selection is announced before the deadline check, and arrival checks no longer announce twice.

`npm run check` (711 unit tests, 100% per-file coverage), `npm run build` and static E2E 93/93 passed. Next: the Astra re-review and live QA on the new head.

2026-12-09: Live QA passed all five suites on `630d6e8`. The Astra re-review confirmed six of the eight findings fixed and returned REQUEST CHANGES with four majors, which include the remainder of the other two. Each fix has a test that failed first in `sessionContract.test.ts`:
- `publishSession` installs a binding's deadline before notifying subscribers, so a valid selection is no longer checked against the picker deadline.
- `readPicker` refuses a roster that outlives the session deadline.
- Every change notice goes out on both transports, and a `dual:`/`storage:` prefix lets channel-capable receivers skip the storage copy.
- Committed selections, picker and family security confirmations, and revocations are announced before the `retired()` fence.

One old test now checks for stored exit markers instead of an empty store. `npm run check` (716 unit tests, 100% per-file coverage), `npm run build` and static E2E 93/93 passed. The tracker SHA fix ships separately in #71. Next: an Astra re-review and live QA on the new head.

2026-12-09: Live QA passed all five suites on `1f7b08f`. Astra's third round confirmed all four previous findings resolved and returned REQUEST CHANGES with two majors. Picker confirmation, alias creation and learner selection now check the known deadline before sending a mutation, and a creation acknowledgement checks it before reading the roster. Four failing-first tests in `sessionContract.test.ts` cover these paths. `npm run check` (720 unit tests, 100% per-file coverage), `npm run build` and static E2E 93/93 passed. Next: an Astra re-review and live QA on the new head.

2026-12-09: Live QA passed all five suites on `47c3cf7`. Astra's fourth round confirmed both previous findings resolved. Its full request sweep found five majors and one minor, with one shared root: the deadline or exit checks existed on some paths but not on every equivalent one. The fix makes one `refusal()` gate (known deadline, then a durable exit not yet delivered) run before every private send: picker reads and mutations, security confirmation, revoke, activity and the preference binding's `current()`.
- Every mutation failure branch checks the deadline.
- `revalidate` checks it on entry and before the individual fallback.
- A same-context reply can no longer renew a binding past its deadline (`staleTransition(deadline, advanced)`).
- A first alias creation renews once; a retry or failure does not.

14 failing-first tests are in [sessionGates.test.ts](../../../src/account/sessionGates.test.ts), on a harness shared with `sessionContract.test.ts` in `tests/fixtures/session-contract.ts`. All eight mutants of these fixes fail the suite. `npm run check` (734 unit tests, 100% per-file coverage), `npm run build` and static E2E 93/93 passed. Next: an Astra re-review and live QA on the new head.

2026-12-09: Live QA passed all five suites on `e9df940`. Astra's fifth round confirmed all six prior findings fixed, one of them partly. It classified the remaining gaps by origin.
- Fixed here:
  - **Introduced:** a refused picker read now releases its own family request, so recovery after a conflicted logout runs. The preference store re-checks the binding after its pending notification and before republishing a cached denial.
  - **Widened:** a renewal reply checks exits and the deadline before reading the reply.
  - **Pre-existing, one line:** a peer deadline notice goes through `refusal()`.
- Filed as #72: the pre-existing class of synchronous-notification boundaries already on `main`.

Six failing-first tests were added to `sessionGates.test.ts`, and all six mutants fail them. `npm run check` (740 unit tests, 100% per-file coverage), `npm run build` and static E2E 93/93 passed. Next: an Astra re-review and live QA on the new head.

2026-12-09: Live QA passed all five suites on `b053e0e`. Astra's sixth round confirmed the four round-five fixes and returned two widened findings. The preference gate can process a stored logout inside a running flow's notification, and `openPicker` or `confirm` then republished the picker or installed proof over the exit. Both flows now stop when an exit has started during those notifications. Two failing-first tests were added to `sessionGates.test.ts`, and both mutants fail them. `npm run check` (742 unit tests, 100% per-file coverage), `npm run build` and static E2E 93/93 passed. Next: an Astra re-review and live QA on the new head.

2026-12-09: Live QA passed all five suites on `2a604ff`. Astra's seventh round confirmed both round-six fixes. Its notification sweep found no further PR-specific case besides three widened ones, where expiry instead of logout occurs inside a notification. `openPicker` and security confirmation now also stop when the flow's binding signal was aborted, and family security confirmation re-checks `retired()` after clearing the picker, before its discovery. Three failing-first tests were added to `sessionGates.test.ts`, and all three mutants fail them. `npm run check` (745 unit tests, 100% per-file coverage), `npm run build` and static E2E 93/93 passed. Next: an Astra re-review and live QA on the new head.

2026-12-09: Live QA passed all five suites on `a45d131`. Astra's eighth round confirmed all three round-seven fixes and found one regression introduced by them. A replacement family login lost its picker when the *old* binding expired during `openPicker`'s notification. The binding guard now applies only to a reconfirmation (`openPicker(..., continuing)`), so a login for a new session opens its picker. A failing-first test reproduces Astra's sequence, and both mutants (guard always on, confirmation unguarded) fail the suite. `npm run check` (746 unit tests, 100% per-file coverage), `npm run build` and static E2E 93/93 passed. Next: an Astra re-review and live QA on the new head.

2026-12-09: Codex `gpt-6.2-astra` returned **APPROVE** on `6c59f8f`. No finding remains that PR #67 introduces or widens, and the four owner decisions hold. Live QA passed all five suites on `6c59f8f`. Updated the final gate record, the handoff and the PR description; this entry changes only run artifacts. Remaining: exact-head CI, fresh human QA and the owner's merge authorization for the exact HEAD.
