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
