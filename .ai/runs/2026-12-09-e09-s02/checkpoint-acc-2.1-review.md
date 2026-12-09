# ACC-2.1 review corrections

The owner authorized synthetic QA scope. Astra selected the technical limits for the synthetic QA run in the [v1 contract](../../../contracts/individual-access/v1/openapi.yaml). Public activation remains gated, and the owner has made no decision on public password policy. Verification compares the unpublished v1 against upstream `main`.

## Handoff for identity, sessions, shell and wiring

- Normalize enrollment, resend, login and reset with the same rule. Trim outer ASCII spaces, validate a bare ASCII `.test` mailbox and the 64-byte local-part and 254-byte address limits, then lowercase the whole address. The generated email type now preserves the submitted string for the common normalizer.
- Use the existing login `account` attempt dimension with a digest of the normalized submitted address, including unknown addresses. Apply the same client and address backoff and equal-cost dummy verification. Successful login revokes the live cookie session presented to it. Require an activated individual account and an existing credential for reset issuance and completion. Missing credentials receive the uniform 202 with no delivery on reset request.
- Validate a new password at 15–128 Unicode code points and an existing credential at 1–256 code points and at most 1,024 UTF-8 bytes. Preserve exact password contents. A syntactically valid password rejected by QA policy produces 400 `password_rejected`. Enforce the 512-character opaque secret bound and a 16 KiB POST cap before binding for both declared and streamed bodies.
- Translate validator and binder failures to safe `application/problem+json` with `Cache-Control: private, no-store`. Use 413 `invalid_request` for an oversized body. A well-formed context header above the signed 64-bit limit returns 409 `context_changed`. Cookie-less logout still requires the matching Origin and the request-marker and session-instance headers.
- Management 401 `invalid_credentials` preserves the active learner and offers password retry. Management 401 `session_required` conceals private content and requires fresh sign-in. Handle unknown problem strings as generic failures. In Go, `ProblemCode` remains a string alias and generated enum constants give way to handwritten constants at the integration boundary. Populate the now-optional generated `OwnSession.ProfileId` pointer on every individual response.

## #32 family schema follow-up

Allow the mailbox holder to choose account kind at activation. Either create the account at activation or widen the kind check and grant the runtime an update on the kind column for verified completion. Relax `profiles.account_id` uniqueness and permit an unselected session profile while preserving the composite foreign key for selected profiles. Widen the management scope constraint before issuing the reserved `profile-picker` proof. These changes belong in a new migration under the applicable schema compatibility policy.
