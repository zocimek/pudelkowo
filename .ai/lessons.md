# Lessons

When Firefox crashes during a whole-document axe scan after adding an icon to a section heading, isolate the ARIA rule and the element it evaluates. For the settings landmarks, a localized direct label kept the same accessible name and cleared the crash without changing layout.

A fragment link or assignment can dispatch `popstate`. Verify ordinary fragment changes and Back and Forward through real browser actions before using history events as a session revalidation boundary.

After navigating by fragment, wait for the destination heading to receive focus before a keyboard action. The URL can change before the old header unmounts and the route moves focus, dropping the key before a held request ever starts.

When focus starts passive account discovery with an editable guest form open, also exercise reconnect, service unavailability and throttling. Assert the original field values and focus before and after the read, and check that a stored exit still takes priority.

When an account recheck removes private controls, hold discovery and verify their absence. Resolve it for the same context and for a replacement context. Only restore focus and disclosure state for the original context, and check that both outcomes clear password fields.

When testing focus revalidation of a profile preference, hold session discovery and the subsequent preference read separately. Assert the guest locale at both boundaries, then release a failed read and confirm the old locale stays concealed until a successful retry.

When a context check aborts a preference save, test both a committed write with a late acknowledgement and a write that never reached the service. Test reconnection after discovery fails, and verify that a fresh read can recover the edit only for the original authorized context.

When one live region reports both a pending request and its acknowledgement, hold the fixture response while asserting the pending text. Release it and assert the expected completion text directly for each input. A status snapshot can capture either phase.

For prototype account forms, try typing an unfamiliar fictional address from a blank form. Follow it through activation and explicit sign-in. Sample identities should help the reviewer fill the same editable fields.

When adding a standalone browser fixture, run Playwright with the checkout-owned QA URL and confirm that it selects only shared tests and starts no local preview. Exercise the fixture separately with the QA URL unset.

For release compatibility specs, exercise the transition binary before and after the contraction it ships. Trace the pinned migrator's no-op, reconnect and history paths before claiming that one lock covers validation and execution.

A migration filename can sort after the published tip and still contain an invalid date. When validating timestamp revisions, check the exact UTC round trip and exercise calendar overflow, clock overflow and a real leap day.

Run reference-dependent Git tests from a depth-one checkout as CI does. Explicitly fetch the pinned fixture into the positive test checkout and leave a separate shallow checkout without it for the missing-fixture control.

When a destructive Go CLI uses a build tag, keep its validation in the default coverage scope and check the tagged executable in CI. When a lifecycle test substitutes a cached binary, reuse the previous build inputs so the launcher reaches the substitute.

For versioned Go migration tools, verify the downloaded module checksum against the committed pin before invoking `go run ...@version`. Run validation and generation from a clean commit and check the full porcelain status before recording deterministic output.

For HTTP interoperability fixtures, test the validator-to-binder boundary with literal wire bytes and verify body-limit errors under both known and unknown lengths. Re-encoding a JavaScript value loses duplicate keys and numeric spelling before the server sees them.

When a gate checks committed generated output but runs interoperability tests from the working tree, reject uncommitted inputs and verify that a compatible local schema edit still fails the overall gate.

When generated TypeScript is part of a compile gate, check an unresolved reference inside the generated file. With `skipLibCheck` enabled, emit type-only `.ts` sources so the gate checks their references.

- When CSS reorders regions on mobile, trace Tab to the requested learner action in PL and EN at a short viewport height. Record document rectangles and actual rendered fonts before drawing conclusions about what fits. [UI audit review](design/audit-review.md)

When a spec review needs distinct model identities, check the current turn metadata for the author and ask the reviewer to verify its own turn metadata before recording an unknown model. Record only the model IDs and the reviewed blob in the handoff.

When the catalog introduces a theme before the production shell migrates, test the built shell under both OS preferences. Scan rendered text and controls for contrast; a correct body color alone can hide unreadable content on legacy surfaces.

When adding a styling channel such as an SVG icon, seed a literal through its props and a DOM write, then test the guard at its normal entry point. For scaled SVGs verify the stroke on the drawn geometry. Exercise the baseline on the second feature-branch push with a matching added row to expose an incorrect previous-tip comparison.

When an external keyboard test drives a Storybook disclosure, start from a static closed story. Its interactive Playground runs its own play function and can toggle the same element while Playwright is checking native Enter and Space.

For a keyboard test of Select's initial focus, reach it without a preceding pointer click. WebKit can deliver pointer movement with zero displacement when a popup opens under the cursor and highlight the option under it.

For a domain-specific story, compare the rendered final effect with a hand-derived trace for that instruction. When a keyboard action removes its own control, verify the next active element after React commits both the removal and its recovery.

When a content spec precedes its first public release, trace the populated browser acceptance build and the empty production build separately. Assign cross-release checks to the story that first consumes historical revisions.

For a learning prototype, check an authored change through the actual editor in addition to preset playback. For a prediction task, verify that the displayed objects change before the question appears and that the prompt has one visible instance. Record owner feedback separately from learner observations.

For owner-review Storybook stories, keep the play function to a scan of the opening state and put clicks in separate check stories; otherwise the reviewer opens a later state. Under the zero-incomplete axe gate, avoid pseudo-element backgrounds behind text, glyphs as text, sticky regions over content and one-character text on its own background.
For a Lab preview at step zero, compare the localized explanation with all four displayed box values and the exact output. Each box contains the integer zero while the output string is empty. Verify them together before advancing the first instruction.

When macOS repeatedly displays Playwright/Firefox crash dialogs before a page opens, inspect the process name and faulting stack in DiagnosticReports. A test binary aborting at RegisterApplication or Chromium Mach bootstrap under the Codex seatbelt needs native launch approval. Exercise the preflight failure inside the sandbox and the normal browser entry point outside it; keep CI coverage intact.

When a native macOS Firefox content process crashes after a page is already open, distinguish its XUL SIGSEGV from the pre-launch sandbox failure. On a repeated signature, stop local Firefox retries. Run the affected local checks with the Chromium and WebKit projects, retain Firefox in the shared configuration, and verify the same journeys in the Linux CI job. Record which engines actually passed. A page can fail while Storybook completes its automatic accessibility check. Test a visible native label through its `for` association before adding an ARIA label reference to the same button. For a Select option whose visible text already supplies its name, verify that name directly as well. Run the unchanged accessibility scan with an open list and during a theme change.

When a drag preview is narrower than its source, inspect its bounding rectangle during a real gesture from the far grip of a wide tablet palette. Release inside the visible marker and verify the resulting row and keyboard focus after React commits. A successful drop alone misses an off-screen preview and an early focus attempt.

When a language toolbar can change during an edited or replayed program, switch it after an observable action. Check the original draft and row IDs, the translated visible observation, and whether the live region announced another event. Also test the next real action in the new language.

When a prototype reuses a catalog layout with live material, inspect the populated list, an expanded disclosure, a failed answer and the next keyboard action on the actual route. An overflow check and a passing happy path can miss adjoining labels, missing card insets and a retry styled as success.

For a sign-in prototype, enter from guest work and a protected link before evaluating the form. Verify the origin after cancellation, the identity used to route a successful sign-in, and what happens to device trust if the address changes. Move simulator failure controls to the facilitator toolbar.

For a database outage rehearsal on a Docker-assigned host port, compare the published address before and after the interruption. Pausing and unpausing preserves the mapping and exercises the ping timeout. Stopping and starting may publish a different port and leave the API probing the old one.

After changing a database rehearsal or its negative controls, rerun it on the committed revision. Give the reviewer the SHA and the matching run output so they can check every refusal and the successful recovery.

Before publishing a versioned API, run its compatibility gate against known next-phase response shapes. Exercise open problem codes and responses without a selected profile through the actual generated types.

For shared-device Back QA, record trusted `pageshow.persisted` before claiming a BFCache restore. On macOS, full Chromium restored the saved document after removing Playwright's disabling flag, while the headless shell reloaded it. Restart the checkout-owned database between full synthetic-account suites because they share the normal mail rate limit.

For browser logout retry, recover the service without firing an online event. Deliver the peer notice before its storage event to verify that the warning updates when durability is confirmed.

When separate discovery endpoints share one cookie, specify probe order, the exact fallback problem and cancellation across both requests. Verify wrong-kind, expired and denied responses with the same cookie format before handing off to the UI.

When a request header can renew idle time, send it to session discovery just before expiry and verify that the stored activity timestamp and original deadline hold.

When a sign-in form serves multiple account kinds, trace one credential submission through verifier and backoff accounting. Check the same shell against the rollout and rollback service versions, including closure of any one enrollment path.

After selecting an alias in the browser fixture, wait for the listbox to close and focus to return to the select trigger before pressing Enter on the separate submit button.

When adding a live region to a shared screen, test an existing action while the new region is idle. Empty status roles can compete with the action’s status even when they add no visible text.

When the checkout preview enables family access, run the legacy individual browser journey from enrollment. The family-aware shell uses the shared enrollment link and defaults the activation form to Individual.

For a signed-in browser fixture, initialize the guest language before opening the app. Clicking the language toolbar after session discovery can save a profile preference and announce feedback alongside the action under test.

When a concealed picker stays mounted, give it and the account controls distinct React keys. Exercise the transition after a roster loads and check that one picker and one security trigger remain.

Before asserting geometry after a smooth `scrollBy`, wait until the scroll position stops changing. Firefox eases the last pixel for over a second, so a 1 px fit can fail on a slow CI runner even though `expect.poll` passes locally. When a geometry failure happens only on a hosted runner, make the assertion print the measured rectangles and record a per-frame trace (scroll position, element page positions, page height) in the failing test before changing code. Three plausible fixes for the Laboratory Step reveal missed; the trace showed the layout shrinking one frame after the reveal measured. Measure scroll targets only once the layout is stable.

`main` has no required status checks, so `gh pr merge --auto` merges at once. Wait for every hosted check on the exact head before merging.
