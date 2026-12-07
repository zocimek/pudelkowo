# Accounts, Profiles & Application Shell

Extends: .ai/specs/2026-12-04-full-stack-foundations.md

## TLDR

Guests can enter learning directly. An eligible individual signs in to a personal profile. A family can create and choose authorized profiles on a shared device. This first feature spec owns how the shell enters, changes and leaves those contexts. Status: proposed execution specification under D08, subject to owner disposition.

## Current behavior and proposed boundary

The current App subscribes to hash changes, renders Header and SectionScreen and keeps the existing PL/EN browser preference. Root, Playground, Exercises, exercise detail, Progress and missing routes work under a subpath. PR 52 s10/s11/s15 illustrate a simulated adult login, preset selection and exit. Production has no account session or identity provider. Preserve existing links, names of storage keys and guest access when storage or the service is unavailable.

One spec covers two deliverable slices at the owner's request: the public shell can ship independently, and the same shell presents session, active profile, settings and logout for private journeys. Its first consumers are #31, #32, preferences in #33 and shared-device exit in #36. The next guest Lab uses navigation only. Keep the existing Go/Echo service boundary, PostgreSQL and same-origin API. Foundations proposes revocable server sessions, secure HttpOnly cookies and CSRF protection. Each private operation resolves the actor and checks the requested profile on the server. Profile selection alone grants no authority. The first UI consumers need current access state, authorized profiles and scoped preferences. Future learning data, scoring and synchronization belong to their own specs.

## Q05/Q06 decision boundaries

| Boundary | Needed for implementation | Needed before real use |
| --- | --- | --- |
| Guest entry and navigation | Existing route and locale compatibility, accessible PL/EN controls, guest fallback on expired or unavailable session. | Guest learning has no Q05/Q06 dependency. |
| Credentials, recovery and sessions (#31/#36) | Choose identity and proof of recovery, revocation behavior, verified actor, stale-response handling and cleanup at logout. These determine schema, messages and test cases. Test with synthetic identities. | Owner and qualified reviewer resolve eligible registration, consent and recovery authority for each exposed flow. No default age or guardian override. |
| Individual and family profiles (#31/#32/#33) | Identify owner of each preference, who can create or switch profiles, how an active learner is separated from management, and how denial restores a safe screen. Define and test profile-scoped reads and writes with authorized fixtures. | Actual grants to guardians and recovery on someone else's behalf require Q05 evidence. A learner's age or an alias confers no authority. |
| Lifecycle (#38) | Leave export/deletion out of this slice. Keep data attributable to its owner. An implementation that erases data or discards unsent copies requires the applicable Q06 decision first. | Before collecting live private data, agree the applicable retention and lifecycle arrangements with the operator and qualified reviewer. Export scope, backup expiry and unsent-copy policy remain with Q06. Local logout cleanup and server-side erasure have distinct effects. |

[Protected product decisions](product-brief.md) · [Story dependencies](backlog.md) · [Compatibility contract](../../BACKWARD_COMPATIBILITY.md)

## Decisions and alternatives

D08 records the owner's credential, trusted-device and family handoff decisions. D04 and R01/R06/R07 govern guest continuity and isolation. Informal parental help creates no grant. A learner with an eligible individual account needs no family manager. Future secondary-school content uses the same guest and profile contracts without asking for school year at entry.

Use an immutable internal account ID, one password credential and a narrow server-side session check. A full identity provider offers federation and policy composition, useful when more than one organization supplies identities. The same-origin app currently needs neither a provider deployment nor a generic role editor. Future credentials can attach to the same account ID. A client-only family picker cannot protect a sibling's private requests. [authentik](https://github.com/goauthentik/authentik) · [OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)

### Untrusted device: reload and browser restore

**Recommendation for #31.** Retain the live-page proof for untrusted devices while D08 requires a reopened browser to start without private access. A full reload destroys the document holding that proof. Asking for a password again is a cost of this choice, not a general requirement of secure cookie authentication. A family learner without the manager's password could need help to re-enter private learning after a reload; guest learning stays available. A new tab has the same limitation. Ordinary in-app hash navigation retains the document.

| Event | Nonpersistent session cookie plus live-page proof (proposed) | Nonpersistent session cookie alone (alternative) |
| --- | --- | --- |
| Reload or open a fresh tab | The server requires the proof for private learner requests. A new document cannot recover it from the cookie. | The browser can present the same cookie. The server can resume the active learner while the session is valid. |
| Close one tab on a shared computer | Destroying that document removes its proof. A different live, authorized tab can still expose work. | Other tabs in the same browser profile can use the cookie. Closing one tab gives no handoff guarantee. |
| Quit and restore tabs, or recover from a crash | A freshly reconstructed document lacks the proof even if the cookie returns. | Browsers may restore session cookies. The next person may see the previous learner's work until the server expires or revokes the session. |
| Hand over an unlocked, live page | Both designs can expose the current learner until logout or expiry. | Same exposure. Fresh manager proof is still required for siblings or account security. |

For both variants use a session cookie without Max-Age or Expires on untrusted devices. Its lifetime follows the browser's definition of a session. The service cannot reliably observe browser shutdown or distinguish reload from session restore by inspecting that cookie. A live or suspended document that retains its memory is distinct from a new document. Losing a proof prevents authenticated use from the new document but does not revoke the server session. Secure, HttpOnly and SameSite protect other boundaries. Explicit server revocation, idle and absolute expiry, scope checks and revalidation on return protect both designs. [RFC 6265 §4.1.2.2](https://www.rfc-editor.org/rfc/rfc6265#section-4.1.2.2) · [MDN Set-Cookie](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie#expiresdate) · [OWASP session expiration and browser close](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#limits-of-logout-on-browser-close)

Cookie-only would remove a learner proof and avoid interrupting study on refresh. Adopting it would require an explicit owner decision to permit a restored browser to reopen the active learner while the session is valid, plus wording at login advising users of shared devices to log out before handoff. Keep the manager proof in either design. Test the chosen contract with a valid unexpired cookie after a full reload, a new tab and a reconstructed browser context; assert that the fresh document renders guest/sign-in and its cookie-only private API requests are denied, including disclosure of profile alias or other identifying context through session discovery. As a positive control, an original still-live authorized tab with its own proof succeeds before revocation. Repeat after server revocation and expiry; both documents then lack private access. Exercise ordinary hash navigation and the distinct trusted-device case. Browser QA should record restore settings; a clean cookie jar alone does not test restoration.

## Data Model

```mermaid
flowchart LR
  entity_1["Account"] -->|one to one| entity_2["Password credential"]
  entity_1 -->|one to many| entity_3["Learning profile and locale"]
  entity_1 -->|one to many| entity_4["Session and access context"]
  entity_4 -->|zero or one active| entity_3
  entity_1 -->|one to many| entity_5["Purpose-bound email challenge"]
```

All entities are proposed. Account has a stable ID, account kind, unique normalized login address and verification state. Profile belongs to exactly one account. Individual activation creates exactly one profile atomically. A family starts at a private picker with an empty state and can create aliases without email. Constrain active profile and session to the same account. Enforce alias length and valid visible text at entry. Return existing outcome on a retried profile creation with the same account-scoped request key and payload. A differing payload for the same key returns a conflict.

Session stores only a digest of a random bearer value, account, family management or selected profile context, context version, last use, idle and absolute expiry and revocation. A bounded trusted-device lifetime is explicit opt-in, off by default. Before opt-in, explain that another user of this device may see the last active learner’s private work. With a valid trusted session restore only that learner’s rights. Explicit successful logout, expiry and revocation prevent restoration. For untrusted access require a transient proof alongside the session cookie, kept only in live app memory. A cold browser start, including restored tabs/cookies, returns to guest or sign-in. A full reload that loses the proof also requires sign-in. Public learning remains available. Manager authority expires on inactivity and never persists across browser restart via a remembered credential alone. Password confirmation authorizes a bounded management interaction, consumed on profile selection. Sensitive changes require fresh password confirmation bound to the operation. For individual accounts enforce the same sensitive-action check without a manager picker. Use a maintained password-hashing library with a salted adaptive digest. Store expiring verification/reset token digests with purpose, account and consumed state. Redact secrets and addresses from request logs. Set and test finite timeouts and rate limits before deployment.

## API and UI/UX

| Journey | Same-origin service operation and ownership | Shell behavior and recovery |
| --- | --- | --- |
| Register, verify, sign in | Under approved enrollment policy, request verification by email. The verified mailbox holder chooses account kind and sets the first password on explicit completion of the emailed challenge. Store no initial password supplied by an earlier requester. Unverified requests cannot reserve an address permanently. Competing confirmations create at most one account and never change an activated credential. Consume verification once in a transaction. Login rotates session ID. | Public learning links remain visible. Show pending verification, resend, expired link, invalid credentials and retry. Use a generic response for duplicate addresses. No private data before verification. |
| Recover access | Request email with uniform response irrespective of account existence and bounded abuse controls. Use a configured public origin, single-use short-lived link, explicit password submission and atomic consume, password change and revocation of all sessions and outstanding reset challenges. Mail delivery can retry. Opening a link alone consumes nothing. | Show request received, set password, invalid/expired link and request again. After reset return to sign-in. Never sign in automatically or reveal whether an address exists. [OWASP recovery guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html) |
| Account and session settings | Return minimal session context. Read account security settings and perform sensitive operations only with fresh proof. A learner in a locked family context can open their own language preference without exposing account settings or requiring the manager. Set server-validated profile locale using account, active profile and context version. | Header retains learning links, PL/EN and current destination. Guest sees optional access, an individual sees their own profile, a family learner sees their active alias and an exit. Settings distinguish profile language from account security. Show save pending, success or error with retry. |
| Choose or add family profile | Password-authenticated manager can list owned profiles, create one and select an authorized profile. Switch context and invalidate manager authority atomically. A locked learner cannot read siblings, create profiles or access management. Password confirmation rotates authority without ending the family session. | Empty picker offers create, populated picker offers choose or add. Failed confirmation returns to active work. After handoff render only that learner. Protect management deep links and restore focus to the new heading. |
| Shared device exit | Revoke the identified session on the server. Logout and retry responses never send Set-Cookie. The revoked cookie is inert until normal expiry or replacement at login. Guest state remains separate. Logout is idempotent and available from any mode without password. | Warn about unsent changes and allow cancel. On confirmation, clear private UI and caches across tabs. If the service is unreachable, hide private data, show revocation pending and allow guest learning. Retry revocation before restoring any private state. |

Use the typed client from #4. Public reads require no session round trip. A protected request with no valid session returns 401. A locked context can request reauthentication without listing other profiles. Out-of-scope resources reveal no identifying details. Reject stale context versions with a recoverable conflict. Require CSRF checks on browser mutations including access transitions, origin validation and TLS with HttpOnly, Secure and appropriate SameSite cookies. Never expose a session credential to browser storage. Reset forms carry no third-party content or referrer leakage.

In the existing App/Header/router, add access, account settings and family picker destinations beside the existing public routes. Keep route labels in PL/EN. A direct private URL with an expired session gives a generic sign-in with a guest exit. Allow only known internal return destinations and authorize them again after login. Preserve keyboard focus, inline validation announcements and native controls. Show only destinations with usable screens. The Lab remains reachable by its existing hash. Session discovery that fails leaves public navigation usable and private panels closed.

Profile preference is a first consumer for scoped writes. Use the existing browser locale key for guests. For a signed-in profile apply its saved PL/EN, falling back to guest locale if unset. Switching language privately updates only that profile. Leaving restores the browser's guest preference. Never derive authority from a hash, selected alias or localStorage.

Serialize private mutations against change of session context: check expected context version, live account grant and active profile in the same transaction as the write. A prior write that committed belongs only to its original profile. A stale mutation must fail before writing. Tag requests and UI state by session/context generation, abort pending reads on transitions and discard late results even if cancellation fails. Private responses use no-store. Revalidate on tab focus, resume and back navigation before revealing private screens; notify other open tabs on context change. Clear the prior profile's DOM, cached data and controls before rendering the new context. Assembly execution does not subscribe to account events to run as a guest.

### Restart and offline boundaries

Issue a short-lived, session- and version-bound management proof only after password confirmation (including initial password login). Keep it in memory in the requesting tab and require it server-side to list or create profiles, select one or open account security settings. A reloaded or restored tab must present the password again. On pagehide discard it, including before back/forward caching. The service rejects an obsolete proof after a context transition, expiry, logout or reset. A trusted cookie alone can resume only a previously selected learner. If no profile was selected it can show the manager confirmation prompt. Verify by calling management operations after restarting a trusted browser with restored tabs.

Offline logout distinguishes hiding data on this device from revoking a session on the service. When persistent browser storage works, record a local **pending logout** against the public, unique session instance ID before clearing the private UI. This ID grants no access. All tabs check this marker before fetching or rendering private state, on startup and on resume. Notify live tabs immediately. On reconnect, send idempotent revocation with that expected ID. The service only revokes the matching cookie session and sends no cookie update on match, mismatch, retry or failure. Deliver a delayed successful logout response for session A after a new login issued B and verify B remains usable. Retain the marker through lost acknowledgements. Require successful revocation or confirmed session expiry before a new sign-in on the same device. Do not clear the guest locale or work.

If the browser cannot durably record logout intent, offer immediate guest use in the current tab and display **device logout incomplete**. Immediately clear private in-memory data, keep the private UI closed there and notify live tabs. Keep the warning visible during guest learning until revocation is confirmed. While the app remains open, automatically retry on reconnect and never auto-restore private data in that tab. Closed or suspended tabs may miss a notification. Explain that reopening the browser may restore the session until it expires or the device reconnects and logout succeeds. Do not show a successful device handoff in this state. On a shared device the learner can complete sign-out online without manager confirmation. Server revocation and cleanup on online logout must also work with browser storage denied. Verify offline reload with persisted intent, offline storage failure and retry after a newer account signs in.

## 📝 Delta

### Capability: account-sessions-and-profile-isolation

#### ADDED Requirement: Enter learning as a guest
The shell SHALL keep public learning available independently of account services.

##### Scenario: Restored guest route
- WHEN a visitor opens an existing exercise hash under a subpath with the account service unavailable
- THEN the exercise route resolves, language controls work and sign-in remains optional.

#### ADDED Requirement: Verify and recover an eligible account
The service SHALL require proof of email control and expire old access after successful password recovery.

##### Scenario: Competing registrations
- WHEN a third party requests registration with someone else's email and the mailbox holder subsequently completes verification
- THEN only the credential explicitly chosen by the mailbox holder works, opening the link alone creates no session, and all prior verification challenges fail after activation.

##### Scenario: Concurrent use of the same recovery link
- WHEN two password changes race using one valid reset link
- THEN exactly one commits, old sessions stop working, and the other attempt offers a new request.

#### ADDED Requirement: Restrict family access to the selected context
The backend SHALL require the manager's password to leave a family learner for the picker or management.

##### Scenario: Shared device after family handoff
- WHEN a learner opens settings or requests another profile directly
- THEN the service withholds sibling data and management access, the learner can resume their own work or log out, and correct manager confirmation restores the picker without full sign-in.

#### ADDED Requirement: Isolate preferences and stale requests
The service and shell SHALL apply each preference only to the authorized active profile.

##### Scenario: Two tabs and a delayed preference update
- WHEN the manager selects profile B while A's preference save is in flight
- THEN B keeps its own language, an already committed save belongs to A, and a stale save cannot commit or reappear in B's UI.

#### ADDED Requirement: End private device access
The shell SHALL preserve guest work while removing private access on logout.

##### Scenario: Cancel or finish logout
- WHEN the learner cancels the unsent-work warning
- THEN their session, selection and pending change remain available.
- WHEN they confirm and revocation succeeds
- THEN old private links require authentication, old replies cannot restore the private view and the guest language and local work are available.

## Phasing and Implementation Plan

1. **Public shell (#31, E07-S01).** Characterize current route, browser preference and keyboard behavior. Add optional access navigation, guest exit and offline/service failure states. Exercise old URLs and denied storage in PL/EN under the production subpath.
2. **Individual identity (#31, #2–#4).** Specify operations in versioned OpenAPI with generated clients, additive migrations and real database constraints. Implement verification, login, reset and revocation with test mail. Cover duplicate enrollment, expired tokens, two simultaneous completions, mail failure and clean retry. Verify trusted and untrusted sessions at idle and absolute boundaries. Policy-dependent public enrollment stays closed.
3. **Family handoff (#32).** Add bounded manager and learner contexts. Test first profile creation, replay, denial across accounts and siblings, repeated password failure, session expiry and two tabs. Verify authorization on each backend path and on the production frontend using independent browser contexts.
4. **Settings and exit (#33 preference slice, #36).** Exercise scoped locale updates, cross-tab races, failed save, logout cancellation, revocation retry and browser history. Verify a later login cannot receive an old response. Defer tests requiring actual learning writes until #33 delivers them. Roll out gated private routes independently of public routes. Disable new private enrollment and revoke affected sessions on rollback. Preserve account/profile data using the established migration and recovery policy.
5. **Archive delivered Delta** in the implementing PR for each delivered requirement. Run repository CI, browser gates and per-file unit coverage requirements. Q05/Q06 decisions, delivery of transactional mail, validated session limits and an operational revocation/retention procedure gate applicable public use.

Review and owner disposition belong in the spec handoff. No public security policy or learner outcome is inferred from prototype fixtures.
