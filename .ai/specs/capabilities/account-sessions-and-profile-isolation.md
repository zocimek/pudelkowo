# Capability: account-sessions-and-profile-isolation

This record covers the individual-session shared-device exit increment from [#36](https://github.com/zocimek/pudelkowo/issues/36). The [accepted specification](../2026-12-07-accounts-profiles-application-shell.md#added-requirement-end-private-device-access) retains the wider account lifecycle. Pending learning writes and their retention and disposal remain open with #36 and Q06.

## Requirement: End private device access while preserving guest work

The shell SHALL conceal the individual account on confirmed exit and keep guest navigation, work and language available.

### Scenario: Cancel or finish logout

- WHEN the learner cancels confirmation, THEN the session stays active.
- WHEN the learner confirms, THEN the shell leaves the private view immediately. With connectivity, a session-scoped revocation makes the old cookie unusable and private links require authentication.

### Scenario: Pending exit with or without browser storage

- WHEN the network is unavailable, THEN the shell retains pending intent by public session instance ID, checks it before discovering private state after reload, and blocks sign-in until the matching exit is confirmed. Open tabs receive exit notices and the shell retries when connectivity returns.
- WHEN writing the marker fails, THEN the current document retains the intent in memory, warns that reopening can restore the session, and allows guest use while revocation is pending.

### Scenario: Late acknowledgement and replacement session

- WHEN the server revokes A and delivers its acknowledgement after B signs in, THEN the logout response sends no cookie update and B stays usable.
- WHEN a retry for A carries B's live cookie, THEN the API returns a conflict. The shell can retire A's local intent and rediscover the current session. The conflict establishes that the browser now holds B's cookie, without confirming server revocation of A.

### Scenario: Back and private restoration

- WHEN the private document receives `pagehide`, THEN it synchronously removes private controls and management proof.
- WHEN a cached document receives persisted `pageshow`, THEN it checks pending intent and revalidates the live session before displaying private controls. An expired or revoked session falls back to guest access.

## Verification

Run the [shared-device browser suite](../../../tests/qa/shared-device-exit.spec.ts) with its [Playwright configuration](../../../tests/qa/shared-device-exit.config.ts) against the checkout-owned account service. The [EXIT-2 handoff](../../runs/2026-12-09-e09-s07/HANDOFF.md#exit-2-browser-qa) records prerequisites and the observed cache outcomes.
