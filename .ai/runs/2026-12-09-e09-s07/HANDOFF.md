# Shared-device exit (partial #36) handoff

Owner approved this increment. Separate worktree and branch at a13789850cfce0d583fdad75354f104714d70a200e869b819bcf50c1b804cb42. See PLAN for scope. Use only disposable synthetic data. Next: first implementation task, independent from #31 wiring.

2026-12-09 — EXIT-1 implemented from a512c0b using the #31 instance-scoped logout contract. Durable intent and its acknowledgement are scoped to one session. A cookie conflict requires fresh discovery, and a delayed response cannot clear a newer session.
`npm run check` passed (295 unit and 11 integration tests, 100% per-file coverage). `npm run build` passed. `npm run test:e2e` passed 42 static browser regressions across Chromium, Firefox and WebKit.
Next — refresh from the verified #31 predecessor, then run EXIT-2 with the checkout-owned live service and disposable accounts. Verify actual BFCache restoration, storage denial, offline reload, cross-tab notices and the delayed A response after B signs in. Obtain independent exact-head review.
