# Final gate checks

Application head: `caa5c00` (five review-fix commits on `96886e0`). Run `pr64-continue-99eb478a85114c92889f7d60c81a3e2b`, macOS, Claude Code Seatbelt sandbox, 2026-12-09.

Status: not complete. GPT sol finding 2 (expiry concealment) is open pending an owner decision; see `ACC-2.4-expiry` in PLAN.

## Validation gate (`validation.commands`, in order)

| Command | Local result at `caa5c00` | CI |
| --- | --- | --- |
| `npm run check` | Pass: 335 unit and 11 integration tests, token guard, typecheck, 100% statements/branches/functions/lines | Pending on the pushed head |
| `npm run test:e2e` | Pass: build, then `npx playwright test` 42/42 in Chromium, Firefox and WebKit | Pending |
| `npm run test:storybook` | Partial: Storybook build pass; Playwright catalog 257/257 pass. `.storybook/test-themes.mjs` cannot launch Chromium inside Seatbelt (`MachPortRendezvousServer: Permission denied`) | Pending |
| `npm run check:go` | Not runnable here: golangci-lint fetch fails TLS verification through the sandbox proxy. `go vet ./...` and `go test ./...` passed offline at `96886e0`; no Go change since | Pending |
| `npm run check:api` | Not runnable here: drift controls create Git worktrees under the read-only `.git/worktrees`, and `oasdiff` was not installed. No contract change since `96886e0` | Pending |
| `npm run check:db` | Pass at `96886e0`; no database change since | Pending |

All six commands passed in CI at `96886e0`: [push run 48205598905](https://github.com/zocimek/pudelkowo/actions/runs/48205598905) and [pull_request run 48205603786](https://github.com/zocimek/pudelkowo/actions/runs/48205603786).

## Integration and browser-to-database journey

- `GOPROXY=off npm run test:go:integration` passed against Docker PostgreSQL at `96886e0`, including `TestAccessSessionPostgreSQL`, `TestIdentityHTTPPostgres` and `TestIndividualAccessMigration`.
- Checkout-owned HTTPS/Go/PostgreSQL stack (`sh .ai/scripts/test-env-up.sh --accounts`, then `npx playwright test -c tests/qa/individual-access.config.ts`): 3/3 in Chromium, Firefox and WebKit after each review-fix commit, last at `caa5c00`.
- No screenshots: the fixes change state timing and keying, not rendering. The visible journey is covered by the three-engine run above.

## Style compliance

`npm run check:tokens` passed inside `npm run check`. No auto-fixable findings.
