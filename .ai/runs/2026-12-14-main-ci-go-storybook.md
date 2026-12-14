# Restore green CI on main

Goals: fix the two hosted checks that fail on `main` after #70: `govulncheck` on Go 1.27.4 and the Firefox near-fit Storybook test.
Specification: None
Status: in-progress

## 2026-12-14 · Go 1.27.5 and settled-scroll assertions

- **Go:** `GO-2026-7049`, `-7051` and `-7052` affect `net/http` in 1.27.4 and are fixed in 1.27.5. Bumped `backend/go.mod`, `tools/db-checks/go.mod`, `tools/openapi/toolchain.sh` and the README recipe; local `check:go` reports no vulnerabilities.
- **Storybook:** a probe in the `playwright:v1.65.1-noble` container showed Firefox's smooth scroll still 0.13 px short of a 1 px near fit after 1 s and settling by 2 s; the product reveal is correct. The Step-fit tests now wait for the scroll position to settle for 10 frames, then assert the exact geometry ([workspace.spec.ts](../../tests/storybook/workspace.spec.ts)). In the container: workspace spec 57/57 in three engines, Firefox Step-fit cases 70/70 under parallel load.
- **Next:** full local mirror, push, PR; merge only after every hosted check is green on the head.

## 2026-12-14 · Report the measured geometry when the Step fit fails

- **Scope:** hosted Firefox still failed the near fit after the scroll settled, so the cause is geometry on the GitHub runner, not timing; the container never reproduced it. The fit assertion now prints the scroll position and every measured rectangle on failure ([workspace.spec.ts](../../tests/storybook/workspace.spec.ts)).
- **Verification:** workspace spec passes locally in three engines.
- **Next:** read the runner's numbers from this CI run and fix the actual cause; do not merge until all hosted checks are green.

## 2026-12-14 · Let the reveal own scrolling below md

- **Root cause:** the new failure message showed hosted Firefox settled at `scroll` 411.5 with the heading at −103 px: the heading's focus scroll landed after the reveal had measured, and both scrolls added up (≈291.5 + 120). Below md the Build → Step focus now uses `preventScroll`, so only the reveal scrolls; desktop keeps the default focus scroll ([Workspace.tsx](../../stories/laboratory/Workspace.tsx)).
- **Regression test:** an init script defers every default focus scroll to reproduce that order; it failed on the old code (heading pushed out) and passes on the fix.
- **Verification:** workspace spec 60/60 on macOS and in the Linux Playwright container.
- **Next:** full local mirror, push, hosted CI green on the exact head before merge.

## 2026-12-14 · Measure the reveal after the layout settles

- **Correction:** focus was not the cause; hosted Firefox still overshot by 104 px with focus scrolling disabled. A temporary per-frame trace (reverted in 6afbfc3) showed the reveal measuring while the page was 156 px taller (heading at page y 413, then 309 one frame later). Content that renders after the Step commit moves the region.
- **Fix:** Step now requests the reveal through an effect, and the reveal waits until the region keeps its page position for two frames (cap 30) before measuring and scrolling ([Workspace.tsx](../../stories/laboratory/Workspace.tsx)). The focus-order test is replaced by one that adds a 156 px block on Step and removes it two frames later: it fails on the previous code in all three engines with the hosted signature and passes now.
- **Verification:** workspace spec 60/60 on macOS and in the Linux container.
- **Next:** full local mirror, push, hosted CI green on the exact head before merge.

## 2026-12-14 · Re-aim the reveal while the layout settles

- **Why again:** on 2b6ede9 the pull_request run passed but the push run failed with the same 104 px overshoot: on a loaded runner the late layout change outlasts a fixed two-frame wait.
- **Fix:** the reveal aims at an absolute scroll position computed from page coordinates and re-aims on every `ResizeObserver` change of the workspace or document during the second after Step; each `scrollTo` supersedes a smooth scroll in progress. The late-settle test now removes its 156 px block after 300 ms; the two-frame version fails it, the new code passes. The scroll recorder follows `scrollTo`, and the reduced-motion test asserts that every reveal scroll is instant.
- **Verification:** workspace spec 60/60 on macOS; 300/300 in the Linux Playwright container pinned to one CPU (`--repeat-each=5`).
- **Unrelated:** the push run also failed `[firefox] individual-account.static.spec.ts` "Polish generic recovery, expired mail link and session expiry" (alert not found); it passed in the pull_request run on the same head and this PR does not touch that flow.
- **Next:** full local mirror, push, all hosted checks green on both runs of the exact head before merge.
