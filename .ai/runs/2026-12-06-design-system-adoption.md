# Design system adoption

Source doc: .ai/specs/2026-12-05-design-system-storybook.md
Status: implemented; final Claude review and owner acceptance pending

Deliver stages 2–5 on one implementation PR from c5acf63. Preserve D02/D03/D06, B01–B08 and P1/P2. Use synthetic state and existing semantic tokens. The owner selected shallow relief after reviewing equivalent examples. Merge requires separate owner authorization for the current head.

## Progress

- [x] 2.1 Build native controls, Header, attached references and verify the narrow keyboard journey.
- [x] 3.1 Compare MemoryBox appearances and record owner selection.
- [x] 3.2 Implement state components, formatter and exact output. Verify independent traces.
- [x] 4.1 Compose Learning and Lab. Verify bilingual responsive journeys and record the disposition of manual AT tests (deferred by the owner).
- [x] 5.1 Finish shell adoption, contributor guide, independent exercise and capability record.
- [x] 5.2 Complete independent review, CI, exact-head QA and present for owner acceptance.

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

## 2026-12-07 · Stage 4 acceptance and Stage 5 exercise brief

The owner accepted Stage 4 and selected MemoryBox relief. VoiceOver/Safari and NVDA/Firefox remain unperformed manual tests for later completion. The owner authorized Stage 5.
The 35-story inventory has a numeric Learning prediction and a separate output specimen. No Learning journey asks the learner to choose which box matches a printed value. Freeze the following exercise before agent entry.

**Brief.** A synthetic program has printed 7. A holds 2 and B holds 7. Let the learner choose the matching box, check, recover from A and succeed with B. Support PL/EN, both themes and keyboard at 320 × 568. Use the shipped system. The contributor entry point is docs/design-system.md.
**Decision list.** Layout; region and Tab order; component and API choices; spacing; localized labels and wording; result, state transitions and recovery; light/dark; narrow reflow; keyboard interaction. Record a RULE, EXAMPLE or GUESS citation for each material decision. Retain the runnable diff and independently verify every classification.

## 2026-12-07 · Stage 5 candidate

Migrated the shell to semantic roles and system appearance. The token baseline is empty. Linked the eight guide destinations, shipped component pages and archived the accepted Delta into the design-system-catalog capability.
Check, coverage (100% per file), production build, 12 E2E cases, 35 stories per theme, 92 deployment cases and the new guide link check passed. Next: test the frozen activity brief in an isolated checkout and verify each choice independently.

## 2026-12-07 · Independent candidate review

The reviewer reproduced an impossible print-box suffix and focus falling to the document body on line removal and program restoration. The terminal story now checks exactly the decimal value. Keyboard recovery moves to Restore, then to the first editable opcode. Both regressions were observed against the prior catalog; the focused browser tests pass after correction.
Aligned tracker preflight with the native attachment minimum. Next: re-review, fresh-agent classification audit and full final-head validation.

## 2026-12-07 · First independent exercise and repeat authorization

The contributor and separate decision reviewer (both gpt-6.2-astra, verified in turn metadata) tested 132bfcb plus the [runnable exercise patch, decision tables and captures](https://github.com/zocimek/pudelkowo/pull/16#issuecomment-7467309652). Keyboard journeys passed in all four combinations. The independent audit rejected three required choices: evidence order, initial answer/Check availability and padding-driven grid reflow.
Corrected the owning Learning and MemoryBox references and linked them in the guide. The briefs and 35-story inventory still contain no matching-box Learning journey. Repeat with the same frozen brief and choice list, another fresh contributor and a separately verified classification table. The corrected production candidate 51e93ca passed independent implementation review.

## 2026-12-07 · Stage 5 adoption and review handoff

The [sealed repeat, runnable patch, probe and independent decision table](https://github.com/zocimek/pudelkowo/pull/16#issuecomment-7467381197) cover the frozen brief and choice list above at a4eb2d4. The fresh contributor and separate auditor both used gpt-6.2-astra. All 20 keyboard checkpoints passed. The auditor verified zero unresolved required guesses. The outer inset and standalone locale parameter were discretionary.
The auditor also identified two missed explicit requirements. The contributor guide now identifies the translated specimen label. Learning and Feedback own the specified surface and typography. The check and static catalog build passed during correction. Final-head review, corrected exercise replay, CI and browser receipts belong on the PR. VoiceOver/Safari, NVDA/Firefox, final Claude review and owner acceptance remain outstanding.

## 2026-12-07 · Final review correction

Independent review measured the explanatory paragraph at 16/24 instead of the documented 18/28. Learning now supplies the body role to its children. The contrast gate also reported that the heading's glyph rectangle extended beyond its painted panel. Block padding contains the title while preserving the full inline width for boxes. All three focused Learning journeys passed their light-theme scans after reproducing the failure. The final review and QA receipts are recorded on PR #16.

## 2026-12-07 · Token policy verification

Registered the Learning panel's block padding as one file-specific, explained declaration. The scanner and empty baseline retain their existing scope. Independent review confirmed the 18/28 explanation, full available panel width and 8 px block inset in both languages and themes. The complete check, 35 stories per theme and 94 deployment cases passed. Hand off this revision with final QA evidence and CI.

## 2026-12-07 · Attribution correction for issue #50

The contributor and separate decision reviewer identified themselves as Codex based on GPT-6. The controller’s session metadata records gpt-6.2-astra for both. They tested 132bfcb plus the [runnable exercise patch, decision tables and captures](https://github.com/zocimek/pudelkowo/pull/16#issuecomment-7467309652). Keyboard journeys passed in all four combinations. The independent audit rejected three required choices: evidence order, initial answer/Check availability and padding-driven grid reflow.

The [sealed repeat, runnable patch, probe and independent decision table](https://github.com/zocimek/pudelkowo/pull/16#issuecomment-7467381197) cover the frozen brief and choice list above at a4eb2d4. The linked contributor and auditor reports identify Codex based on GPT-6. The controller’s session metadata records gpt-6.2-astra for each. All 20 keyboard checkpoints passed. The auditor verified zero unresolved required guesses. The outer inset and standalone locale parameter were discretionary.

**7 December attribution clarification.** This correction supersedes the earlier claim that both model identities were verified in turn metadata.
