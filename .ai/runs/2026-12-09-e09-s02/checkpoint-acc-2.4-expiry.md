# Checkpoint ACC-2.4-expiry (implementation)

Uncommitted at the time of writing; the coordinator commits and flips the PLAN row.

## Design

- Server: `response.deadline` makes `send` write `Session-Expires-At` (RFC 3339 UTC, floored to the second so it is never later than the real deadline). `Handler.deadline` is `min(lastActivity + idle(trust), expires)`, the same terms `live` enforces; login uses the new session, discovery the unchanged loaded state. Absent on every non-200. Go bindings regenerated with oapi-codegen v2.9.0 (built from the module cache), header comment kept at `v2.9.0`.
- Client API: `login`/`discover` return an optional `deadline` `{wall, mono}` = request-start wall/monotonic time + (`Session-Expires-At` - `Date`) - 1000 ms. A missing or non-RFC-3339 header, or a missing `Date`, yields no deadline. TS bindings regenerated with `npm run generate:api:ts`.
- Session: one `known` deadline per binding (instance + context version) and an `expiryGeneration` counter. Timers are never cancelled; a callback from an older generation returns at once. Timers re-arm in chunks of at most 1 hour and re-check both bounds. `expire()` aborts the context via `setSession(null)`, shows `checking`, and revalidates through the existing `revalidate(true)` when visible and online. `focus`, `visibilitychange`, `pageshow`, `online` run `overdue()` before the online guard or any request; it is true on either bound, a backward wall clock, or a non-advancing/non-finite monotonic reading. A response past its own deadline renders nothing private (discovery: guest, login: `expired`) and starts no further discovery.
- Adoption: new binding always starts a generation; same binding only with a later wall deadline; a response without a deadline retires the known one. Renewal: after an activity 204, or a successful `confirm`/`revoke` (both send `Learner-Activity: interactive`), `renew()` runs one passive discovery (only when a deadline is known) and adopts only a later same-binding deadline. Cross-tab: `{deadline: {sessionInstanceId, contextVersion, wall}}` over the existing channel, posted only when an own response moved a same-binding deadline later; receivers adopt only a later wall deadline for their own binding and derive their monotonic bound from the wall value. `BroadcastChannel` construction is wrapped.

## Tests and evidence

RED was recorded by running the new tests against unchanged production code (only the regenerated bindings present), GREEN after the change.

- `backend/internal/accesssession/expiry_test.go`: `TestLoginAdvertisesEffectiveDeadline`, `TestDiscoveryAdvertisesEffectiveDeadline` (idle earlier, absolute earlier, trusted idle, floor to second, body unchanged, no writes), `TestDiscoveryDeadlineMovesOnlyWithAcceptedActivity`, `TestSessionDeadlineAbsentOnFailures`. RED: 7 failing subtests/tests (header empty); `...AbsentOnFailures` passed at RED by construction. GREEN after the change.
- `backend/integration/accesssession_test.go` subtest `advertised session deadline` (PostgreSQL via testcontainers): login/discovery header, trusted idle, unchanged by discovery, moved by an accepted signal and by an interactive operation, capped at the absolute expiry, absent on 401. RED was not captured separately (written alongside the change); GREEN: passes.
- `src/api/individual-access/client.test.ts` (3 new tests): derivation from request start, transit-independent; five missing/invalid header cases; no deadline read for other operations. RED: derivation test failed; the "no deadline" cases pass on old code by construction. GREEN: all pass.
- `src/account/sessionExpiry.test.ts` (32 tests, fake timers): RED run on old code: 20 failed, 11 passed (the passing ones assert absence of behavior or hold on the old code: the four wake events, offline no-fetch, hidden-tab, header-missing cases, 401). GREEN: all 32 pass. Covers owner cases 1-3, missing/invalid headers, past-deadline arrival (discovery and login), 30-day bounded re-arm, constructor failure, exactly one renewal discovery per ack/interactive success and none for passive reads/failures/unknown deadline, and cross-tab notices (stale, reordered, foreign, malformed).

## Commands

- `GOPROXY=off go test -count=1 -cover ./...` in `backend`: ok, accesssession 100.0% statements.
- `GOPROXY=off go vet ./...` and `go vet -tags=integration ./integration`: clean.
- `GOPROXY=off go test -tags=integration -count=1 -run TestAccessSessionPostgreSQL ./integration`: ok (Docker available).
- `npm run check:go`: BLOCKED in the sandbox at `golangci-lint` download (`proxy.golang.org` denied); the lint, govulncheck and coverage-gate steps did not run.
- `npm run format`, `npm run check` (exit 0), `npm run build`: pass. 390 unit tests, 100% statements, branches, functions and lines (1098/1098, 1035/1035, 274/274, 1004/1004); 11 integration tests.
- `npm run check:api`: failed (`1 !== 0`, drift/baseline checks need the pinned oasdiff binary and worktrees, not installed offline); not verified here.

## Deviations and notes

- No spec deviation. `Session-Expires-At` is floored to the second. The poll still runs only while a session exists, so a stalled revalidation after expiry waits for its own result (unchanged behavior for `changed`).
- `overdue()` also fires on non-finite monotonic readings (treated as an unverifiable suspension).
- `tools/openapi-typescript/node_modules` was installed with `npm ci --offline` (ignored by git).
