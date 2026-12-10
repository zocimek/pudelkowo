# Shared-device exit (partial #36) handoff

Owner approved this increment. Separate worktree and branch at a13789850cfce0d583fdad75354f104714d70a200e869b819bcf50c1b804cb42. See PLAN for scope. Use only disposable synthetic data. Next: first implementation task, independent from #31 wiring.

2026-12-09 — EXIT-1 implemented from a512c0b using the #31 instance-scoped logout contract. Durable intent and its acknowledgement are scoped to one session. A cookie conflict requires fresh discovery, and a delayed response cannot clear a newer session.
`npm run check` passed (295 unit and 11 integration tests, 100% per-file coverage). `npm run build` passed. `npm run test:e2e` passed 42 static browser regressions across Chromium, Firefox and WebKit.
Next — refresh from the verified #31 predecessor, then run EXIT-2 with the checkout-owned live service and disposable accounts. Verify actual BFCache restoration, storage denial, offline reload, cross-tab notices and the delayed A response after B signs in. Obtain independent exact-head review.

## EXIT-2 browser QA

QA head: `f104ef2b6e2b57496fdcb72d3d261f310f9d08550557cbbd737ae594e7f85179` for the application and service. The [suite](../../../tests/qa/shared-device-exit.spec.ts) and [config](../../../tests/qa/shared-device-exit.config.ts) use the #31 synthetic enrollment fixture. Use a fresh checkout-owned database for each full run because synthetic enrollments count toward the normal client mail limit. Prerequisites are installed npm dependencies, the three Playwright browsers including full Chromium, Go, OpenSSL, Docker and native browser approval on macOS Codex seatbelt.

```sh
sh .ai/scripts/test-env-up.sh --accounts
sh .ai/scripts/test-env-status.sh
npx playwright test -c tests/qa/shared-device-exit.config.ts
sh .ai/scripts/test-env-down.sh
```

All 15 cases passed on macOS arm64 against checkout run `0506a6b047d2c205ce6a9efac1c48c8d`. HTTPS returned 200, the Go API reported ready, and PostgreSQL 18.7 accepted connections. The suite uses Playwright offline emulation, account API request blocking for the reload with assets available, and delayed delivery of a real logout response. It verifies cancellation, guest work and language, durable intent, both storage-denial modes, real cross-tab exit, and the browser shell staying with B after the delayed 204. A direct server-level logout request sends A's instance ID with B's cookie and checks for 409, no Set-Cookie, and B staying usable. The [unit tests](../../../src/account/session.test.ts) verify the browser shell's own 409 handling.

| Engine | Back with live session | Back after server revocation without tab notice | Back after peer UI logout |
| --- | --- | --- | --- |
| Chromium 159, full browser channel | Genuine BFCache | Genuine BFCache, then guest | Fresh document, guest. Chromium reported `broadcastchannel-message` eviction. |
| Firefox 159 | Fresh document | Fresh document, guest | Fresh document, guest |
| WebKit 27.2 | Fresh document | Fresh document, guest | Fresh document, guest |

All engines recorded trusted `pagehide` with private controls already gone. The genuine restores recorded trusted `pageshow` with `persisted: true`. Firefox and WebKit reported `persisted: false` and `back_forward` navigation in the Playwright runner. The suite attaches browser observations and dispatches no synthetic history events. The [App tests](../../../src/App.test.tsx) separately simulate lifecycle events. [Playwright history limitations](https://playwright.dev/docs/api/class-page#page-go-back)

The unchanged #31 live journey passed on all three engines in a separate fresh run. The integrated checkout passed `npm run check` (299 unit tests, 11 integration tests and 100% per-file coverage) and `npm run test:e2e` (production build and 42 static checks).

The [delivered #36 Delta](../../specs/capabilities/account-sessions-and-profile-isolation.md) covers individual-session exit. Real pending learning writes remain in open #36. EXIT-1 review corrections are owned by the separate lifecycle worktree. Astra handles PR integration and review.

2026-12-09 — Refreshed from the verified #31 predecessor in f104ef2 and addressed Opus's EXIT-1 findings. Pending exits retry on the 60-second tick while the running page is online, with at most one logout request in flight per session instance per tab. Later storage evidence upgrades a peer's memory-only intent. The PL/EN warning reflects the affected session's trust mode when known.
A 409 with expected instance A confirms that this browser now carries a different live cookie. It clears only A's local intent and does not attest that A was revoked. Neither the response nor a peer's completion notice revokes, replaces, or independently restores the new session. Any other recorded intent remains pending.
Focused tests passed (87). `npm run check` passed (305 unit and 11 integration tests, 100% on all four coverage measures). `npm run build` and all 42 standalone E2E cases passed across Chromium, Firefox and WebKit on ports 4173 and 4183. The Storybook gate passed 81 stories per theme and 257 Playwright cases on ports 4181 and 4182.
Next — integrate the separate EXIT-2 browser evidence and delivered Delta, then obtain independent exact-head review. Keep real pending learning writes with the open #36 scope.

## Reconciled HEAD and F1–F3 follow-up

QA head: `2d646b1ce23cc27f88279809fd06b47078246c139e9d0d098bc991331de66a4d`. The build, `npm run check` (339 unit and 11 integration tests, 100% measured coverage), and all 15 live EXIT-2 cases passed. The browser observed B surviving A's delayed 204. The 409 check used a direct server-level request with B's cookie and A's instance ID.
Full Chromium recorded trusted persisted `pageshow` both with a live session and after a server revocation without a tab notice. Peer UI logout evicted the cached document in Chromium (`broadcastchannel-message`). Firefox and WebKit verified synchronous concealment and safe Back through a fresh document, with `persisted: false`.
All six focused storage-denial cases passed against the reconciled application in an isolated HTTPS and PostgreSQL account run. Chromium, Firefox and WebKit verified the exact English warning for both sign-in modes in the originating and peer tabs.

## Logout timeout and exact-head QA

2026-12-09 — `2880c3a85fc4ccf9215631d03b468eeb8764216ea790b5560992d53c09a2e3b8` aborts an unanswered logout after 30 seconds. The client ignores that attempt's late result and retains the intent for the next eligible retry. The [session unit test](../../../src/account/session.test.ts) checks the timeout boundary, absence of a false completion notice, and retry on the next 60-second tick. `npm run check` passed with 340 unit and 11 integration tests and 100% measured coverage. The build and 42 standalone E2E cases passed. The earlier live runs at `f104ef2` and `2d646b1` predate the timeout.

QA head: `2880c3a85fc4ccf9215631d03b468eeb8764216ea790b5560992d53c09a2e3b8`. t20 verified all 15 shared-device exit and 3 individual-access live cases on separate checkout-owned HTTPS and PostgreSQL 18.7 runs (`bfbe83bd62fa2d455e048adf57c3f535` and `fefb8e4571365147c12ddce5915d349b`). Both disposable stacks were torn down. In every engine, the delayed browser 204 reached the page and B remained usable. The direct stale A request returned 409 without a cookie update and also preserved B.

All three engines concealed private controls before revalidation. Full Chromium 159 restored the live and server-revoked documents from BFCache. Peer UI logout evicted the cached document with `broadcastchannel-message`. Firefox 159 and WebKit 27.2 loaded fresh documents in all three actual Back scenarios.

Claude Opus 5.5 (`claude-opus-5-5`) approved `2880c3a` after reviewing Delta blob `44b3550ff0949736a659e7a94b3521a3034cf7c04b33c63c303a1ede95a4d8f0`. This handoff and the Delta record the timeout corrections requested in F1 and F3. The exact-head live run supplies the evidence requested in F2. Merge remains subject to owner approval.

## Integrated family and profile preferences

Stacked application source `0b9e4bc8a978c162ca592e197a4ce545857c22d36d71741e1b9a5e865cc63bbc` includes the PR #67 candidate as an ancestor. The shared exit controller conceals family picker and learner content, clears preference bindings and discards late results across handoff. At that source revision, `npm run check` passed with 491 unit and 11 integration tests and 100% measured per-file coverage. The production build and all 78 standalone static cases passed. The checkout-owned browser suites passed 18 shared, 6 family, 9 preference, 3 individual-access and 15 shared-device exit cases. The preference focus suite dispatches a window focus event and separately holds discovery and preference responses.

The subsequent PR #66 head `2f262664903b3b8ea1393a01d13901df58f577ec8b5fd610698572059ce92af8` had the same product tree. CI passed 8/8 and exact owner QA passed 33/33 live account cases (15 exit, 3 individual, 6 family and 9 preferences). Chromium restored a genuine BFCache document. Firefox and WebKit exercised safe Back through fresh documents. Claude Opus 5.5 (`claude-opus-5-5`) approved that stacked head. Real pending learning writes remain with open #36. [Exact PR #66 QA and CI evidence](https://github.com/zocimek/pudelkowo/pull/66#issuecomment-7537906482)

2026-12-09 — Final stacked review follow-up based on `2f26266`. Corrected the stacked evidence links and kept the exit announcement mounted as a polite, atomic live region. It exposes the existing status role only while a notice is present. The component regression checks node identity and the idle role, and the static journeys verify guest return and preservation of other status notices.
Local follow-up verification passed `npm run check` (491 unit and 11 integration tests, 100% measured coverage), `npm run build` and all 78 static browser cases on Chromium, Firefox and WebKit. Record subsequent exact-head CI and owner QA on [PR #66](https://github.com/zocimek/pudelkowo/pull/66).

## Stacked head and guest sign-in draft correction

PR #66 stacked QA head `a2f97d567552ccf1eab48cb4691d0d878f7b575fb4268d56aae5c2608238ec8f` was signed over PR #67 base `685011102f52694cd41a10a2410fabff55c4f7fc19af43cffac0ac2cdfdb24b6`. Fresh checkout-owned HTTPS runs passed 15 shared-device exit, 6 family access, 9 profile preference and 3 individual access cases across Chromium, Firefox and WebKit. The preceding cumulative preflight passed 501 unit, 11 integration and 87 static browser cases. [Exact-head QA](https://github.com/zocimek/pudelkowo/pull/66#issuecomment-7545164490)

2026-12-09 — Owner QA reproduced both guest sign-in fields clearing on focus in the same document. Headed Chromium reproduced it independently in a separate synthetic HTTPS stack. The correction keeps the guest form available while focus or visibility triggers discovery. Private sessions still enter the checking state, and offline focus still retries a pending exit before sign-in or discovery. The owner verified both synthetic account kinds on the corrected preview.

The [Chromium-only native sign-in regressions](../../../tests/qa/family-access.spec.ts) passed for family and individual accounts. Both preserve the draft and keyboard focus across trusted tab activation, then finish a keyboard submission after the delayed server response. The application gate passed with 506 unit tests, 11 integration tests and 100% measured per-file coverage. The production build and 87 static browser cases passed across Chromium, Firefox and WebKit.

## Interrupted language saves after the guest sign-in correction

Integrated PR #67 recovery commit `647b6b7` with the signed guest focus fix `3fc0dc1`. A temporary outage suspends the preference binding. Logout and peer context replacement retire it before notifying pending work. The merged tree passed 514 unit tests at 100% measured coverage, 11 integration tests and a production build. Visual QA of the signed-in settings is in progress.

## Guest draft review follow-up

2026-12-09 — Addressed Opus F1–F3 on `fddaa5d70646e45cd0051258113d2890deb59fde6571313f488d08718165e0c2`. Four focused assertions reproduced the draft loss on reconnect and passive discovery failure. The correction keeps the guest form and its keyboard focus across both paths. Confirmed sessions still replace the form, private revalidation still conceals, and pending exits take priority. The [delivered Delta](../../specs/capabilities/account-sessions-and-profile-isolation.md#scenario-keep-a-guest-sign-in-draft-during-passive-discovery) records the guest contract.

F4 fixed in the native fixture. Chromium startup reports spawn failures, allows up to 15 seconds for the CDP endpoint and cleans up the process and disposable browser profile. CDP uses a loopback port with synthetic data. An intentionally missing executable produced ENOENT without a timeout.

`npm run check` passed (519 unit and 11 integration tests, 100% per-file coverage across all four measures). `npm run build` passed. `npm run test:e2e -- --workers=3` passed all 90 static cases across Chromium, Firefox and WebKit using isolated ports 4373, 4383 and 4384. The live HTTPS command `npx playwright test -c tests/qa/family-access.config.ts --project=chromium --grep 'native sign-in tab switching'` passed 2/2 on full Chromium 159.0.8154.6. For both family and individual sign-in it covered native tab activation, a discovery 503, offline-to-online recovery, both draft fields, password focus and delayed keyboard submission. This native follow-up used Chromium only.

## Owner settings correction

On 2026-12-09 the owner accepted the Orbita journey from the active family profile through profile language and back to learning on the served build `index-DG-P09wS.js` / `index-Ht_sr1Mu.css`. The acceptance applies to that journey. General merge authorization remains pending.

The correction starts at `3fc0dc12e2a384fbf0f589fb1d0981e446d86d652b69d6303f2f1e5dec895989`. The settings page uses bounded Orbita sections for profile language, account or family controls, and session exit. The signed-in learning return retains the session and selected destination. Guest access keeps its existing return destination and the compact menu shows the active alias on the account route.

The return link retains focus when revalidation updates its label. In guest access it follows the page heading. Direct localized names for the security and session landmarks fixed a Firefox content-process crash during axe without changing the approved signed-in CSS. Six before-and-after Chromium captures had zero pixel differences. The final same-origin build for this checkout served `index-CissYrNN.js` / `index-Cqb-9yDi.css`. The 1440 × 900 desktop and 390 × 844 phone checks used synthetic family and individual accounts. Screenshot paths and raw gate logs are in `.ai/qa/settings-evidence/` in the assigned checkout.

Verification passed 507 unit and 11 integration tests with 100% measured coverage, the production build, all 87 standalone browser cases and 257 Storybook browser cases. The final checkout-owned HTTPS runs passed 18 shared-preview, 9 preferences, 8 family, 3 individual and 15 shared-device exit cases. The Go and database gates passed. The OpenAPI gate validates the clean signed candidate after commit.

## Settings banner integration regression

2026-12-09 — Reproduced three preference recovery failures on `88d5565b60bf1bda0f577b6c1e2386e0e75af416ca8ef14ef22beaca51b416a0`. The [access title group](../../../src/account/AccessScreen.tsx) now uses a `div`, leaving the global navigation as the sole banner and retaining the styled heading and learning return.
`npm run check` passed with 520 unit tests, 11 integration tests and 100% coverage on all four measures, including the #67 preference recovery and #66 family and guest draft regressions. `npm run test:e2e` passed the production build and all 90 standalone cases across Chromium, Firefox and WebKit on ports 4173, 4183 and 4184.
Astra subsequently completed exact-head live QA on published `feed0a7ae87a940c36ee05e5f4df210f604fae527bddd0243a37e8c609c08867` against #67 at `8b1f10eb028d302c2bc99f2953181c40b0caf8783fd1e386453e93474f3c897a`. Fresh HTTPS/Go/PostgreSQL environments passed 3 individual-access, 8 family-access, 12 profile-preferences and 15 shared-device-exit cases. Four native tab-switch cases were intentionally skipped in Firefox and WebKit. Fresh Chromium sessions verified the Orbita path and mobile alias, with zero differing pixels against the accepted build at 1366 × 840 and 390 × 840. [Published exact-head evidence](https://github.com/zocimek/pudelkowo/pull/66#issuecomment-7547489755)

## Published Opus follow-up

2026-12-09 — Claude Opus 5.5 (`claude-opus-5-5`) approved `feed0a7a` with two minor findings and one markup nit. This single follow-up addresses all three.

- **Minor 1, fixed.** Checking still removes private controls. The individual account screen remembers the focused control and the disclosure's open state until discovery resolves. The screen restores these after the same context returns and preserves focus if the learner moved it while checking. Password forms remount with empty fields. After context invalidation the disclosure starts closed.
- **Minor 2, fixed.** Passive guest discovery preserves the existing sign-in form and focus on a temporary `429 throttled` response. Confirmed sessions and pending exit still take precedence. An App regression holds the 429 response and checks both field values and focus.
- **Markup nit, fixed.** The native disclosure uses phrasing elements in its summary. The heading level, accessible name and current-language description remain available, with the original flex and narrow-screen grid styling.

The focused App and session suites passed 140 tests. `npm run check` passed 523 unit tests and 11 integration tests with 100% measured statements, branches, functions and lines. `npm run test:e2e -- --workers=3` passed the production build and all 93 static browser cases across Chromium, Firefox and WebKit. It verified individual disclosure focus, the current-language description, password clearance, and the existing Polish and English mobile family journeys.

The accepted family path remains active Orbita → profile language → return to learning. The shared summary markup is the sole presentation change on that path. Astra owns the exact signed-head comparison and review. The live results above apply to `feed0a7a`.
