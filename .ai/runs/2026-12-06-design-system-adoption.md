# Design system adoption

Source doc: .ai/specs/2026-12-05-design-system-storybook.md
Status: in-progress

Deliver stages 2–5 on one implementation PR from c5acf63. Preserve D02/D03/D06, B01–B08 and P1/P2. Use synthetic state and existing semantic tokens. The owner selects the MemoryBox appearance after reviewing equivalent examples and authorizes merge for a specific head.

## Progress

- [x] 2.1 Build native controls, Header, attached references and verify the narrow keyboard journey.
- [x] 3.1 Compare MemoryBox appearances and record owner selection.
- [x] 3.2 Implement state components, formatter and exact output. Verify independent traces.
- [ ] 4.1 Compose Learning and Lab. Verify bilingual responsive journeys and record AT observations.
- [ ] 5.1 Finish shell adoption, contributor guide, independent exercise and capability record.
- [ ] 5.2 Complete independent review, CI, exact-head QA and present for owner acceptance.

## 2026-12-06

Verified main equals the PR #15 merge and checked the closing reviews of #13 and #15. Keep the token guard's accepted detection limits. Run check, E2E and Storybook for each stage. Next: Stage 2.

## 2026-12-06 · Stage 2

Shipped four native controls and migrated Header. Removed its baseline entries and documented the guard's reviewed limits. PR #16 owns this run.
Independent documentation review verified the callback, locale Controls, numeric recovery and 14 catalog links after corrections.
Clean install, audit (zero), check (26 unit tests, 100% per file and integration), build, 12 E2E cases, 14 stories in each theme and 72 deployment checks passed. The 320 × 568 header retained its hash, language, visible focus and 48 px targets in three engines.
Next: present matched MemoryBox variants for the owner's selection.

## 2026-12-06 · Stage 2 CI correction

One Linux CI run read an empty Docs container before the localized control mounted. Check the independently expected Polish accessible name before editing and after reset. Check passed and the focused browser suite passed 27/27 across three repetitions.
Stage 3a comparison screenshots are attached to [PR #16](https://github.com/zocimek/pudelkowo/pull/16#issuecomment-7454011058). Next: record the owner's visual selection.

## 2026-12-06 · Evidence publication

The owner selected native PR attachments for future QA. The GitHub descriptor owns the operation and SDLC links to it. Independent review verified the v2.99.0 syntax and partial-upload behavior. The installed v2.105.0 binary exposes the required option.
Existing evidence refs retain their historical links. Next: publish the selected MemoryBox evidence against its committed revision.

## 2026-12-06 · Stage 3

The owner selected shallow relief. At 320 × 568 all four locale/theme combinations fit two columns and two rows at 24 px; at 200% text all four switch to one column at 48 px. DOM Range measurements confirm the seven-character value fits on one line.
Shipped editable row composition, deterministic before/after step explanation and exact program output. The independent documentation review corrected the array indexing, output whitespace explanation and open AT question.
Check passed with 35 unit tests at 100% per file and integration. Build, 12 E2E cases, 25 stories in each theme and 80 deployment checks passed. Next: compose Learning and Lab journeys.

## 2026-12-06 · Stage 4 implementation and automated verification

Shipped Feedback and both runnable patterns. Verified 12 PL/EN and theme/viewport combinations (320 × 568, 768 and 1440 × 900). From the last Header language control one Tab reaches Step; Enter exposes the full read result and next line, then Tab reaches input and editor. Branch, correction, retry and exact output have distinct specimens.
Check passed (37 unit tests, 100% per file and integration), both builds, 12 E2E cases, 35 stories per theme and 92 deployment cases passed. Independent reference review corrected four claims and links. Stage 3 screenshots were published as [native attachments](https://github.com/zocimek/pudelkowo/pull/16#issuecomment-7454271081).
Stage 4 acceptance remains open. Safari 27.2 refused the isolated WebDriver session because remote automation is disabled. A Windows NVDA/Firefox session is unavailable in this worktree. Next: collect both actual screen-reader observations, including the jump destination, retry and whitespace output.
