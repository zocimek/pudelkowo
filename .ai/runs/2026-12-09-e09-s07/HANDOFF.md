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

All 15 cases passed on macOS arm64 against checkout run `0506a6b047d2c205ce6a9efac1c48c8d`. HTTPS returned 200, the Go API reported ready, and PostgreSQL 18.7 accepted connections. The suite uses Playwright offline emulation, account API request blocking for the reload with assets available, and delayed delivery of a real logout response. It verifies cancellation, guest work and language, durable intent, both storage-denial modes, real cross-tab exit, and B surviving both the delayed 204 and a stale A retry returning 409.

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
