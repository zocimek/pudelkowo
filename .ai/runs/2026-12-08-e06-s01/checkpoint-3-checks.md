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

Both hosted workflow runs on 2edb66c completed successfully. Each passed verify, Storybook, Go checks and the Docker integration job including the QA lifecycle regression. This exact-head evidence resolves the missing-verification observation for the original code. The revised runtime and failure checks require fresh gates and Opus re-review.

The follow-ups integrated at e7f3101 and 7bbf5c0. The ordered frontend check, root E2E, Storybook and Go gate passed on 7bbf5c0 with 145 unit cases, 11 frontend integration cases, 18 root browser cases and 257 Storybook browser cases. Go reported 113/113 measured statements in scope and no known vulnerabilities. The separate Docker process suite and QA lifecycle passed on the integrated runtime. Failures for Go toolchain/module and image pull left no owned resources. Missing Docker during teardown kept the descriptor running for recovery. Isolated dependency installation preserved a developer sentinel; supervisor death closed the API via stdin. A malformed owner record recovered from the private backup. Stopped-state verification passed after removing all run-owned resources.

Retained the native 600 s freshness and bounded 300 s lock wait. The service validates shutdown settings up to 60 s. Optional styling observations did not require a separate framework. Unit-testable settings, identity, freshness and lock decisions are measured in the Vitest per-file gate. Filesystem, IPC, container and host process interactions are exercised separately in the Docker job. The 100% threshold checker caps incomplete rounded coverage below 100 in v2.23.1 pkg/testcoverage/coverage/types.go.

Incremental reviewer claude-opus-5-5 approved 7bbf5c0. The evidence blocker is resolved. N5 is addressed by the checkpoint update at 675e9bf. The QA worker is checking N1–N4. Phase 4 will document the internal pipe setting. An extra log on normal pipe closure has no operational consumer and adds noise to routine teardown.
Integrated 3f69e99 is the same runtime and test change as Sol commit 6db741d. The worker ran the full Docker QA lifecycle on that commit. The npm negative control, binary failure install-cache reuse, PostgreSQL collision diagnostic, empty owner lock preservation, double-corrupt-record guidance, restored teardown and all prior cases passed. Root tester reran npm run check (145 unit, 11 React integration, four 100% measures) and npm run build on 3f69e99. N2 deliberately preserves an empty lock to avoid stealing the native owner's mkdir and documents an empty-only manual rmdir after verifying quiescence. N5 checkpoint updated in 675e9bf. Both 7bbf5c0 CI runs are green. No app or API change since that head.
