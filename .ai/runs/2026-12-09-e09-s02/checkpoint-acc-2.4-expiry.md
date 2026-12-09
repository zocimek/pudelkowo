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

## Astra review of f92aa18

Verdict: REQUEST CHANGES (6 findings, all confirmed and fixed; uncommitted).

1. Overlapping exits (caa5c00, `session.ts`): a superseded exit's acknowledgement was discarded. Fix: `acknowledge(id)` records every `ok`/`changed` reply (and removes the marker when possible) before the current-exit check; only the current exit finishes the UI transition. Test: `handles ignored messages, storage races and replaced cookie logout conflict` now requires one logout per session ID (`[id, newer, null]`), an unremovable A marker, and a successful sign-in. RED on f92aa18, GREEN.
2. Overdue renewal adoption: `adoptNotice` and `renew` call `expireIfOverdue()` before adopting. Tests: `conceals and revalidates instead of adopting a notice that arrives after the old deadline`, `... a renewal reply that arrives after the old deadline`. RED, GREEN.
3. Private entry points: `activity`, `confirm`, `revoke` call `expireIfOverdue()` (both bounds, backward clock) and send no private POST. Tests: `sends no private request from {activity,confirm,revoke} after the deadline and before the expiry callback`. RED (timed out on a stalled request), GREEN.
4. Synchronous concealment: `expire()` now runs `flushSync(withdraw)` (the `pagehide` mechanism, without setting `hidden`) before revalidation. Tests in `src/App.test.tsx`: `removes the private account controls from the page before revalidation starts on the {timer,wake} path` assert the DOM when fetch is called. RED, GREEN (also re-confirmed RED by reverting only the `flushSync`).
5. Late replacement login: retires binding/timer, clears the session and proof, shows the guest view, posts `changed`, returns `expired`. Test: `retires the previous session when a replacement login arrives past its own deadline`. RED, GREEN.
6. Strict wire dates (`client.ts`): `Date` must match IMF-fixdate and round-trip through `toUTCString`; `Session-Expires-At` must match RFC 3339 and its calendar fields must round-trip through `toISOString`. Tests: `reports no deadline for a lenient Date / an impossible Date / a deadline on an impossible calendar day`. RED, GREEN.

RED run on f92aa18 production code: 12 failed, 155 passed (account, App and client suites). GREEN: all pass.

Verification: `npm run format`; `npm run check` exit 0 with 401 unit tests, 100% statements/branches/functions/lines (1121/1121, 1059/1059, 278/278, 1021/1021), 11 integration tests; `npm run build` passes. No Go changes, so no Go tests were run. Browsers, QA environment and `check:api` were not run.

## QA session idle window

Design: `npm run qa:env:up -- --accounts --session-idle <60..1800>` (validated by `readUpOptions` in `.ai/scripts/test-env-config.mjs`; rejected without `--accounts`) adds `sessionIdle` to the serialized environment settings, so a change restarts the service. The launcher passes `PUDELKOWO_QA_SESSION_IDLE_SECONDS` to the Go service (never inheriting a shell value) and records `sessionIdleSeconds` (1800 by default) in the descriptor. The service reads it in `readAccessSettings`, only inside the existing supervised IPv4-loopback account QA mode (`PUDELKOWO_QA_ACCOUNTS=1`); any other mode or an out-of-range value fails at startup. It reaches `accesssession.Config.QAUntrustedIdle` with `QAEnabled`; `New` re-validates (QA only, whole seconds, 60 s to 30 min, below trusted idle) and `idle()` returns it for untrusted sessions, so `live` and `Session-Expires-At` share one value. Production default is unchanged.

Tests: Go `TestUntrustedIdleOverrideSettings`, `TestUntrustedIdleOverrideControlsDeadlineAndLiveness`, `TestLoginAdvertisesOverriddenDeadline`, `TestUntrustedIdleOverrideMustStayBelowTrustedIdle` (accesssession); `TestQASessionIdleOverrideIsReadOnlyInSupervisedAccountQA` (service). Vitest in `src/test-support/test-env-config.test.mjs` for `readUpOptions` and the action usage. Live (not run here): `tests/qa/session-expiry.spec.ts` with `tests/qa/session-expiry.config.ts` (idle concealment, wall-clock jump with a held discovery, renewal from a second tab). Shared helpers moved to `tests/qa/account-fixtures.ts` and `tests/qa/account-preview.ts`.

Verification: RED before implementation (Go build failures on the missing fields; 16 Vitest failures), then GREEN. `npm run format`, `npm run check` (exit 0, 423 unit tests, 100% statements/branches/functions/lines, 11 integration tests), `npm run build`, `cd backend && GOPROXY=off go test -count=1 ./...` and `go vet -tags=integration ./...` pass. The live spec is typechecked by `npm run typecheck` only; it was not run.

## Live spec rework (review of fb8c1de)

- Case 1 now holds every discovery after sign-in, requires an outstanding poll before the deadline and asserts concealment at the conservative deadline with zero answered discoveries. Case 2 wraps `window.fetch` before load and asserts no private control was mounted when each post-wake discovery was called. Case 3 renews at about 55% of the window, checks the renewed `Session-Expires-At` covers the observation time and uses a `MutationObserver` log to assert tab A never lost the Account heading from shortly before the old deadline.
- Tab B no longer clicks EN (the first tab already stored the language) and waits up to 20 s for the Account heading, reporting its discovery statuses on failure. The earlier failure cause was not proven by reading; the live run must confirm.
- `readUpOptions` uses `Object.hasOwn`, so inherited names such as `constructor` are rejected (RED, GREEN). README gives the runnable command and the 180 s limit.
- Verification: `npm run format`, `npm run check`, `npm run build`. Live run still outstanding.
- Case 1 (test fix): dispatches a window focus event after installing the discovery hold so the held poll happens immediately, instead of waiting for the 60 s periodic poll that may not fall before the deadline at `--session-idle 60`; assertions unchanged.

Astra re-review of fc23910 resolved all five earlier findings and left one minor: case 1 waited for a 60 s periodic poll that may not start in time at `--session-idle 60`. Triggering discovery by focus does not work, because focus revalidation conceals by design. Case 1 now drops the outstanding-poll requirement but keeps the discovery hold: the Account view is visible before the deadline, concealment falls within [deadline−5 s, deadline+1 s], and zero discovery responses reach the page. Live: passed at `--session-idle 60` (1.2 min) and at 120 s before this change (2.3 min).

## Owner QA failure: sign-in form reset on focus

Report: on `#/access` as a guest, typed email and password vanish after the tab loses and regains focus.

Root cause: `onFocus` (window `focus`, `visibilitychange`) and a persisted `pageshow` call `revalidate(true)`. With `conceal` set it unconditionally ran `update({ status: 'checking' })`. `AccessScreen` renders `LoginForm` only for `guest`, and shows a status paragraph for `checking`, so the form unmounted and remounted with empty state after the 401 reply. `unavailable` had the same exposure, and `withdraw()` (pagehide, expiry) also forced `checking` for a guest with no session. The wake check itself (`expireIfOverdue`) was not involved: `overdue()` returns false without a known deadline.

Regression: no, pre-existing. The new tests fail identically with `session.ts` from 899b88e (before the expiry work) and from 96886e0 (earlier QA head). The expiry work did not introduce it.

Fix (`src/account/session.ts`): `revalidate(true)` sets `checking` only when a session is bound; `withdraw()` conceals (status `checking`) only when a session is bound or a login is in flight. Real-session concealment, the deadline wake check and BFCache handling are unchanged.

Tests (`src/App.test.tsx`, "a guest sign-in draft survives passive revalidation"): blur then focus, visibilitychange hidden then visible, pageshow, persisted pageshow, slow pending discovery, and pagehide plus persisted restore. Each asserts the same DOM node identity and the typed values. RED: 5 of 6 failed (plain pageshow makes no request, so it passes before and after). GREEN after the fix. `npm run check`: 433 unit tests, 100% in all four coverage measures, 11 integration tests, 83 node tests; `npm run build` passes.

## Astra review of 931416b

Finding (Major, `session.ts:345`): `privateFailure()` clears the session and then calls `revalidate(true)` while the status is still `active`. The 931416b guard (`conceal && session`) saw a null session, skipped `checking`, and left the Account controls mounted until discovery settled. `pagehide` could then preserve that view in the BFCache. The same guard sat in `withdraw()`.

Fix (`src/account/session.ts`): one helper, `privateShown()` = `session !== null || signingIn || state.status === 'active'`, used by both `withdraw()` and `revalidate(true)`. Concealment follows whether a private view is shown, not the value of `session` after it was cleared. The `revalidate` conceal also clears `trusted`, as `withdraw()` does. `guest`, `unavailable` and `exiting` are not private, so the sign-in draft is kept. Not chosen: setting `checking` inside `privateFailure()`, which would leave `revalidate` and the other callers exposed to the same ordering.

Tests: `src/App.test.tsx` "a private view is concealed when its session is invalidated" (confirm and revoke, each returning expired and changed, rediscovery held pending; controls absent at once and through pagehide and persisted pageshow; plus a peer `changed` notice), and two `src/account/session.test.ts` cases for activity expired/changed (status `checking`, `trusted` false). Activity is unit-level only: the home activity wrapper is not reachable from the Account route. RED on 931416b: 4 App tests and 2 unit tests fail. The peer `changed` test passes before the fix because that handler runs with the session still bound; it is kept as a guard. The six draft-survival tests still pass.
