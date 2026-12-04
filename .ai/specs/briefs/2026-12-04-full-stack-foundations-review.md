# Full-stack foundations review handoff

Specification: [Full-stack foundations](../2026-12-04-full-stack-foundations.md)
Reviewed Git blob: `c2ace4a27544af483ee51a27d069df16c2049c98`
Author: Codex (GPT-6 family; exact serving model ID unavailable).
Fresh-context reviewer: `gpt-6.1-sol`.
Verdict on this blob: approve, no material findings. Product Owner approval is pending. The exact author model ID is unavailable, so the repository's formal distinct-model gate remains pending before implementation.

The first read identified recovery of pending validations after abrupt process death. The final revision requires bounded recovery and rejection of stale completion, and distinguishes OpenAPI 3.1 null unions from 3.0 nullability. The reviewer rechecked the final blob and the tagged validator documentation. This was document verification. The toolchain integration fixture and native/Wasm PoC remain future work.

## Subsequent independent review

Reviewed blob (Git SHA-1): `c2ace4a27544af483ee51a27d069df16c2049c98`. Reviewer model selected for the independent read: `gpt-6.2-astra`. Author's exact serving model remains unavailable. Verdict: changes requested. Findings remain open on the reviewed text.

- High — lines 91, 123 and 136 need acceptance checks for warning about unsent edits and cancelling logout, preserving the session and work. Verify delayed writes cannot expose records after logout.
- High — the same sections should carry the brief's selective guest-transfer guarantees into acceptance checks: retain unselected and unacknowledged originals; replay after a lost acknowledgement must avoid duplication or loss.
- Medium — line 9 narrowly supersedes one section while the earlier expanded scope also specifies bundled publication and excludes a hosted database in Proposed Design and Alternatives. Mark exactly the conflicting clauses in both specs.
- Medium — lines 99–117 and 138 put three independently delivered capabilities behind one Delta archive step. Assign each Delta to its implementing PR and capability, or delegate those Deltas to the execution specs before implementation.
