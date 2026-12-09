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
