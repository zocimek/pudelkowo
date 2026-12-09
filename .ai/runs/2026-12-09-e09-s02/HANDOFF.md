# E09-S02 handoff

Updated 2026-12-09 by `om-auto-continue-pr-loop` run `claude-pr64-fc7ecae89c894bf88ec9143464e97253` (Claude Opus 5.5 coordinating, Sonnet and Haiku implementing). Earlier history is in Git and in NOTIFY.

## State

- Branch `review/e09-s02`, complete. All Phase 2 rows in PLAN are done.
- **ACC-2.4-expiry.** The owner chose a single server-computed effective deadline.
  - The service sends it in the `Session-Expires-At` response header on login and discovery. Response bodies are unchanged, so older and strict v1 clients keep working.
  - The shell conceals the account view at a conservative local deadline, then revalidates through the existing path. Before revalidating, it also conceals on wake, on a backward clock jump, or when elapsed time is unverifiable.
  - Timers are scoped to one binding and one generation, so an old timer never conceals a renewed or new session. Renewal is adopted through one passive discovery or the session channel.
- **Spec and contract.** Revised in `.ai/specs/2026-12-07-accounts-profiles-application-shell.md`, the capability Delta and `contracts/individual-access/v1/openapi.yaml`. Astra approved them at `f039ed5` after three rounds.
- **Implementation and review fixes.** Astra reviewed five rounds and approved at `9f6a9cc`. The fixes also corrected the previously unreviewed `caa5c00`, which now records superseded exit acknowledgements. See [checkpoint-acc-2.4-expiry.md](checkpoint-acc-2.4-expiry.md).
- **QA-only window.** `npm run qa:env:up -- --accounts --session-idle <60..1800>` shortens untrusted idle only in the loopback account-QA mode. Production stays at 30 minutes. The live `tests/qa/session-expiry.spec.ts` covers the owner's three cases and passed at 60 s and 120 s.
- **Main merged** in `c3a7057` (QA npm entry points from #69).
- **QA status.** The stale `qa` label from `96886e0` was replaced with `review`. `needs-qa` stays, and owner QA is required on the current HEAD.

## Next

1. Owner QA, following the browser path posted on PR #64.
2. A separate owner merge decision for the current HEAD, keeping the order #64 → #65 → #67.
3. Then sync #65 and #67 onto the merged base. `src/account/session.ts` changed here, so both need their own re-verification before QA.
