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

### Scenario: Conceal at the known deadline

- WHEN login or discovery returns the `Session-Expires-At` header, the earlier of the idle and absolute deadlines on the service clock
- THEN the shell derives a conservative local deadline from the request start, that header, the response `Date` header and a one-second margin. It renders nothing private from a response that arrives after its own deadline. At the deadline it conceals the account view and stops private requests without waiting for polling or a network reply, then revalidates through the existing passive discovery. A document that becomes visible, regains focus or resumes after the deadline conceals the previous view before its online check, revalidation or any private request. A wall-clock bound and a monotonic elapsed-time bound apply together, and a backward clock jump or an unverifiable suspension also conceals before discovery.
- WHEN an activity-signal acknowledgement or an interactive operation yields a later deadline for the same binding, adopted through one passive discovery or the session notification channel, or a direct login adopts a new binding with an earlier or later deadline
- THEN a new timer generation replaces the old one, and an older generation's callback never conceals the renewed or new session. Before adoption the known deadline still conceals, and fresh discovery restores the view. Local expiry works when the channel cannot be constructed, and timers are re-armed within bounded intervals for long trusted lifetimes.
- WHEN the server omits `Session-Expires-At`, or the response has no valid `Date` header
- THEN the shell keeps the existing discovery bound. Response bodies are unchanged for older and strict v1 clients.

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

## Requirement: Activate an explicitly authorized synthetic family

Delivered for [#32](https://github.com/zocimek/pudelkowo/issues/32), phase 3 of the approved specification. The service SHALL require checkout-owned QA, verified control of a synthetic `.test` mailbox and a live, account-specific fixture grant. Q05 still governs real guardian grants and recovery on someone else's behalf. Q06 still governs retention and erasure of real data. [Policy boundaries](../2026-12-07-accounts-profiles-application-shell.md#q05q06-decision-boundaries)

### Scenario: Activate and explicitly sign in

- WHEN the mailbox holder opens the activation link and submits **Test family** with a password
- THEN opening the link alone leaves the holder signed out. A live grant permits activation with an empty roster. Without a grant, family activation is denied and the same valid challenge can still complete individual activation.
- WHEN the holder signs in through the family-aware shell
- THEN one email and password submission yields the authorized account kind. Passive discovery tries the family endpoint first and falls back to individual discovery only on a valid `401 session_required` problem. Closing family enrollment preserves existing eligible family access and individual entry. The original #31 individual routes remain available to old clients.

Verified by the [corrected family contract](../../../contracts/family-access/v1/README.md), [PostgreSQL upgrade tests](../../../backend/integration/family_access_test.go), [live service tests](../../../backend/integration/family_lifecycle_test.go), and [browser acceptance](#verify-synthetic-family-access). Follow the contract's service-first rollout and shell-first rollback sequence.

## Requirement: Restrict family access to the selected context

The service SHALL require a live grant and scoped password proof for picker and management operations. A selected learner's context SHALL expose only that learner.

### Scenario: Create aliases and hand off to a learner

- WHEN the credential holder uses the empty picker to create aliases
- THEN the aliases belong to that family and carry no login credentials. Retrying the same creation key with the same canonical alias returns the original profile. Changing the alias with that key is rejected. Selecting a learner advances the context version and clears management proof.
- WHEN another tab shares the cookie, or a locked learner requests sibling or management access
- THEN the cookie alone carries no picker authority. Revalidation reflects the shared selected learner, stale context requests are rejected, and denied requests expose no sibling or management data. A foreign or missing profile is denied even with valid picker proof.
- WHEN the holder confirms the family password
- THEN a wrong password preserves the selected learner. Correct confirmation can open the picker or account security with separate five-minute proof scopes. The credential holder can revoke other sessions under account-security proof with the current password or reset their own credential through the verified test mailbox. Withdrawing the fixture grant revokes the family's sessions and clears their proofs.

Verified by [live service tests](../../../backend/integration/family_lifecycle_test.go), [PL/EN browser fixtures](../../../tests/e2e/family-access.static.spec.ts), and [browser acceptance](#verify-synthetic-family-access). The [active-profile language](#requirement-isolate-active-profile-language) uses this same learner context. See [shared-device exit](#requirement-end-private-device-access-while-preserving-guest-work) for logout and pending revocation. [Approved phasing](../2026-12-07-accounts-profiles-application-shell.md#phasing-and-implementation-plan)

## Requirement: Isolate active-profile language

Delivered for the language preference slice of [#33](https://github.com/zocimek/pudelkowo/issues/33) in checkout-owned QA with synthetic individual accounts and explicitly granted synthetic families. The service and shell SHALL apply PL/EN only to the learner authorized by the live session. #33 remains open for learning records, history and material revision dependencies. Public enrollment remains closed. [Preference contract](../../../contracts/profile-preferences/v1/README.md) · [Approved scope](../2026-12-07-accounts-profiles-application-shell.md#phasing-and-implementation-plan)

### Scenario: Save a language independently of guest use

- WHEN a session selects an eligible learner or the active learner chooses PL or EN
- THEN a saved language applies to that profile alone. An unset profile uses the current guest language. The learner can change their own language in a locked family session without opening the picker. Private saves leave `pudelkowo-language` untouched, and leaving private access restores the guest language.

### Scenario: Recover from a failed save

- WHEN a language save is pending or fails transiently
- THEN the shell keeps the last confirmed language, shows pending or error feedback, and offers a retry for an edit still in the same context. A matching successful save applies the language and confirms it.
- WHEN a learner follows a fragment link or the app assigns a new fragment in the current document
- THEN the shell retains the profile language and pending or failed save state without rediscovery.
- WHEN an authorized learner opens settings or first saves a choice
- THEN a successful operation marked interactive may renew idle time. Boot, retries and revalidation stay passive.

### Scenario: Switch learners with a save in flight

- WHEN another tab in the same browser session selects learner B while learner A has a pending save
- THEN an already committed save belongs to A. B keeps its own language, both tabs use B's authorized context after revalidation, and a delayed acknowledgement from A cannot change B's language or show success. A stale write fails with `409 context_changed` before any update. The shell rediscovers the context on conflict.

### Scenario: Conceal language during focus or resume revalidation

- WHEN a tab regains focus, returns through browser history or resumes from the back-forward cache and must revalidate private access
- THEN the shell uses guest language while the active context and its preference are unconfirmed. The shell keeps an interrupted or failed save hidden in page memory through temporary discovery failures, including offline focus and reconnect. Recovery requires the same account, profile, session instance, context version and CSRF token. A passive read restores the profile language. If that read matches the requested value, the edit is settled. Otherwise the shell restores the save error and offers a passive retry. A context-change notice from a peer tab keeps the edit in the same way until rediscovery confirms the same scope. Pagehide, denied preference access, expiry, sign-out or a session or learner handoff discards the edit.
- WHEN a preference request is denied and discovery confirms the same credentials
- THEN the shell shows that profile language is unavailable, keeps the guest language control usable and offers a passive retry. Repeated denial on retry stays visible without starting another discovery loop.

The live individual and family cases dispatch a window `FocusEvent` and hold the session and preference responses separately. Guest EN remains visible until the current read restores PL. The static suite uses a real link, fragment assignment, Back and Forward in Chromium, Firefox and WebKit. It also dispatches the pagehide and persisted pageshow lifecycle events to exercise concealment and resume. The shared-device exit suite exercises actual Back and records whether the browser restored the saved document from its cache. [Live preference focus cases at dfd91e0](https://github.com/zocimek/pudelkowo/blob/dfd91e06ecdfcbbfc475ea78fd522e4411ad5eded6f2e53e8e8bf5ff89a9b59d/tests/qa/profile-preferences.spec.ts#L607) · [Static preference fixtures](../../../tests/e2e/profile-preferences.static.spec.ts) · [Live shared-device exit suite](../../../tests/qa/shared-device-exit.spec.ts)

During revalidation, a picker can retain its draft in memory. Its roster and controls stay concealed until the service checks the current proof. [Session focus handler](../../../src/account/session.ts)

### Scenario: Keep a guest sign-in draft during passive discovery

- GIVEN a guest is filling in the sign-in form
- WHEN the tab is online and either regains focus while visible or becomes visible, or when it reconnects
- THEN passive discovery preserves the draft and keyboard focus while the read is pending, when no session is found or when the read is temporarily unavailable.
- THEN a confirmed live session replaces the form with the authorized view. Pending device sign-out takes priority over discovery and blocks sign-in until revocation or expiry is confirmed.

The native Chromium cases cover family and individual sign-in after tab activation during a discovery outage and reconnection. The App and session tests cover form focus, confirmed sessions, cancellation and pending exits. [Native Chromium suite](../../../tests/qa/family-access.spec.ts) · [App tests](../../../src/App.test.tsx) · [Session tests](../../../src/account/session.test.ts)

The PostgreSQL tests cover transaction ordering, scoped access, rollback and activity. The browser fixtures cover localized recovery, guest restoration and both handoff races. [PostgreSQL tests](../../../backend/integration/profile_preferences_test.go) · [Browser fixtures](../../../tests/e2e/profile-preferences.static.spec.ts)

The static suite holds a save across real Back navigation. The live individual case interrupts the save and discovery transports, reconnects to the same profile and verifies a passive retry through reload. [Live preference QA](../../../tests/qa/profile-preferences.spec.ts)

## Verify synthetic account access

From the checkout root, use the [validation prerequisites](../../../README.md#prepare-a-clean-checkout-for-validation) and [account QA setup](../../../README.md#run-synthetic-account-qa). On macOS Codex with seatbelt, obtain native browser approval before launching Playwright.

The #31 suite supports both the original individual-only preview and the family-aware preview. The original preview uses **Create an individual account**. The family-aware preview uses **Create a test account** and defaults the activation form to **Individual**. [Synthetic family QA](#verify-synthetic-family-access)

Use a separate, stopped QA checkout of the #65 revision for the individual-only rehearsal. The launcher serves the original #31 shell with both APIs available. Changing the mode in an active checkout replaces its disposable database and TLS certificate. Follow the [ordered rollback rehearsal](../../../README.md#rehearse-the-ordered-rollback) before switching a running environment.

```sh
PUDELKOWO_QA_FAMILY_ENROLLMENT=0 VITE_FAMILY_ACCESS=false \
  sh .ai/scripts/test-env-up.sh --accounts
npx playwright test -c tests/qa/individual-access.config.ts
sh .ai/scripts/test-env-down.sh
```

On a host with a mismatched `GOROOT`, prefix the launcher with `env -u GOROOT GOTOOLCHAIN=go1.27.4`. Start the HTTPS preview under native approval if browser TLS negotiation fails in the sandbox.

At `ff438940b4af3cc18887c3548ec2298c916c7967b30f011de6f091bf4da814a8`, the full individual journey passed in Chromium, Firefox and WebKit against checkout-owned HTTPS, Go and PostgreSQL. The [Chromium rollback smoke](../../../.ai/scripts/test-env-rollback-check.mjs) also passed. After the shell switch, the original #31 sign-in and discovery routes returned 200 for the same profile. The individual-only shell sent no family requests, and the compatibility family discovery route still returned `401 session_required` without a family session. For the individual compatibility case in the family-aware shell, run the [family suite](#verify-synthetic-family-access).

For a manual check, start the individual-only HTTPS preview as shown above and run the README's browser command twice with `--headed` and distinct session names. Choose EN in both sessions and use a fresh `.test` address and two disposable passwords of at least 15 characters.

1. In the first browser, visit **Progress**, choose **Sign in**, then use the enrollment link for the preview. Request the email, open the matching [local activation link](../../../README.md#read-synthetic-account-mail-during-qa), submit a password, then explicitly sign in. Open the account route in a fresh tab and see **Account security**.
2. Sign in with the same account in the second browser. In the first browser, use **Confirm password** then **Sign out other sessions**. Reload the second browser and confirm it requires sign-in. The first browser still shows the account.
3. In the second browser, request **Reset your password**, open the matching local reset link and submit the new password. Confirm the first browser requires sign-in on reload and that the old password fails. From **Progress**, sign in with the new password and confirm **Sign out** returns to guest **Progress**. Close both browser sessions and follow the README teardown.

## Shared-device exit

This record covers the shared-device exit increment for individual sessions and synthetic family sessions from [#36](https://github.com/zocimek/pudelkowo/issues/36). The [accepted specification](../2026-12-07-accounts-profiles-application-shell.md#added-requirement-end-private-device-access) retains the wider account lifecycle. Pending learning writes and their retention and disposal remain open with #36 and Q06.

## Requirement: End private device access while preserving guest work

The shell SHALL conceal the individual account or family context on confirmed exit and keep guest navigation, work and language available.

### Scenario: Cancel or finish logout

- WHEN the learner cancels confirmation, THEN the session stays active.
- WHEN the learner confirms, THEN the shell leaves the private view immediately, retires picker and learner state, and restores the guest locale. A pending language save loses its UI binding across tabs. A save that committed before logout remains scoped to its original learner. With connectivity, a session-scoped revocation makes the old cookie unusable and private links require authentication.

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

## Verify shared-device exit

Run the [shared-device browser suite](../../../tests/qa/shared-device-exit.spec.ts) with its [Playwright configuration](../../../tests/qa/shared-device-exit.config.ts) against the checkout-owned account service. It verifies the delayed acknowledgement in the live shell and sends an explicit server request to check the 409 and cookie contract. [Session unit tests](../../../src/account/session.test.ts) exercise the shell's 409 handling and the timeout boundary, ignored late reply and subsequent retry. The [stacked QA handoff](../../runs/2026-12-09-e09-s07/HANDOFF.md#integrated-family-and-profile-preferences) records source checks and exact PR evidence for individual, family and preference exit. It distinguishes genuine Chromium BFCache restoration from fresh-document Back. [PR #66 exact-head QA](https://github.com/zocimek/pudelkowo/pull/66#issuecomment-7537906482) The [static family suite](../../../tests/e2e/family-access.static.spec.ts) exercises picker and learner exit across tabs and Back while revocation is pending. The [preference fixtures](../../../tests/e2e/profile-preferences.static.spec.ts) also hold a committed save acknowledgement past logout.

## Verify synthetic family access

Use the checkout-owned HTTPS preview and local mailbox. On macOS Codex with seatbelt, obtain native browser approval before launching Playwright. With the FAM-3b QA files in the checkout, run the live family suite from its root. [QA setup](../../../README.md#run-synthetic-account-qa) · [Test source](../../../tests/qa/family-access.spec.ts)

```sh
PUDELKOWO_QA_FAMILY_ENROLLMENT=1 VITE_FAMILY_ACCESS=true \
  sh .ai/scripts/test-env-up.sh --accounts
npx playwright test -c tests/qa/family-access.config.ts
```

When the run is no longer needed, use the [checkout teardown](../../../README.md#read-synthetic-account-mail-during-qa).

On `ff438940b4af3cc18887c3548ec2298c916c7967b30f011de6f091bf4da814a8`, the native family suite passed 6/6 in English against checkout-owned HTTPS, Go and PostgreSQL, two cases each in Chromium, Firefox and WebKit. It verified granted activation, the empty picker, creation and selection of two aliases, cookie-only and stale-context denial across tabs, the password gate, switching, and fixture revocation. The second case verified ungranted family denial, legacy individual activation and login, and individual sign-in through the family-aware shell. The public and dual-shell E2E gate passed 57/57, including the Polish and English static fixtures. The production build and `npm run check` passed with 100% measured frontend unit coverage. Proof expiry, cross-account isolation and successful account-security operations are covered by the service tests.

For the owner's manual check, start the same HTTPS preview, open it in a fresh headed browser session, and choose EN. Use a fresh fictional `.test` address, two fictional aliases and a disposable password of at least 15 characters.

1. Open **Sign in**, choose **Create a test account**, and submit the address with **Send email**. After that request and before submitting activation, run the following command from the owning checkout. Replace the example address with the one you just enrolled. Expect `QA family grant active`.

   ```sh
   node .ai/scripts/test-env.mjs family-grant family-01@classroom.test
   ```

2. Open the matching [local activation link](../../../README.md#read-synthetic-account-mail-during-qa). Select **Test family** under **Account type**, set the password and activate. Explicitly sign in. Check that the picker starts empty, add two aliases with **Add learner**, then select one and choose **Continue with this learner**.
3. Open the same access URL in a second tab of the same browser session. Both tabs should show only the selected alias. Creating learners and using account-security operations require password confirmation. In the first tab choose **Switch learner** and confirm the prompt. Enter a wrong password and choose **Open the family picker**. Check that the current learner remains selected. Repeat with the correct password, select the other alias and choose **Continue with this learner**. Focus or reload the second tab and check that it shows only the new learner.
4. Run `node .ai/scripts/test-env.mjs family-revoke family-01@classroom.test` with the same enrolled address. This withdraws that fixture's authority and revokes its sessions. Reload both tabs, check that sign-in replaces the private view, and choose **Continue as a guest** to return to learning. Close the browser and follow the [mail and environment teardown](../../../README.md#read-synthetic-account-mail-during-qa).

## Verify active-profile language

The live PREF-3 suite passed 9/9 on application head `afa463377bdf5096a810d19cae3e7cd490145822b5168d2d3e9e465d475da46e` with QA commit `dfd91e06ecdfcbbfc475ea78fd522e4411ad5eded6f2e53e8e8bf5ff89a9b59d`. Chromium, Firefox and WebKit each passed the two-tab save and handoff case and both focus cases. PostgreSQL confirmed that the first learner retained PL and the second retained EN in the handoff case. [Live suite at dfd91e0](https://github.com/zocimek/pudelkowo/blob/dfd91e06ecdfcbbfc475ea78fd522e4411ad5eded6f2e53e8e8bf5ff89a9b59d/tests/qa/profile-preferences.spec.ts)

The live PREF-3 suite at application tree `939afaf` (QA commit `d1bb53a`) passed 12/12, 4 cases in each browser, including fresh sign-in restoration of the saved language for the family learner and the individual profile while guest EN stays separate. The results above are historical for `afa4633`.

On `afa4633`, the combined static browser suite passed 69/69. The 465 unit tests reached 100% per-file statement, branch, function and line coverage, and all 11 frontend integration tests passed. [Static preference fixtures at afa4633](https://github.com/zocimek/pudelkowo/blob/afa463377bdf5096a810d19cae3e7cd490145822b5168d2d3e9e465d475da46e/tests/e2e/profile-preferences.static.spec.ts) · [PREF-3 tracking](../../runs/2026-12-09-e09-s04-preferences/PLAN.md)

Start the checkout-owned HTTPS preview and open it in a fresh headed browser session. Set guest language to EN and use the synthetic family setup to create two fictional learners. Keep both tabs in that browser session. [Preview setup](../../../README.md#run-synthetic-account-qa) · [Synthetic family setup](#verify-synthetic-family-access)

1. Select the first learner and confirm the unset language uses guest EN. Open **Profile language**, choose **PL**, and wait for confirmation. Open the account URL in the second tab and check that it shows the same learner in Polish.
2. Switch to the second learner using the family password. Confirm both tabs show that learner in English. Save **EN** for that learner, reload, then switch back to the first learner and check that PL returns.
3. In the first learner's tab, use browser developer tools to block requests to `/api/v1/access/profile/preferences`. Choose **EN** and check that the page stays in Polish and offers **Spróbuj ponownie**. Remove the block, choose that retry and confirm the save. Set the first learner back to **PL**.
4. With the first learner saved as PL and guest EN, slow requests in the second tab and bring it back into focus. Check for guest EN while discovery and the preference read are pending, then PL once the current read succeeds. Report any prior-profile language or save feedback shown during that interval.
5. Sign out from the first learner. Confirm both tabs return to guest EN and can navigate the public shell. Close the browser and follow the [QA teardown](../../../README.md#read-synthetic-account-mail-during-qa).
