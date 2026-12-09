# PREF-2 active-profile language

2026-12-09. Integrated [FAM-3a](../2026-12-09-e09-s03/PLAN.md) at `f3d3eb12c6012b991627849d0944c9295651cc0f196d49cf44f6ae1231915239` through base merge `7f37fdf85636a6e0b6d12c6f7b5e30240089d40b3cfe85fcdd6a59610112593f`. The [PREF-2 client](../../../src/api/profile-preferences/client.ts) uses the [v1 GET and POST contract](../../../contracts/profile-preferences/v1/README.md). The settings and header use the live learner binding. Guest language stays in `pudelkowo-language` and returns on exit.

`npm run check` passed with 435 unit tests at 100% per-file statement, branch, function and line coverage, plus 11 integration tests. The production build and 54 E2E cases and 257 Storybook cases passed across Chromium, Firefox and WebKit. [Synthetic browser fixtures](../../../tests/e2e/profile-preferences.static.spec.ts) covered keyboard settings, visible failure and passive retry, cross-tab guest restore, late acknowledgement and a stale write rejected after a learner handoff. The shared-preview list selected only the 18 shared cases.

Remaining: real browser-to-database QA in t29 / PREF-3. `npm run check:db` stopped at duplicate migration revision `20261209000200` on this base. PREF-1 owns the renumber on the integrated service branch.
