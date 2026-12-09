# Explicitly authorized synthetic family handoff

Owner approved this increment. Separate worktree and branch at a13789850cfce0d583fdad75354f104714d70a200e869b819bcf50c1b804cb42. See PLAN for scope. Use only disposable synthetic data. Next: first implementation task, independent from #31 wiring.

## FAM-1

[Family access v1](../../../contracts/family-access/v1/README.md) defines the fixture grant, account-kind activation, picker proof, alias retry and context transitions. It links the OpenAPI contract and compatible migration. The existing individual contract, handlers, migrations and browser caller are the compatibility baseline.

The PostgreSQL upgrade test opens a legacy session and issues an enrollment challenge before applying the migration. It exercises the original handlers after upgrade and probes role, ownership, idempotency and proof constraints. Contract tests exercise the schema and generated Echo binding. FAM-2 owns live authorization, transactional replay and two-tab tests. FAM-3 owns the browser journey. Opus 5.5 requested changes at `21601c6`. The corrections below are pending exact-head re-review.

## FAM-1 review corrections

FAM-2 and FAM-3 share the [family-first discovery, security and recovery contract](../../../contracts/family-access/v1/README.md). Keep reciprocal kind denial on discovery, and reuse the documented #31 account-security and own-mailbox reset operations. The bindings change descriptions only. The checkout QA database target moves to `20261209000200`, which permits either proof scope only while the family has no active learner. Use byte-ordered aliases with UUID ties for the roster.

The upgrade suite exercises existing individual password confirmation, revoke-others and email reset after both family migrations. Contract tests exercise both discovery routes, the exact fallback condition and two-tab response projections. Live family service and browser acceptance remain with FAM-2 and FAM-3.

## FAM-1 single sign-in correction

Opus 5.5 requested changes at `2c943ea`. The [family-aware sign-in contract](../../../contracts/family-access/v1/README.md#sign-in-from-the-family-aware-shell) defines one submission for either kind. Use `signInAccount` on the existing family login path. Its draft success body becomes the authorized `AccountSignInResult` union. The older individual login retains its wire contract. Closing family enrollment leaves individual entry and discovery working. Deploy the compatible QA routes before enabling the family shell. During rollback, drain family-aware shells before retiring those routes. The roster uses UTF-8 byte ordering independent of server encoding.

The owner requested replacement of the unreleased family-only login result. The draft comparison at `9cafca2` flags the intentional `oneOf` change. FAM-2 and FAM-3 must adopt the new binding together before any QA rollout. Contract fixtures check the generated success variants and generic denial, show that the family-aware discovery sequence fails closed after its route is retired, and exercise direct individual discovery against separate compatible and legacy responses. This checks the wire assumptions for rollback. Live deployment ordering is outside that test. FAM-2 verifies the single password verification and backoff accounting against PostgreSQL. FAM-3 QA exercises closed enrollment and the ordered deployment with the live service.

Opus 5.5 approved `7dbd2a0` with two minor findings and two documentation nits. The follow-up clarifies closed enrollment and sign-in proof behavior, and checks private cache headers on every mounted discovery route, including the scripted 404 denial. The missing family route is exercised separately.

## FAM-2 and FAM-3 integration

FAM-2 at `7ab959b` and the FAM-3a UI at `f3d3eb1` were integrated at `1a4d366`. Go checks, PostgreSQL, database, OpenAPI and checkout lifecycle passed on the backend. The live FAM-3b suite at `a798537` passed two journeys per engine across Chromium, Firefox and WebKit. PostgreSQL contained three family accounts, six aliases and three revoked family sessions. See the [capability and owner walkthrough](../../specs/capabilities/account-sessions-and-profile-isolation.md).

Opus requested an executable individual-only rollback path at `1a4d366`. Sol is restoring both shell variants in checkout QA and browser coverage. Further corrections address alias decoding, picker clock skew, concealment before focus revalidation and the WebKit CI focus failure. PR #67 already consumes the shared learner transaction in its preferences handler. Recheck all combined changes and obtain a fresh verdict before owner QA.

## Follow-up verification

| Correction | Pre-integration task commit | Integrated commit | Verification |
| --- | --- | --- | --- |
| Dual-shell static coverage | `db4e5fb` | `88db890` | 57/57 static E2E cases |
| Checkout rollback launcher | `4336bae` | `7ecde42` | Chromium used the original sign-in and discovery routes while the family API stayed mounted |
| Keyboard and focus fixture | `a424a02` | `c30ed61` | 72 repeated activation and handoff journeys across three engines |
| Alias validation, monotonic picker timing and concealment before focus revalidation | `56939f3` | `8c54967` | Frontend checks, 48 static E2E cases and 257 Storybook cases passed |
| Focus restoration, monotonic family security proof, delayed feedback and individual-only QA recipe | — | `8dffe4c` | GitHub verified the SSH signature. Application checks, 57 E2E cases, 257 Storybook cases, OpenAPI, database, Go and PostgreSQL integration passed. [PR CI](https://github.com/zocimek/pudelkowo/actions/runs/48260503949) and [branch CI](https://github.com/zocimek/pudelkowo/actions/runs/48260493040) passed. |

The combined acceptance run at `ff438940b4af3cc18887c3548ec2298c916c7967b30f011de6f091bf4da814a8` passed the live family and individual suites, the Chromium rollback smoke, and the public and dual-shell gate. The [capability verification steps](../../specs/capabilities/account-sessions-and-profile-isolation.md#verify-synthetic-account-access) record those results.

Opus 5.5 approved `8dffe4c` with no blocker or major findings. The local follow-up tests finding 1. Family security proof stays active at 299,999 ms and expires at 300,000 ms after receipt. Discovery at 299,999 ms leaves one millisecond of proof lifetime. Discovery at or after 300,000 ms returns `proof`. This handoff and the PLAN and NOTIFY updates address finding 2. After passive same-context revalidation, focus that was on a family control and fell to the page body returns to that control when the view is unchanged, and to the accessible heading when the control is gone or the view changed. Focus outside the family controls, or focus the user moved during revalidation, is left alone ([AccessScreen.tsx](../../../src/account/AccessScreen.tsx)). Individual proof timing remains outside FAM-3. Owner acceptance and separate merge approval for PR #65 remain pending after #64.

Local follow-up verification passed with 446 unit tests at 100% measured coverage, 11 integration tests, the production build, 57 E2E cases and 257 Storybook cases.

## Resume and final gate (om-auto-continue-pr-loop)

The owner authorized a takeover of the stopped `astra-accounts-65` lock. Exact-head CI passed at `a6ca1b9` for push and pull_request. Codex `gpt-6.2-sol` approved `8dffe4c..a6ca1b9` with two minor findings. Step FAM-3-review-fix-2 resolves both: the delayed-discovery cases move the wall clock back an hour while discovery is pending and fail when proof timing uses `Date.now()`; the focus note above now matches the code. Final gate results are in [final-gate-checks.md](final-gate-checks.md). Round 2 (`gpt-6.2-sol`) approved `a6ca1b9..8eb5e86`; its two documentation findings are fixed in the following commit. Next: confirm green CI on the final head, then owner QA and separate merge approval after #64.

## Sync with main after #64 (om-auto-fix-pr)

#64 was squash-merged to `main`, so the PR now targets `main`. `0355f09` merges #64's final `review/e09-s02` tip, and `41158af` records `main` (identical tree) without content change. [session.ts](../../../src/account/session.ts) keeps the family picker and adds #64's expiry engine; family discovery carries no deadline, so only individual bindings arm the timer. The live session-expiry suite exposed that a family-aware sign-in armed no timer; `00336af` reads the sign-in deadline in the family client and lets the QA fixture enrol in either shell. The new head needs fresh QA because the sync replaced the QA-pinned `23b56c7`. Next: green exact-head CI, then the owner-authorized merge.

## Sync review (Codex gpt-6.2-sol, four rounds)

The sync review found that family views had no expiry concealment once #64's engine landed. Family discovery, picker confirmation and selection now send `Session-Expires-At` (optional in the v1 [contract](../../../contracts/family-access/v1/openapi.yaml)), and [session.ts](../../../src/account/session.ts) adopts it per family context. A same-session context change carries the learned deadline forward, and transitions past their reported or carried deadline are refused before they render. Rounds 1–3 requested changes; round 4 approved `9e3652a..acea122` with one minor, fixed in `1ce1341`. Next: green exact-head CI, then the owner-authorized merge.
