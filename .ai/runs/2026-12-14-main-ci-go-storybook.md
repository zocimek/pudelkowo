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
