# PREF-2 active-profile language

2026-12-09. Integrated [FAM-3a](../2026-12-09-e09-s03/PLAN.md) at `f3d3eb12c6012b991627849d0944c9295651cc0f196d49cf44f6ae1231915239` through base merge `7f37fdf85636a6e0b6d12c6f7b5e30240089d40b3cfe85fcdd6a59610112593f`. The [PREF-2 client](../../../src/api/profile-preferences/client.ts) uses the [v1 GET and POST contract](../../../contracts/profile-preferences/v1/README.md). The settings and header use the live learner binding. Guest language stays in `pudelkowo-language` and returns on exit.

`npm run check` passed with 435 unit tests at 100% per-file statement, branch, function and line coverage, plus 11 integration tests. The production build and 54 E2E cases and 257 Storybook cases passed across Chromium, Firefox and WebKit. [Synthetic browser fixtures](../../../tests/e2e/profile-preferences.static.spec.ts) covered keyboard settings, visible failure and passive retry, cross-tab guest restore, late acknowledgement and a stale write rejected after a learner handoff. The shared-preview list selected only the 18 shared cases.

Remaining: real browser-to-database QA in t29 / PREF-3. `npm run check:db` stopped at duplicate migration revision `20261209000200` on this base. PREF-1 owns the renumber on the integrated service branch.

## Focus revalidation correction

2026-12-09. Withhold the preference binding while the shell checks the session. Guest language choices remain available. Once the binding returns, a passive read starts from guest language and ignores results from the retired binding. The regression reproduces the blocked guest choice on `9abb512` and checks failed reads, late reads and passive recovery.

`npm run check` passed with 436 unit tests at 100% in all four coverage measures and 11 integration tests. `npm run build` passed. The individual and family browser cases hold discovery and preference responses independently. Run both against the integrated session concealment change from t2g.

## PR #67 final-review corrections

2026-12-09. Reproduced the language flash from an ordinary shell link on `374e543` in Chromium, Firefox and WebKit. New fragment entries retain the profile language and save state. Back, Forward, focus and persisted resume conceal the prior preference for passive revalidation.

Restore a failed save only after a successful read in the same live binding confirms that the edit is still unsaved. Same-context denial shows localized recovery and leaves guest language usable. The [capability Delta](../../specs/capabilities/account-sessions-and-profile-isolation.md#requirement-isolate-active-profile-language) records all three dispositions.

The production build, 472 unit tests at 100% per-file coverage on all four measures, 11 integration tests and 78 static E2E cases passed. The browser cases exercise real fragment navigation and Back and Forward. Pagehide and persisted pageshow are dispatched lifecycle checks. Independent re-review and owner QA remain open.

## PR #67 pending-save recovery

2026-12-09. Reproduced the Major finding on `685011102f52694cd41a10a2410fabff55c4f7fc19af43cffac0ac2cdfdb24b6`. The built shell lost an in-flight save after real Back navigation in Chromium. The App regression lost a failed save after offline focus and reconnect.

PREF-2 now keeps unconfirmed edits hidden in page memory through temporary discovery failures. A matching passive read settles a committed write or restores the failed save for an explicit passive retry. Denial, pagehide and changes to session, context, credentials or owner retire the edit. The lower review note matches the existing guest-language fallback during the passive read. The [capability Delta](../../specs/capabilities/account-sessions-and-profile-isolation.md#scenario-conceal-language-during-focus-or-resume-revalidation) records the disposition.

The application check passed with 483 unit tests at 100% per-file coverage in all four measures and 11 integration tests. The production build, 81 standalone E2E cases, 257 Storybook cases and Go gate passed. Live HTTPS, Go and PostgreSQL QA passed 12/12 across Chromium, Firefox and WebKit. The new reconnect case verified the existing value before retry and the updated value after reload. The shared-preview suite passed 18/18 and the checkout-owned QA environment was stopped.

OpenAPI and database verification use the signed tree. Independent exact-head review, CI and owner QA remain open.

## Chromium CI regression

2026-12-09. [Job 148197970708](https://github.com/zocimek/pudelkowo/actions/runs/48273740242/job/148197970708) timed out in the Back recovery test on PR head `647b6b7254792650ef301a1eb0d3038c2b5abddd81421707d7f6d0d12bd33dc9`. CI checked out merge `141b4e594d6b7b2775d70f5a2a0ac810fbc21057375ff3a6e8132c3105f2b7c6` and passed the other 80 cases.

In Linux Chromium, hold `hashchange` after the link changes the URL, focus EN in the old header, then deliver `hashchange` before sending Enter. The `Zadania` heading takes focus and the fixture sees only the initial GET. The original test would wait for a POST that never starts. Waiting for the destination heading to take focus before pressing Enter preserves the keyboard save, Back, rediscovery and passive retry sequence.

`npm run check` passed with 483 unit and 11 integration tests. The production build and all 81 E2E cases passed in the Ubuntu Playwright 1.65.1 image. The fixed case passed nine runs across Chromium, Firefox and WebKit with route rendering deliberately delayed.

## PR #67 independent review of d1bb53a

2026-12-09. A supplementary Claude Opus review of `d1bb53a` returned APPROVE with one minor finding and one nit.

The finding: a peer `changed` notice cleared the preference binding, so `preferenceContext()` returned `null` instead of `'suspended'`. The preference store then dropped the unconfirmed save and aborted an in-flight save, although the server had changed neither the session nor the context version. The family path now passes `suspendPreferences: true` to `setSession` and the individual path no longer clears the binding. The edit survives until rediscovery confirms the same account, profile, session instance, context version and CSRF token. Any other outcome discards it.

The nit: the capability document lacked the peer-notice clause and the live evidence for 12/12 at `d1bb53a`. Both are now in the scenario and evidence sections.

Verification obtained on the fix:

- The two new "keeps a failed individual/family preference save across a peer context notice" tests fail with the previous `session.ts` and pass with the fix. The changed-scope discard and in-flight settle cases passed against the previous code as well, so they guard the boundaries rather than the defect.
- `npm run check` passed with 529 unit tests at 100% per-file statement, branch, function and line coverage and 11 integration tests. `npm run build` passed.
- The static E2E suite passed 93/93.
- Pending: blocked by sandbox. The live profile-preferences (expected 12/12) and shared-device-exit suites did not run because `test-env-up.sh` failed with `EPERM: operation not permitted, open '.ai/qa/test-env-tls/cert.pem'`.
- Pending: the required independent Codex (GPT sol) review of the final head.

## PR #67 independent Codex review of 4b460a8

2026-12-09. The independent Codex (GPT sol) review of `4b460a8ea1b1a990aa14a9712407dfbb10ea99d622106c02212bf01ffbfad8ce` returned REQUEST CHANGES with one minor focus finding. The review verified that all three prior findings were fixed.

The finding: after a preference denial, activating Try again focuses the feedback region. When the retry succeeds, the shell swaps the denial feedback for `ProfileLanguage`, which unmounts the focused region and drops keyboard focus to `<body>`.

UX decision: when recovery follows the learner's own Try again activation from the denial state, focus moves once to the restored "Profile language" summary. Passive recovery (revalidation on focus, online or pageshow) never moves focus. A second denial keeps focus on the feedback region. Focus that has moved elsewhere is not taken. It is restored only from `<body>`.

Fix: `App.tsx` sets a one-shot `restoreLanguageFocus` ref from the denial retry handler. A layout effect consumes it. On availability it focuses the summary if focus is on `<body>`. When the retry settles unavailable it clears the intent. Both modes share this path, so the tests use the individual mode.

Tests in `src/App.test.tsx`: the retry-focus test failed on the previous code (focus on `<body>`) and passes now. The passive recovery, repeated denial, stale intent and moved-focus tests guard the boundaries and passed on the previous code. The static E2E retry journey now also asserts that the summary is focused.

Verification: `npm run check` passed with 534 unit tests at 100% per-file coverage and 11 integration tests. `npm run build` passed. The static Playwright suite did not run for this change because the subagent shell could not execute it in the worktree under the sandbox. Re-review by Codex is pending.

## PR #67 Codex re-review of 7872261

2026-12-09. The independent Codex (GPT sol) re-review of `7872261265b94043f769e654f6a005afc982120159aa01f85463b68f29e52a84` returned REQUEST CHANGES. It confirmed that the previous P2 is fixed for the original journey (account settings, keyboard Try again, success). All three new findings were confirmed:

1. Crash on learning routes: the denial feedback and retry also render on routes such as `#/home`, which have no language summary. With focus on `<body>` the lookup returned null, `!.focus()` threw, and React unmounted the app (seen under StrictMode).
2. Focus stolen after the learner moved it: focusing another link and blurring it leaves `<body>` active, which does not prove that removing the feedback displaced focus.
3. Intent not bound to its retry: background discovery that finds a new context while the retry is pending cancels the retry and publishes an available view before the new context's passive read completes, so the summary took focus with no successful read.

Reworked design: the preference store owns the focus intent. `retry()` from the denial state creates it, and the intent becomes ready only if that exact request completes successfully in its own context. Cancelling a request (context change, handoff, retirement, sign-out), a failure, a repeated denial, or any later request clears it. `claimRecoveryFocus()` returns true once. `ProfileLanguage` is mounted inside the account screen only while the language is available and not denied. It claims the intent in a layout effect on mount and focuses its own summary through a ref, so a learning route, which mounts no card, leaves the intent unclaimed and nothing is looked up globally. The feedback region cancels the intent on a blur whose target is outside the region while the region is still connected (removal by the swap does not count). A hash change cancelled it only from App's passive effect, which runs after the new route's layout effects; the next section covers the gap that left. `App.tsx` no longer holds a ref, effect or `document.querySelector` for this.

Tests in `src/App.test.tsx`, red on `7872261` and green now: the learning-route test under StrictMode (TypeError on null `focus`), the focus-another-element-then-blur test (summary focused), and the new-context-while-pending test using the discovery interval on `#/access/recover` (summary focused before any read succeeded). The retry-focus, repeated-denial, passive-recovery, stale-intent and moved-focus tests are kept and pass. No earlier test encoded the flawed behavior. `src/profile-preferences/preferenceStore.test.ts` adds four tests for the success, cancel, failure, repeated-denial and context-change cases.

Verification: `npm run check` passed with 541 unit tests at 100% statements, branches, functions and lines per file and 11 integration tests. `npm run build` passed. Pending: browser E2E (the static retry journey), live QA and the Codex re-review of the final head.

## PR #67 Codex re-review of 210b08d

2026-12-09. The independent Codex (GPT sol) re-review of `210b08d` returned REQUEST CHANGES. All three findings from the review of `7872261` (learning-route crash, focus stolen after the learner moved it, intent not bound to its retry) were verified fixed. Two new P2 findings:

1. Route change did not invalidate the intent before the new route rendered. If a denial retry succeeds on `#/home` while focus stays in the feedback region, the intent stays ready because no card is mounted. Navigating to `#/access` mounted the card, whose layout effect focused the summary before App's passive hash effect cleared the intent and focused the heading. The final focus was right but an extra focusin fired. Fix: `useAppRoute` takes an `onNavigate` callback, and the `hashchange` handler calls `preferences.cancelRecoveryFocus()` before it updates the route state. The store is now created before the route hook. App's passive effect only focuses the destination heading.
2. Only the first retry in the denial state armed an intent. If Try again returned 503, the feedback became a failed load while `accessDenied` stayed true, and a second Try again took the failed-feedback branch without an intent, so success dropped focus to `<body>`. Fix: `retry()` arms a fresh intent bound to its request whenever `view.accessDenied` is true, whichever branch runs. Ordinary load and save retries without a denial never arm one.

Tests, each red on `210b08d` and green now: the App test for navigation after a recovered retry on `#/home` under StrictMode (summary received focus), the App test for 503 then success on account settings (focus on `<body>`), and the store test for a second explicit retry while denied. A guard test, that an ordinary failed-load retry without a denial arms no intent, passed before and after. The existing store test "does not report recovery focus after a cancel, failure, repeated denial or passive recovery" asserted no intent after a failure followed by a successful retry; that encoded the flawed behavior, so the second success assertion was removed.

Verification: `npm run check` passed with 545 unit tests at 100% statements, branches, functions and lines and 11 integration tests. `npm run build` passed. Live QA passed on `210b08d`: preferences 12/12, and shared-device exit 15/15 in a fresh environment after the first combined run hit the sign-in quota in Firefox and WebKit. Pending: the Codex re-review, static E2E and CI on the new head.
