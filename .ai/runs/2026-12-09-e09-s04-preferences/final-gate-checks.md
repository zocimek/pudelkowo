# Final gate: PR #67 at `8dfd7b8be392524fe8bd31beca882c18b01fb035aba51942cd923b34e8473404`

2026-12-09, `om-auto-continue-pr-loop` run `claude-pr67-a87efddd7c5448eaae3df64cfd26755c`. Target `feat/32-family-profiles` at `a6ca1b9115db2122b7338b358bc7f5e8535ac904460e724fad70071c72f36c46`, merge base `8dffe4cf3568eccd84ba7c497503824133ea57e781c699b2eae0d321210f38f2`.

## Validation gate (`validation.commands`)

| Command                  | Local result                                                                                                                                                                                                                          | Exact-head CI                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `npm run check`          | Passed: 545 unit tests, 100% statements, branches, functions and lines (1521/1616/362/1376), 11 integration tests                                                                                                                     | verify: passed                                    |
| `npm run test:e2e`       | Passed when run in parts (browser preflight, build, `npx playwright test`): 93/93 in Chromium, Firefox and WebKit                                                                                                                     |                                                   |
| `npm run test:storybook` | Storybook build passed and Playwright passed 257/257. `.storybook/test-themes.mjs` could not launch Chromium inside the macOS sandbox (`bootstrap_check_in ... Permission denied`); this is an environment limit, not a story failure | storybook: passed, full script                    |
| `npm run check:go`       | Not runnable locally: Go could not verify TLS through the sandbox proxy (`x509: OSStatus -26276`). Nothing under `backend/` changed since `939afaf`                                                                                   | Go checks and Go PostgreSQL integration: passed   |
| `npm run check:api`      | Not runnable locally: `oasdiff` was not installed in this worktree and the sandbox blocks `git worktree add`. Nothing under `contracts/` or `tools/openapi/` changed since `939afaf`                                                  | verify (`install:api:tools`, `check:api`): passed |
| `npm run check:db`       | Passed: immutable migrations through `20261208000000` and sqlc output verified                                                                                                                                                        | Go checks job: passed                             |

CI for the exact head: [run 48322091796](https://github.com/zocimek/pudelkowo/actions/runs/48322091796) and [run 48322078097](https://github.com/zocimek/pudelkowo/actions/runs/48322078097), 8/8 jobs passed.

## Integration suite

Live checkout-owned HTTPS, Go and PostgreSQL QA in Chromium, Firefox and WebKit, run on this head with a fresh environment for each suite because a combined run exhausts the client sign-in quota:

- `tests/qa/profile-preferences.config.ts`: 12/12. Covers saving, restoring after a fresh sign-in, isolation between two profiles, failure and retry, a stale write and guest separation.
- `tests/qa/shared-device-exit.config.ts`: 15/15.
- `tests/qa/family-access.config.ts`: 8 passed, 4 skipped by design (the native tab-switch cases run in Chromium only).
- `tests/qa/individual-access.config.ts`: 3/3.

The launcher failed twice with `QA PostgreSQL is missing an IPv4 loopback port` before succeeding on the third attempt. Docker was healthy; this looks like a transient port-allocation problem.

## Style compliance

The design-token guard (`check:tokens`) and lint run inside `npm run check` and passed. No auto-fixable findings, and no residual findings.

## Independent review

Codex CLI `gpt-6.2-sol`, non-interactive: REQUEST CHANGES on `4b460a8`, `7872261` and `210b08d`, then APPROVE on `8dfd7b8`. All findings were verified fixed. Details are in [checkpoint-pref-2-checks.md](checkpoint-pref-2-checks.md).
