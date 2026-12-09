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

The dual-shell static suite at `db4e5fb` passed 57/57. The checkout launcher at `4336bae` passed the real individual-only rollback smoke with family-compatible routes still mounted. Chromium observed the original sign-in and discovery routes and no family requests from the shell. The keyboard fixture at `a424a02` passed 72 repeated activation and handoff journeys across three engines. Alias validation, monotonic picker timing and concealment before focus revalidation at `56939f3` passed frontend checks, 48 static E2E cases and 257 Storybook cases. These corrections are integrated at `8c54967`. Verify the combined checkout, publish the results in PR #65 and obtain a fresh Opus verdict before owner QA.
