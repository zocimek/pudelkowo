# Capability: account-sessions-and-profile-isolation

Delivered for [#31](https://github.com/zocimek/pudelkowo/issues/31), phases 1 and 2 of the [approved Accounts, Profiles & Application Shell specification](../2026-12-07-accounts-profiles-application-shell.md#phasing-and-implementation-plan), blob `8983d011109cd777e628200c96c134eff3628531c791a40cfd08f1f4df45c72d`. Individual enrollment, verification and recovery use checkout-owned QA with synthetic identities, local test mail and disposable PostgreSQL. Public enrollment remains closed. Public use requires the applicable Q05/Q06 decisions, transactional mail, validated session limits and an operational revocation and retention procedure. [Policy boundaries](../2026-12-07-accounts-profiles-application-shell.md#q05q06-decision-boundaries)

## Requirement: Enter learning as a guest

The shell SHALL keep public learning available independently of account services.

### Scenario: Restore a guest route

- WHEN a guest opens an existing exercise URL under a deployment subpath or leaves the optional sign-in screen while offline or with browser storage denied
- THEN the guest route remains usable, the learner can change between PL and EN, and the guest exit returns focus to the originating screen.

Verified by [guest entry and keyboard return](../../../tests/e2e/access.static.spec.ts) and [nested production deployment](../../../tests/storybook/guest-deployment.spec.ts).

## Requirement: Verify and recover an eligible individual QA account

The service SHALL require proof of email control and expire old access after successful password recovery. The [versioned OpenAPI contract](../../../contracts/individual-access/v1/openapi.yaml), generated bindings and [additive schema](../../../backend/db/migrations/20261209000000_individual_access.sql) define the individual service boundary. [Migration acceptance](../../../backend/integration/individual_access_test.go)

### Scenario: Complete competing enrollment requests

- WHEN multiple verification challenges are requested for one normalized address and the signed-out mailbox holder opens a link and explicitly chooses a password
- THEN opening the link leaves the learner signed out, one activation establishes one individual account and profile, outstanding verification challenges fail, and the learner signs in explicitly.

### Scenario: Complete competing password resets

- WHEN two submissions race on a valid recovery link
- THEN exactly one changes the password, outstanding challenges and old sessions stop working, and a rejected link offers a fresh recovery request. The learner signs in explicitly using the new password.

Verified by [identity HTTP and PostgreSQL tests](../../../backend/integration/identity_test.go), the [expired-link browser fixture](../../../tests/e2e/individual-account.static.spec.ts), and [real browser acceptance](../../../tests/qa/individual-access.spec.ts). The PostgreSQL tests also exercise generic mail acknowledgements, address and client limits, and recovery after failed delivery. [Local spool tests](../../../backend/internal/testmail/spool_test.go)

## Requirement: Bound individual sessions and account-security authority

The service SHALL authorize individual operations against the current session and its own profile. Account-security changes SHALL require scoped proof and current password as applicable.

### Scenario: Resume with a valid cookie

- WHEN a valid individual session is used in a fresh document
- THEN discovery restores the authorized individual context. Discovery with a missing, expired or revoked session leaves sign-in and public learning available. Trusted-device persistence is opt-in and gated on a successful storage probe.

### Scenario: Bound session activity

- WHEN the service receives session discovery, an activity signal, password confirmation or a request to revoke other sessions
- THEN discovery leaves the idle deadline unchanged regardless of the `Learner-Activity` header. Authorized activity signals advance activity at most once per session every five minutes. Successful password confirmation and revocation of other sessions advance activity only with `Learner-Activity: interactive`. Activity at either the idle or absolute deadline is denied. A stale context or a revoked session cannot extend access.

### Scenario: Confirm account security and revoke other sessions

- WHEN the learner confirms the current password and submits revocation with current scoped proof and password
- THEN other sessions are revoked and the current session remains usable. A fresh document restores the session without the original document's proof. Proof expires after five minutes and replacement invalidates the earlier proof.

Verified by [session HTTP and PostgreSQL tests](../../../backend/integration/accesssession_test.go), [session state tests](../../../src/account/session.test.ts), the [trusted-device browser fixture](../../../tests/e2e/individual-account.static.spec.ts), and [real browser acceptance](../../../tests/qa/individual-access.spec.ts). The PostgreSQL tests also exercise bounded login and password-confirmation backoff, recovery after cooldown, and independent trusted and untrusted deadlines.

## Requirement: End individual access online

The shell SHALL return the learner to the originating guest route after confirmed online logout. A protected route opened with that browser's revoked session SHALL require sign-in again.

### Scenario: Sign out and return to guest learning

- WHEN the learner confirms online sign-out from individual account settings
- THEN the identified session is revoked, its cookie no longer grants private access, and the guest route is usable. A logout request for the old session cannot revoke or replace a newer session.

Verified by [online logout in real browsers](../../../tests/qa/individual-access.spec.ts) and [session revocation and replacement tests](../../../backend/integration/accesssession_test.go).

Family handoff and sibling authorization belong to [#32](https://github.com/zocimek/pudelkowo/issues/32). Profile preferences and their stale-write behavior belong to [#33](https://github.com/zocimek/pudelkowo/issues/33). Full shared-device exit, including pending learning work, offline handoff and browser history, belongs to [#36](https://github.com/zocimek/pudelkowo/issues/36). [Approved phasing](../2026-12-07-accounts-profiles-application-shell.md#phasing-and-implementation-plan)

## Verify synthetic account access

From the checkout root, use the [validation prerequisites](../../../README.md#prepare-a-clean-checkout-for-validation) and [account QA setup](../../../README.md#run-synthetic-account-qa). On macOS Codex with seatbelt, obtain native browser approval before launching Playwright.

```sh
sh .ai/scripts/test-env-up.sh --accounts
npx playwright test -c tests/qa/individual-access.config.ts
sh .ai/scripts/test-env-down.sh
```

The standalone test uses the same checkout's HTTPS preview and mailbox. Chromium, Firefox and WebKit each completed the full journey at `ea3167bdfd5c0fccd29b568c5089fe0e33f881e083bda24c591cde9e848f07b0`. `npm run check` and `npm run build` passed on the preceding combined application head `868a4794d74e7535151051f70d4a3259a8522469bc7480870cb4f357d4ae8e0e` with the standalone test staged and 100% measured unit coverage. The separate [delivery gates](../../../SDLC.md#validation) cover standard browser suites, Go, OpenAPI, the database and service lifecycle. [QA launcher evidence](../../runs/2026-12-09-e09-s02/checkpoint-acc-2.4b-wiring.md)

For a manual check, start the HTTPS account preview and run the README's browser command twice with `--headed` and distinct session names. Choose EN in both sessions and use a fresh `.test` address and two disposable passwords of at least 15 characters.

1. In the first browser, visit **Progress**, choose **Sign in**, then **Create an individual account**. Request the email, open the matching [local activation link](../../../README.md#read-synthetic-account-mail-during-qa), submit a password, then explicitly sign in. Open the account route in a fresh tab and see **Account security**.
2. Sign in with the same account in the second browser. In the first browser, use **Confirm password** then **Sign out other sessions**. Reload the second browser and confirm it requires sign-in. The first browser still shows the account.
3. In the second browser, request **Reset your password**, open the matching local reset link and submit the new password. Confirm the first browser requires sign-in on reload and that the old password fails. From **Progress**, sign in with the new password and confirm **Sign out** returns to guest **Progress**. Close both browser sessions and follow the README teardown.

## Shared-device exit on individual sessions

This record covers the individual-session shared-device exit increment from [#36](https://github.com/zocimek/pudelkowo/issues/36). The [accepted specification](../2026-12-07-accounts-profiles-application-shell.md#added-requirement-end-private-device-access) retains the wider account lifecycle. Pending learning writes and their retention and disposal remain open with #36 and Q06.

## Requirement: End private device access while preserving guest work

The shell SHALL conceal the individual account on confirmed exit and keep guest navigation, work and language available.

### Scenario: Cancel or finish logout

- WHEN the learner cancels confirmation, THEN the session stays active.
- WHEN the learner confirms, THEN the shell leaves the private view immediately. With connectivity, a session-scoped revocation makes the old cookie unusable and private links require authentication.

### Scenario: Pending exit with or without browser storage

- WHEN the network is unavailable, THEN the shell retains pending intent by public session instance ID, checks it before discovering private state after reload, and blocks sign-in until the matching exit is confirmed. Open tabs receive exit notices. The shell retries on reconnect and every 60 seconds while the document runs online, with at most one logout request in flight per session instance per tab.
- WHEN a logout request receives no response within 30 seconds, THEN the client aborts the request and ignores its late result. The intent stays pending and can retry on reconnect, on the next eligible 60-second tick, or when the learner selects **Try again**.
- WHEN writing the marker fails, THEN the current document retains the intent in memory and allows guest use while revocation is pending. The warning explains that reopening can restore access. A remembered session uses the longer configured lifetime, a shared session expires after 30 minutes of inactivity or 8 hours from sign-in, whichever comes first, and an unknown mode shows a general warning.

### Scenario: Late acknowledgement and replacement session

- WHEN the server revokes A and delivers its acknowledgement after B signs in, THEN the logout response sends no cookie update and B stays usable.
- WHEN a retry for A carries B's live cookie, THEN the API returns a conflict without setting a cookie or confirming whether A was revoked. The shell retires only A's local intent. B appears through ordinary session discovery or sign-in independently of the conflict.

### Scenario: Back and private restoration

- WHEN the private document receives `pagehide`, THEN it synchronously removes private controls and management proof.
- WHEN a cached document receives persisted `pageshow`, THEN it checks pending intent and revalidates the live session before displaying private controls. An expired or revoked session falls back to guest access.

## Verification

Run the [shared-device browser suite](../../../tests/qa/shared-device-exit.spec.ts) with its [Playwright configuration](../../../tests/qa/shared-device-exit.config.ts) against the checkout-owned account service. It verifies the delayed acknowledgement in the live shell and sends an explicit server request to check the 409 and cookie contract. [Session unit tests](../../../src/account/session.test.ts) exercise the shell's 409 handling and the timeout boundary, ignored late reply and subsequent retry. The [exact-head QA handoff](../../runs/2026-12-09-e09-s07/HANDOFF.md#logout-timeout-and-exact-head-qa) records the live results and distinguishes genuine Chromium BFCache restoration from fresh-document Back.
