# D07 — Reference and budgets for the runtime experiment

Date: 2026-12-05. Owner: Product Owner. Status: active for E06-S04-T01 and the dependent experiment. Review before changing the reference, hardware or pass criteria.

The owner selected InstaLogik VII (2025/26) for the three hand-derived traces and accepted the exact output convention and listed exclusions. The owner selected the physical IdeaPad N4020/4 GB configuration and three Playwright engines on Ubuntu, and accepted the cold/warm protocol and budgets before any measurement. The [research note](../2026-12-05-assembly-runtime-reference.md) owns the fixtures, evidence and thresholds. Q02 stays open for wider semantics. The runtime choice awaits issue 5.

Following the [Claude Opus 5.5 review](https://github.com/zocimek/pudelkowo/pull/10#pullrequestreview-6199257538), the owner retained all numerical budgets and the physical rig. The timed Run uses cooperative Stop, immediate MessageChannel continuations and a maximum of 256 instructions per batch. Record batch time, scheduling gaps, instructions/s and duty cycle. Interpret responsiveness and interruption only at the achieved load. No minimum duty percentage applies.

One functional failure on a valid setup vetoes Go regardless of percentiles. Replace up to three invalidated cold/warm pairs per engine. A fourth makes the campaign inconclusive. Keep every attempt and invalidation reason. The [research protocol](../2026-12-05-assembly-runtime-reference.md) defines the memory preflight, exact cap expectations and reduction. The decision covers the measurement design. The revised spec awaits its own review and approval.
