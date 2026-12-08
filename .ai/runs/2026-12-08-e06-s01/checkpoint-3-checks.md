# Phase 3 shared verification and QA lifecycle

At 2edb66c the conductor ran the four OM commands in order in the integrated checkout, then ran the lifecycle regression with local Docker and Node 26.13.1 on macOS arm64. All five commands exited 0.

| Command | Observed outcome |
|---|---|
| npm run check | Formatting, lint, token guard, typecheck, 131 unit tests with per-file 100% gates, 11 React integration tests. The new QA config module measured 7/7 functions, 55/55 branches and 23/23 lines. |
| npm run test:e2e | Production build and 18 browser cases passed. |
| npm run test:storybook | Built the catalog and app, ran both theme suites and 257 three-engine browser cases. |
| npm run check:go | Formatting, vet, pinned lint, 105/105 measured statements in scope, race and live govulncheck passed. [Negative controls and metric limits](checkpoint-3.1-checks.md) |
| node .ai/scripts/test-env-check.mjs | Missing Docker, independent lock, concurrent reuse, force restart, changed inputs, missing asset recovery, foreign PID and volume protection, dead supervisor recovery, corrupted descriptor and port collisions passed. |

Manual replay from a clean checkout: run `sh .ai/scripts/test-env-up.sh` twice, check identical web/API ports and the reused flag, inspect /livez and /readyz without printing the credentials file, then run `sh .ai/scripts/test-env-down.sh`. A separate developer volume should retain its sentinel. The full two-worktree rehearsal belongs to phase 4.

[Push CI](https://github.com/zocimek/pudelkowo/actions/runs/48145494337) and [PR CI](https://github.com/zocimek/pudelkowo/actions/runs/48145507694) cover this code head. The first independent review requested the completed evidence. Follow-up tasks also own failure injection, safe teardown ordering, development dependency isolation and the lint scope for the QA launchers.
