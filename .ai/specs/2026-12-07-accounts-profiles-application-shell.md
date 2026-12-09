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
| Lifecycle (#38) | Leave export/deletion out of this slice. Keep data attributable to its owner. Retention or erasure of durable private copies requires the applicable Q06 decision first. On untrusted devices the volatile pending buffer survives cancellation of logout, and confirmed exit clears it after warning of unsent loss. | Before collecting live private data, agree the applicable retention and lifecycle arrangements with the operator and qualified reviewer. Export scope, backup expiry and unsent-copy policy remain with Q06. Local logout cleanup and server-side erasure have distinct effects. |

[Protected product decisions](product-brief.md) · [Story dependencies](backlog.md) · [Compatibility contract](../../BACKWARD_COMPATIBILITY.md)

## Decisions and alternatives

D08 records the owner's credential, trusted-device and family handoff decisions. D04 and R01/R06/R07 govern guest continuity and isolation. Informal parental help creates no grant. A learner with an eligible individual account needs no family manager. Future secondary-school content uses the same guest and profile contracts without asking for school year at entry.

Use an immutable internal account ID, one password credential and a narrow server-side session check. A full identity provider offers federation and policy composition, useful when more than one organization supplies identities. The same-origin app currently needs neither a provider deployment nor a generic role editor. Future credentials can attach to the same account ID. A client-only family picker cannot protect a sibling's private requests. [authentik](https://github.com/goauthentik/authentik) · [OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)

### Session duration and shared-device return

Use a session cookie named `__Host-session` in both modes. Browsers supporting the `__Host-` prefix enforce Secure, Path=/ and absence of Domain when setting it. Also require HttpOnly and SameSite=Lax explicitly. Default untrusted access omits Max-Age and Expires. Learner requests need only a valid session and the active authorized context, with CSRF protection on mutations. A cookie may survive browser session restore. Explain at login that on shared devices the learner should log out before handoff. Closing a tab or browser does not revoke a server session. Dropping the cookie prevents its use by that browser. A restored document never gets manager authority from the cookie. [RFC 6265](https://www.rfc-editor.org/rfc/rfc6265#section-4.1.2.2) · [MDN Set-Cookie](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie) · [OWASP session expiration](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#session-expiration)

Use the service clock. From successful authentication allow 30 minutes idle (room for reasoning through one task) and eight hours absolute (a ceiling for one school or work day). Before serving a private request reject when now reaches either deadline. Advance last activity on successful user-initiated private reads and writes, including opening one's own settings or progress. An automatic fetch of the same view during revalidation does not count. Declare a single optional OpenAPI request header, `Learner-Activity`, with the sole value `interactive` for qualifying private read and write operations. The shell sets it at the call site for the original user-initiated request. Retries (including transport retries), replay after reauthentication and background sync always omit it. Absence means passive. The service honors the marker only on successful authorized operations in the current context. The first attempt to save a current real edit may qualify under the future consumer contract below. Automatic backlog sync, retry, polling, session discovery, background refresh, keepalive, denied requests and unattended program execution never advance the clock. Rotation and context switches never move the absolute deadline.

The checkout-owned QA environment may shorten the untrusted idle window for verification; production always uses 30 minutes.

Login and discovery responses carry one effective deadline in the `Session-Expires-At` response header. Its value is the earlier of the idle and absolute deadlines for the session's trust choice, computed on the service clock when the response is generated and written as an RFC 3339 UTC timestamp. Response bodies stay unchanged, so older clients and clients that decode the v1 schema strictly are unaffected. A client talking to a server that omits the header keeps the existing discovery bound. The service stays authoritative. The header only tells the shell when to conceal, and it never extends or replaces server-side expiry checks.

The shell derives a conservative local wall-clock deadline: the wall-clock time at which it sent the request, plus `Session-Expires-At` minus the response `Date` header, minus one second for the precision of `Date`. Anchoring at send time absorbs transit delay and client clock skew. The shell also records an elapsed-time bound from a monotonic clock at the same send time. It treats the deadline as passed when either the wall-clock bound or the elapsed-time bound has passed. On wake it also treats the deadline as passed if the wall clock has moved backward since it was last observed, or if elapsed time across the suspension cannot be established reliably, so it conceals before a fresh discovery. If either header is missing or invalid, the shell keeps the discovery bound. If the derived deadline has already passed when the response arrives, the shell treats the session as expired. It renders nothing private, and it does not start another discovery.

At the local deadline, the shell conceals private material and stops private requests without waiting for polling or a network reply. It then reuses the existing passive revalidation, and only a live session from a fresh discovery can show private material again. A document that becomes visible, regains focus or resumes from the back-forward cache checks for an overdue deadline before showing private material, before its online check and before any private request. When it is overdue, it conceals before revalidating. Each deadline belongs to one local timer generation for one session instance and context version. Adopting a new binding (a different session instance or context version, for example from a direct login) always starts a new generation, whether its deadline is earlier or later. Renewal of the same binding starts one only when its deadline is later, and a callback from an older generation changes nothing, including within the same session and context. Browser timers are re-armed in bounded intervals, so trusted lifetimes beyond the maximum timer delay still conceal on time.

A tab adopts a renewal only once it learns the new deadline. Until then the known deadline stands: the tab conceals at it and restores through fresh discovery if the server renewed the session meanwhile. Renewal is learned in two ways. First, after any activity-signal acknowledgement (accepted and throttled signals both return 204) or a successful private operation sent with `Learner-Activity: interactive`, the shell runs one passive discovery and adopts the result only when it carries a later deadline for the same session instance and context. That passive discovery, passive reads and retries never trigger another one. Second, through the existing session notification channel, where tabs share an adopted later deadline scoped to the same session instance and context. When the channel is unavailable or cannot be constructed, local expiry still works and other tabs fall back to concealing at their own deadline. Consumers in later slices, such as family selection (#32) and interactive preference operations (#33), apply the same rule.

For local learning that requires no private request, send a same-origin POST activity signal only from a real keyboard or pointer interaction with a learning surface in a visible document. For example, stepping the debugger by hand qualifies; the next instruction in automatic playback does not. Send immediately on eligible input when the throttle permits. Do not schedule heartbeats, queue offline signals or replay them on reconnect. Use the existing cookie, CSRF check and expected session instance and active context version. No event payload, keystrokes, exercise IDs, program, answers, telemetry stream or client timestamp. Suppress further sends from the document for five minutes. Across tabs, the service atomically accepts at most one signal per session in any five-minute interval, checks the live authorized profile/context and expiry before updating its own timestamps, and ignores excess signals without extending idle time. Old-context or old-session signals cannot qualify after a handoff. Activity never renews management proof or the eight-hour deadline. This client assertion describes ordinary interaction. It cannot prove human presence against a malicious client.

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

Session stores a digest of its random cookie value, immutable issuance time, trust choice, account, active profile if selected, context version, last qualifying activity, expiry and revocation. Trusted-device persistence is off by default. Offer it to the credential holder at password login only after a same-origin durable-storage write/read/remove probe using the pending-logout storage mechanism. If unavailable, proceed untrusted. Explain exposure of the last learner before opt-in. Use bounded Max-Age and server limits for trusted sessions; publish and test their finite values before enabling trust. A locked learner cannot upgrade an existing session. From account security, a freshly password-confirmed account holder can revoke all other sessions, including trusted ones, retaining the current session. No device inventory is required. Individual accounts use fresh authorization for sensitive actions without entering a family picker. Use a maintained password-hashing library with a salted adaptive digest. Store expiring verification/reset token digests with purpose, account and consumed state. Redact secrets and addresses from request logs. Set and test finite timeouts and rate limits before deployment.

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

After successful password login or password confirmation issue one opaque random management proof in the no-store response body to the requesting tab when management is requested. Keep it only in that document's memory. Send it over TLS in a dedicated management header, never in URLs, cookies, browser storage, logs or tab broadcasts. Store its digest on the session with current context version, allowed management scope and a five-minute, non-sliding service deadline. New issuance replaces any previous proof for that session. Issuance rechecks the expected context version and active session. Management handlers require matching live session cookie, proof, digest, scope and version before authorizing the account's own resources. Require CSRF checks on changes. Ordinary learner operations ignore this proof.

Picker scope permits listing, creation and selection of owned profiles; account-security scope permits opening security settings. For a sensitive mutation such as revoking other sessions, require current password with that specific request and authorize the actor and operation at execution. Do not retain a reusable sensitive-action grant. Selection and every context transition atomically bump the version and clear elevation, including for other tabs. Expiry, logout and password reset invalidate outstanding authority. A reload or reopened document has no proof. A session-wide elevated_until alone would grant a restored browser or sibling tab access during the window. A tab-local bearer limits normal browser propagation; it does not authenticate a physical tab or defend against compromised script. If no profile is selected, cookie-only discovery can show a confirmation prompt without aliases.

On pagehide synchronously conceal private DOM and clear the management proof before a document can enter BFCache. On pageshow with persisted=true keep that DOM concealed, check pending logout then revalidate session and context version with the service before rendering authorized data. On denial, failure or a pending exit, keep private data hidden and provide guest navigation. Clear stale state on change and restore only the newly authorized context. Do not wait for a network round trip to conceal the old screen.

Offline logout distinguishes hiding data on this device from revoking a session on the service. When persistent browser storage works, record a local **pending logout** against the public, unique session instance ID before clearing the private UI. This ID grants no access. All tabs check this marker before fetching or rendering private state, on startup and on resume. Notify live tabs immediately. On reconnect, send idempotent revocation with that expected ID. The service only revokes the matching cookie session and sends no cookie update on match, mismatch, retry or failure. Deliver a delayed successful logout response for session A after a new login issued B and verify B remains usable. Retain the marker through lost acknowledgements. Require successful revocation or confirmed session expiry before a new sign-in on the same device. Do not clear the guest locale or work.

If the browser cannot durably record logout intent, offer immediate guest use in the current tab and display **device logout incomplete**. Immediately clear private in-memory data, keep the private UI closed there and notify live tabs. Keep the warning visible during guest learning until revocation is confirmed. While the app remains open, automatically retry on reconnect and never auto-restore private data in that tab. Closed or suspended tabs may miss a notification. For untrusted access explain that browser restoration can expose the learner within the remaining idle/absolute window. For trusted access explain that a remembered device may reopen the learner for its longer configured lifetime. Storage can be denied, evicted or full even after trust was established. Never advertise successful handoff on the strength of the login-time probe. Do not show a successful device handoff in this state. On a shared device the learner can complete sign-out online without manager confirmation. Server revocation and cleanup on online logout must also work with browser storage denied. Verify offline reload with persisted intent, offline storage failure and retry after a newer account signs in.

### Abuse limits

Before sending registration or resend mail, enforce both normalized-address and client limits across both operations; return the same generic acknowledgement for unknown, existing or throttled addresses. For password login use bounded account and client/anonymous-attempt-session backoff; for manager confirmation use account and authenticated session backoff. Limit high-volume clients independently of submitted identity. Cap delays, do not extend them on already throttled requests, and preserve a legitimate credential holder's retry/recovery path. Never indefinitely disable the account on the basis of failed attempts. Failed confirmation or throttling leaves the active learner and their work available. Use bounded, deployment-configured thresholds with test fixtures at their limits.

## Contract for future consumers

[D09 — Local-first autosave](research/decisions/D09-local-first-autosave.md) governs [guest persistence (#28)](https://github.com/zocimek/pudelkowo/issues/28), [private records (#33)](https://github.com/zocimek/pudelkowo/issues/33) and [cross-device continuity (#35)](https://github.com/zocimek/pudelkowo/issues/35). The [planned Assembly Laboratory specification](backlog.md#next-feature-specifications-under-d08) will detail program drafts. Guest execution has no account-service dependency.

- **Normal editing and return.** Automatically save changed programs, answers, started activities, results, completion and preferences. With healthy permitted local storage, coalesce edits over at most a few seconds, including continuous typing, then commit a recoverable checkpoint. Reopening resumes the latest committed revision. Test abrupt close and reload during and after that interval. Disk failure, denied storage or the untrusted-device rule below changes the recovery guarantee. Keep learning available offline. Stepping updates the view locally. Never upload box values, every execution step or full trace; unchanged work generates no save or keepalive.
- **Guest and private ownership.** Guest work stays local. For a signed-in learner sync changes to that same authorized profile. Until Q06 is settled, keep unsent private changes on untrusted devices solely in page memory, including while offline or awaiting sign-in. Never persist them in browser storage, service-worker caches or a disk-backed retry queue. Closing or refreshing before acknowledgement can lose all unconfirmed work. On trusted devices private local checkpoints are permissible only under protection and lifecycle rules approved under Q06. Namespacing keys by profile does not protect data against other users of a shared browser. Q06 owns retention, erasure and treatment of outstanding local copies at logout. Keep them inaccessible to guests and other profiles regardless of the eventual policy.
- **Expiry, handoff and recovery.** An offline edit can continue locally within its original ownership boundary. On expiry, stop private requests and conceal private material pending reauthentication. Keep recoverable pending work scoped to its original account and profile. After expiry, reauthenticate in the same document without full-page navigation so the untrusted-device buffer survives a matching sign-in. After authentication compare the original account and profile with the newly authorized account and profile. If either differs, discard the retained in-memory buffer without prompting before rendering the new context. Only on a match bind the passive replay to the new session instance and its current context version. Check the original base revision at commit. A retired version from the expired session grants no authority. Test expiry in A followed by login to A with a different version (eligible replay), and login to another account or profile B (assert the buffer has been removed before B renders, with no prompt, disclosure or replay). Switching or signing out detaches prior work, cancels pending requests where possible and ignores late replies. Preserve the existing logout warning and cancellation choice. Never silently migrate private work to a guest, sibling or the next account.
- **Activity and concurrency.** Only a successful first live autosave attempt triggered by an actual new change can renew idle time. Reuse an edit identity on retry so a lost acknowledgement cannot renew activity twice or apply the edit twice. Mark catch-up, reauthentication replay and background sync as passive even on their first delivery. Test two tabs editing the same base: condition the write on its revision and the active context, preserve both alternatives on conflict and never let a late acknowledgement mark a newer edit as saved.
- **Feedback.** A completed local write supports “saved on this device”. Only a matching server acknowledgement supports “saved to your account”. An in-memory change has neither guarantee. On an untrusted device show the risk of losing pending work before leaving. Distinguish an unavailable or failed save, required sign-in and a conflict needing a choice. Show just the relevant state and recovery action in brief, child-readable language. Keep actionable errors visible until resolved. Detailed PL/EN messages and component states belong to the design-system work.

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
- THEN B keeps its own language, an already committed save belongs to A, and a stale save cannot commit or reappear in B's UI. Both tabs use the same cookie and obtain B's authorized context on revalidation. Neither retains a usable management proof after selection.

#### ADDED Requirement: End private device access
The shell SHALL preserve guest work while removing private access on logout.

##### Scenario: Cancel or finish logout
- WHEN the learner cancels the unsent-work warning
- THEN their session, selection and pending change remain available.
- WHEN they confirm and revocation succeeds
- THEN old private links require authentication, old replies cannot restore the private view and the guest language and local work are available.

#### ADDED Requirement: Bound session and management authority
The service and shell SHALL enforce the following session lifecycle, abuse and restoration boundaries.

##### Scenario: Resume only learning rights
- WHEN an untrusted learner refreshes, opens a new tab or restores a browser that retained the cookie, with no pending logout
- THEN a valid session restores the active learner without a password. Without the cookie, after revocation or without a valid session, discovery exposes no profile metadata and public learning remains open.

##### Scenario: Bound idle and absolute lifetime
- WHEN separate untrusted sessions at 29:59 receive respectively a valid input signal, a learner-initiated read of their own settings, or only passive polling
- THEN the first two receive a fresh idle interval and the poll leaves its deadline unchanged. At exactly 30:00 the passive session is expired, and even a genuine signal is rejected. At 7:59:59 an active session can still qualify; at 8:00:00 it cannot. A signal to a revoked session also fails.

##### Scenario: Conceal private material at the known deadline
- WHEN an untrusted learner keeps the Account screen open without interaction, the last discovery carried `Session-Expires-At` 30 minutes after the last activity, and polling or the network is delayed
- THEN at the conservative local deadline, measured from the request start, the `Date` header and a one-second margin, the screen is concealed without waiting for any request. Guest navigation stays available, and the view returns only after a fresh discovery finds a live session. A response that arrives after its own derived deadline renders nothing private.
- WHEN a tab sleeps past the deadline, even offline or after its wall clock moves backward, and later becomes visible, regains focus or resumes from the back-forward cache
- THEN it conceals the previous view before its online check, revalidation or any private request. Either the wall-clock or the elapsed-time bound triggers concealment, and so does a backward clock jump or an unverifiable suspension. No private content from the old binding is visible during the check.
- WHEN the same tab or another tab renews idle time and the tab adopts the later deadline through passive discovery or the notification channel before the old deadline, or a direct login replaces the session with a new binding whose deadline is earlier or later
- THEN the old timer generation never conceals the renewed or new session. This holds in either order of reply and notice, for reordered notices, and when the channel cannot be constructed. Before adoption the known deadline still conceals, and fresh discovery restores the view. Repeated renewal never passes the eight-hour absolute deadline, or the configured trusted lifetime.
- WHEN the server omits `Session-Expires-At`, or the response has no valid `Date` header
- THEN the shell keeps the existing discovery bound. Response bodies are byte-compatible with the approved v1 schema.

##### Scenario: Private read without the activity marker
- WHEN a valid authorized client successfully reads its own private settings without the optional `Learner-Activity` header
- THEN the API returns the settings and the server’s last activity timestamp remains unchanged. The same user-initiated read with `Learner-Activity: interactive` updates last activity on success.

##### Scenario: Study locally for longer than the idle window
- WHEN a shell learning-surface fixture receives visible keyboard or pointer actions at minutes 1, 11, 21 and 31 without writing learning records
- THEN the session remains valid at minute 32. In a separate fixture with only automatic playback, hidden-document input, polling or discovery, it expires at minute 30. A manager proof issued at login still expires at minute 5.

##### Scenario: Throttle and isolate activity
- WHEN a signal succeeds and a second tab submits another signal at +4:59 in the same session
- THEN last activity stays at the first receipt. A new qualifying signal at +5:00 can count. A delayed signal from a previously selected profile or replaced session is rejected even after the throttle interval; it cannot extend the current session.

##### Scenario: Offline interaction and return to private access
- WHEN the connection drops, the learner interacts with a public learning surface, and the private session expires before reconnect
- THEN public learning remains usable, the client never replays old input, and private access requires fresh authentication. After sign-in only the newly authorized context is available. A new qualifying foreground input can advance the new session; offline inputs and retry cannot. The shell never resumes manager authority automatically.

##### Scenario: Trusted choice and remote exit
- WHEN storage probing succeeds and a credential holder opts in at login, then reopens with a valid persistent cookie
- THEN only the selected learner resumes. With denied storage the option is unavailable and login remains untrusted. A locked learner cannot enable trust. Fresh password confirmation in account security can revoke every other session; other cookies become unusable and the current session remains valid.

##### Scenario: Management is confined to the confirming document
- WHEN tab A confirms the password while tab B shares its cookie, or A reloads or restarts within five minutes
- THEN only the original document carrying the current scoped proof can manage. Cookie-only requests from B and reconstructed A are denied. A replacement proof invalidates the first, selection invalidates it immediately, and a proof at age five minutes is rejected. Sensitive actions still verify their own password confirmation.

##### Scenario: Preserve learner work during throttling
- WHEN registration and resend cross the configured address limit across clients or client limit across addresses, or login/manager confirmation repeatedly fails
- THEN mail count stops at each limit with indistinguishable acknowledgements. Password attempts receive bounded backoff, further throttled calls do not extend the wait, a correct password works after cooldown and failure leaves the learner context, draft and logout accessible.

##### Scenario: Offline exit with durable intent
- WHEN the learner confirms logout without connectivity and durable marker storage succeeds
- THEN guest learning opens immediately; reload and notified tabs suppress private data, show incomplete logout, retry on reconnect and clear intent only after acknowledgement or confirmed expiry.

##### Scenario: Offline exit when storage fails
- WHEN an untrusted browser denies the marker write, or a previously trusted browser loses write access before offline exit
- THEN clear live private state, notify live tabs, offer guest learning immediately and keep the mode-specific incomplete warning. Retry while the app runs. No durable handoff is promised on restart.

##### Scenario: Late logout acknowledgement
- WHEN revocation for session A commits but its response is delivered after another login establishes B
- THEN the response sets no cookie, B remains usable and A stays revoked. A retry carrying B and expected ID A cannot revoke B or replace its UI.

##### Scenario: Return through BFCache
- WHEN a private page is cached, then another tab switches profile, logs out, or records pending logout before Back
- THEN pagehide has already concealed the private DOM. On persisted pageshow no private content appears before marker and live context checks. A changed context can render only newly authorized data. Pending exit, unavailable service or expired session still permit public learning.

## Phasing and Implementation Plan

1. **Public shell (#31, E07-S01).** Characterize current route, browser preference and keyboard behavior. Add optional access navigation, guest exit and offline/service failure states. Exercise old URLs and denied storage in PL/EN under the production subpath.
2. **Individual identity (#31, #2–#4).** Specify operations in versioned OpenAPI with generated clients, additive migrations and real database constraints. Implement verification, login, reset and revocation with test mail. Cover duplicate enrollment, expired tokens, two simultaneous completions, mail failure and clean retry. Verify trusted and untrusted sessions at idle and absolute boundaries. Policy-dependent public enrollment stays closed.
3. **Family handoff (#32).** Add bounded manager and learner contexts. Test first profile creation, replay, denial across accounts and siblings, repeated password failure, session expiry and two tabs. Verify authorization on each backend path and on the production frontend using independent browser contexts.
4. **Settings and exit (#33 preference slice, #36).** Exercise scoped locale updates, cross-tab races, failed save, logout cancellation, revocation retry and browser history. Verify a later login cannot receive an old response. Defer tests requiring actual learning writes until #33 delivers them. Roll out gated private routes independently of public routes. Disable new private enrollment and revoke affected sessions on rollback. Preserve account/profile data using the established migration and recovery policy.
5. **Archive delivered Delta** in the implementing PR for each delivered requirement. Run repository CI, browser gates and per-file unit coverage requirements. Q05/Q06 decisions, delivery of transactional mail, validated session limits and an operational revocation/retention procedure gate applicable public use.

Review and owner disposition belong in the spec handoff. No public security policy or learner outcome is inferred from prototype fixtures.
