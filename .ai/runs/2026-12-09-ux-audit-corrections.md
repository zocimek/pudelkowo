# UX audit corrections and design handoffs

Goals: Audit Storybook, the Orbita prototype and production in a real browser. Apply the Product Owner-approved corrections (findings 1, 3, 4, 5, 7, 17). Publish the three design implementation handoffs. The header profile change (finding 2) ships separately after #67.
Specification: None (design contracts: [audit](../design/2026-12-09-ux-audit.md), [handoffs](../design/handoffs/))
Status: in-progress

## 2026-12-09

- **Scope:**
  - Browser audit of Storybook, the Orbita prototype and production. Report in [the audit](../design/2026-12-09-ux-audit.md).
  - Owner-approved corrections in `src/design-system/learner/LearnerHome.tsx`, `stories/learning`, `stories/laboratory` and `prototypes/educational-core` (findings 1, 3, 4, 5, 7, 17).
  - [Handoffs](../design/handoffs/) and the [Laboratory workspace amendment](../design/references.md#laboratory-workspace).
- **Decisions:**
  - The header profile button (finding 2) waits for #67 to merge.
  - The inverse exercise keeps 3 tokens per tray (21 → 7).
  - Stale prototype verify steps ("Utwórz konto pokazowe", 15 screens) were already failing at HEAD and now follow the current flow.
- **Verification:**
  - `npm run check` and `npm run build` pass.
  - The implementer reports `test:e2e` (18) and `test:storybook` (269) passing.
  - All nine prototype verify scripts, prototype `tsc` and vitest (100% coverage) pass.
  - Coordinator browser check: Home → first lesson, s02 typed question, and Lab at 320 × 568 with the task collapsed and the effect visible after Step.
- **Next:** Codex Astra review, PR, then the header follow-up after #67.

## 2026-12-09 · Codex Astra round 1 fixes

- **Scope:** fixes for all nine Codex Astra findings on c7e7eb8.
  - High: a solved Storybook lesson can no longer revert, and the s02 attempt is scoped to the profile and cleared on sign-out.
  - Medium: Results shows its local status only after a check, the Home lesson link takes focus after Step, the s02 form handles focus and ARIA, and assertions check per-tray counts and the reset value.
  - Low: handoff paths, settled untrusted-exit wording, and EN "counters" throughout.
- **Verification:**
  - `npm run check` and `npm run build` pass.
  - The implementer reports `test:storybook` 281 and `test:e2e` 18 passing.
  - Prototype: nine verify scripts, `tsc` and vitest at 100%.
- **Next:** Codex Astra round 2, then PR.

## 2026-12-09 · Codex Astra round 2 fixes

- **Scope:**
  - The simulation reset and First visit now clear guest scenario answers.
  - The s02 correction is announced once, and the field gets `aria-invalid`.
  - Focus moves to the success message after a solved Storybook lesson, and editing clears stale feedback.
  - One simulation footer in Results.
  - Stronger focus and reset assertions.
- **Verification:**
  - `npm run check`, `npm run build` and prototype `tsc` pass.
  - The implementer reports `test:storybook` 284 and `test:e2e` 18 passing; the prototype's nine verify scripts and vitest pass.
  - WebKit skips the Tab-order part of the lesson focus test, because it does not Tab to buttons by default.
- **Next:** Codex Astra round 3, then PR.

## 2026-12-09 · Codex Astra round 3 fixes

- **Scope:** one announcement path per submission, in the Storybook Lesson and prototype s02.
  - Retry feedback uses a live status that is cleared and set again, so a repeated answer is announced.
  - Success uses a separate non-live focus target.
  - The Lesson continuation link precedes the hint button.
  - The prototype Results caption is counted across all element types.
- **Verification:**
  - `npm run check`, `npm run build` and prototype `tsc` pass.
  - The implementer reports `test:storybook` 284 and `test:e2e` 18 passing; the nine verify scripts pass.
  - Screen-reader speech and the WebKit Tab step remain unverified.
- **Next:** Codex Astra round 4, then PR.

## 2026-12-09 · Codex Astra round 4 fixes

- **Scope:**
  - The s02 question remounts per owner, so a restored guest attempt shows its correction.
  - The s02 status is keyed by locale, so changing language replaces the status node and shows the translated correction (speech unmeasured).
  - The Storybook repeated-Enter test observes the clear and refill.
- **Verification:**
  - `npm run check`, `npm run build` and prototype `tsc` pass.
  - The nine verify scripts pass; the implementer confirmed the new owner assertion fails without the key.
- **Next:** Codex Astra round 5, then PR.

## 2026-12-09 · Independent review approved

- **Codex Astra round 5** (`-m gpt-6.2-astra`) approved 3850cde. It verified all round 4 fixes and found no new regressions.
- **Follow-up checks:**
  - Screen-reader speech for rejection, success and language switch.
  - WebKit Tab from Lesson success.
- **Next:** open the PR for owner review; header profile follow-up after #67 merges.

## 2026-12-10 · Sync with main after #64, #65 and #67

- **Merge:** `origin/main` merged cleanly. The new account tests from #64/#65/#67 asserted the old Home heading and the `A = 3` text, which this PR replaced with "Odkryj, jak program zmienia liczby" and MemoryBox A. They now assert the box A value (`toHaveText('3')`), which also rejects an unstepped box.
- **Docs:** the accounts handoff now marks #65/#67 merged and the header profile follow-up as unblocked.
- **Verification:** `npm run check` (751 unit tests), `npm run test:e2e` (93 passed), `check:go`, `check:db` pass; `check:api` reruns after commit.
- **Next:** fresh independent review, QA pass and the remaining local CI mirror, then arm automerge.

## 2026-12-10 · Review autofix (om-auto-review-pr, Codex Astra)

- **Lab at 320 × 568:** the prose read effect pushed "Następna" below the fold (measured bottom 582/574 px). Box changes keep the box-value face; prose effects move to `[data-effect-note]` in the label face (next line now ends at 534 px). New Storybook test asserts all four parts fit in PL and EN. The prototype capture `after-p-s05-step-320.png` predates this fix.
- **Academy focus:** a rejected answer returns focus to the field (Storybook and prototype); the prototype distinguishes blank from non-integer input and focuses the explanation after a correct prediction, per the educational-core handoff.
- **Tests and docs:** account tests assert box A is visible as well as `3`; the Results test checks the opened explanation and the exact `1` / `"1"` input. The accounts handoff splits the individual state (no alias in the session contract).
- **Verification:** `npm run check`, `npm run build`, `npm run test:e2e` (93), targeted Storybook specs (117, three engines), prototype vitest (93) pass. Not run here: prototype `verify-*.mjs` and `tsc` need the private course engine; `tests/qa/shared-device-exit.spec.ts` needs the QA environment.
- **Next:** Codex re-review, then QA.

## 2026-12-10 · Review autofix round 2

- **Codex re-review of 1538b0c:** the prototype's second Academy question refocuses the Radix select trigger after a wrong choice (`verify-journeys.mjs` asserts it; not run here without the course engine). The Laboratory handoff now limits heading focus to Step from Build, with a Storybook test. The Results input and the shell journey assert visibility too.
- **Verification:** `npm run check`, `npm run build`, Storybook workspace/live-progress (72, three engines), `tests/e2e/shell.spec.ts` (12), prototype vitest (93) pass.
- **Next:** Codex re-review, then QA.

## 2026-12-10 · QA fix: Step from Build at 320 × 568 (PL)

- **Inherited QA FAIL (P1):** at scrollY 0, Krok from Build left "Linia 2 · Zwiększ B o A" at 554–577 px of 568, because the PL effect note wraps. Below md, every Step now scrolls `[data-labor-next]` into view with `block: 'nearest'` (`instant` under reduced motion, else smooth); a `scroll-margin-block-end` role absorbs Firefox's 1 px rounding. Copy and fonts unchanged; desktop does not scroll. The token guard now accepts spacing roles for `scroll-margin`.
- **Tests:** the 320 × 568 Storybook test covers Step from Build and via Execution in PL and EN; from Build it starts at scrollY 0 with a dispatched click, because Playwright's click scrolls Step into view and hid the failure. It failed for PL from Build before the fix. New checks: reduced motion uses `instant`, desktop makes no scroll call.
- **Verification:** `npm run check`, `npm run build`, Laboratory Storybook specs (132, three engines). Prototype s05 at 320 × 568 (shared `Workspace`), PL/EN light/dark, both paths: next line ends at 534–560 px.
- **Next:** Codex review of the delta, then QA rerun.

## 2026-12-10 · Codex review of the Step reveal

- **Region, not line:** `nearest` on the next line left the "Efekt kroku" heading clipped when the learner had scrolled past it on Execution. The reveal now measures heading top and next-line bottom together (`stepRevealEdge`) and aligns the heading start or the next-line end. Desktop keeps its existing heading focus and makes no reveal call (the previous entry's "desktop does not scroll" meant only that).
- **Tests:** the 320 × 568 test measures all five parts in one frame and adds Execution with the heading scrolled away (failed on the previous head). `narrowScreen.ts` joins the Vitest coverage gate at 100%; `npm run test` and `test:coverage` now also select `stories`.
- **Verification:** `npm run check` (759 unit tests), `npm run build`, Laboratory Storybook specs (138, three engines), prototype s05 at 320 × 568 PL/EN light/dark, both paths (next line ends at 534–560 px).
- **Next:** Codex re-review, then QA rerun.

## 2026-12-10 · Codex re-review: near fit

- **Near fit:** at 320 × 271 (PL, from Build) the 8 px end margin pushed the heading to −6 px although the 269 px region fits. `stepRevealDelta` now computes one `window.scrollBy` and shrinks the CSS scroll margins to the room the region leaves; a region taller than the viewport keeps its heading.
- **Tests:** new 320 × 271 Storybook case (failed on 63ba42e); the scroll spies follow `window.scrollBy`; unit tests cover the near-fit and tall cases at 100%.
- **Verification:** `npm run check` (760 unit tests), `npm run build`, Laboratory Storybook specs (141, three engines), prototype s05 at 320 × 568 PL/EN light/dark, both paths (534–560 px).
- **Next:** Codex re-review, then QA rerun.

## 2026-12-13 · Whole-pixel Step reveal for hosted Firefox

- **Scope:** hosted CI failed only `[firefox]` "near fit at 320 × 271" on 4df5dbd: the region fit, but a fractional scroll delta left it a fraction of a pixel past an edge. `stepRevealDelta` now returns a whole-pixel delta clamped to the range that keeps both the heading top and the "Następna" bottom in view ([narrowScreen.ts](../../stories/laboratory/narrowScreen.ts)).
- **Verification:** two new unit tests failed first, then passed; `test:coverage` (762) and the workspace Storybook specs in chromium, firefox and webkit (57) pass. The failure did not reproduce on macOS Firefox, so hosted CI on this head is the confirmation.
- **Next:** hosted CI green, then the owner-authorized merge (owner waived the manual VoiceOver check).
