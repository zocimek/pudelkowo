# Verify OpenAPI interoperability before publishing the first API contract

Status: In review

Extends: .ai/specs/2026-12-04-full-stack-foundations.md

Extends: .ai/specs/2026-12-04-full-stack-development-baseline.md

Extends: .ai/specs/implemented/2026-12-04-engineering-standards.md

## 📝 TLDR

Web and API contributors need evidence that the same contract survives Go and TypeScript generation, Echo v5 validation and an HTTP round trip. One disposable fixture will test OpenAPI 3.1.0 first. A required failure triggers the same suite on a 3.0.3 representation of the same contract. The result is a verified dialect or a publication block. [Issue #4](https://github.com/zocimek/pudelkowo/issues/4)

## 📝 Prior spec drift

At main b2b4dd02 the repository contains the root web package and frontend CI. The tracked tree has no backend/ or contracts/ directory. Open issue #2 specifies the future Go module, Echo composition root and root validation commands. Issue #4 consumes those contracts after #2 lands and can proceed independently of the PostgreSQL rehearsal in #3. [Baseline](2026-12-04-full-stack-development-baseline.md) · [Backlog](backlog.md)

## 📝 Problem Statement and decisions in play

A client can compile even if its JSON loses an explicit null, a Go decoder treats a missing integer as zero, or a validation error reaches the web client as plain text. A maintainer needs one reproducible decision before publishing a contract that future clients depend on. D05 requires an independently consumable API and D06 places its proof in Engineering Foundations. D04 and R06 preserve guest use. The Product Owner accepted the single-fixture scope. The choice of passing dialect is the experiment outcome. [Product Brief](product-brief.md) · [Compatibility policy](../../BACKWARD_COMPATIBILITY.md)

## 📝 Architecture and source verification

| Candidate pin and source contract | Consequence for the experiment |
|---|---|
| Go 1.27.4, Echo v5.4.7 from #2. oapi-codegen v2.9.0 has an Echo v5 target, strict adapter and nullable-type output. The strict Echo template can bind the value retained by validation and falls back to body binding. The generator itself requires kin-openapi v0.153.0. [Generator](https://github.com/oapi-codegen/oapi-codegen/blob/v2.9.0/go.mod) · [Schema mapping](https://github.com/oapi-codegen/oapi-codegen/blob/v2.9.0/pkg/codegen/schema.go) · [Strict binding](https://github.com/oapi-codegen/oapi-codegen/blob/v2.9.0/pkg/codegen/templates/strict/strict-echo.tmpl) | Use the pinned CLI outside the service module, with models, echo5-server, strict-server and output-options.nullable-type enabled. Compile the generated imports. Start with runtime v1.9.1 and nullable v1.2.0 from the tagged generator tests. Exercise the default Echo binder and middleware settings, including the actual strict-handler input. [Generator test dependencies](https://github.com/oapi-codegen/oapi-codegen/blob/v2.9.0/internal/test/go.mod) |
| echo-v5-middleware v0.3.0 declares Echo v5.4.4 and kin-openapi v0.152.0. It finds the route, calls openapi3filter.ValidateRequest and dispatches to ErrorHandler before the next handler on failure. The version-aware filter enables JSON Schema 2020 validation for 3.1 request bodies. [Module](https://github.com/oapi-codegen/echo-v5-middleware/blob/v0.3.0/go.mod) · [Request path](https://github.com/oapi-codegen/echo-v5-middleware/blob/v0.3.0/oapi_validate.go) · [Filter](https://github.com/getkin/kin-openapi/blob/v0.152.0/openapi3filter/validate_request.go) | Explicitly select Echo v5.4.7. Load the authoritative file into the middleware at fixture startup. Report effective versions from go list -m all plus generator binary metadata. If dependency selection changes the filter version, inspect the resolved tag and rerun. Use the middleware error handler and the fixture's Echo HTTP error path to produce the same safe problem response. |
| openapi-typescript 7.13.0 reads required properties, nullable schemas and type arrays. Its published source declares TypeScript ^5.x as a peer. The root web project selects TypeScript 7. openapi-fetch 0.17.0 uses JSON.stringify for ordinary bodies and returns data or error with the raw Response. [Generator package](https://github.com/openapi-ts/openapi-typescript/blob/openapi-typescript%407.13.0/packages/openapi-typescript/package.json) · [Schema transform](https://github.com/openapi-ts/openapi-typescript/blob/openapi-typescript%407.13.0/packages/openapi-typescript/src/transform/schema-object.ts) · [Client transport](https://github.com/openapi-ts/openapi-typescript/blob/openapi-fetch%400.17.0/packages/openapi-fetch/src/index.js) | Isolate the generator CLI's TS 5.9.3 from the project's compiler. For a reproducible install use its tagged upstream checkout at 5709d33a5977c4908b9e331f01cd0f9e181b1c37, declared pnpm 10.29.1 and frozen upstream lock in a disposable tool cache, build the selected CLI and its dependencies there, and run its bin/cli.js on the local contract. Keep openapi-fetch at the exact version in the root npm lock and compile the consumer with the project's locked TS 7. No peer-dependency override or second project package. Validate the isolated install and report both compiler versions. [Upstream workspace](https://github.com/openapi-ts/openapi-typescript/blob/5709d33a5977c4908b9e331f01cd0f9e181b1c37/pnpm-workspace.yaml) |
| oasdiff v1.42.0 supports validation of a single document and compatibility comparison of two revisions. Its breaking command needs an explicit failure threshold. [Validation](https://github.com/oasdiff/oasdiff/blob/v1.42.0/docs/VALIDATE.md) · [Breaking checks](https://github.com/oasdiff/oasdiff/blob/v1.42.0/docs/BREAKING-CHANGES.md) | Use the same pinned binary for structural lint and comparison. Assert the rule and operation on the deliberately breaking edit. A tool crash or unreadable baseline cannot count as detecting the change. |

**Ownership.** Keep one synthetic contract at `contracts/fixtures/interop/openapi.yaml` and generator settings next to it. Commit Go output under `backend/internal/contractfixture/generated/` and TS declarations under `tests/fixtures/openapi/generated/`. Keep the handwritten adapter, independent expected results and browser test client outside generated directories. Register the synthetic route only in a test composition root using #2's Echo version and registration boundary. Production startup, health endpoints, frontend distribution and the PostgreSQL lifecycle have no dependency on this route. Start the server on an allocated loopback port and tear it down on failure. Use the root package and existing Playwright tooling for a disposable same-origin browser harness. No public endpoint, product table or new transport framework is needed.

## 📝 Fixture contract and independent oracles

Use one operation, POST /fixture/{probe}, with required integer path parameter probe bounded to 1..2 and a required application/json body referencing an object schema. Its required mode is a string enum containing only "sample" and "check". Its required labels is an array of strings with minItems=1 and maxItems=2. The optional count has no default, accepts integers and explicit null, and uses the 3.1 union of integer and "null". The 3.0.3 representation uses type integer and nullable true. Required fields in both dialects belong in the containing object's required array.

Return 200 JSON with required probe, mode, labels and countState (absent, null or value). Include integer countValue only for value. Compute the state from the generated Go input's presence/null/value accessors. The handler must never reread raw JSON to reconstruct lost type information. A typed 400 response references the fixture Problem schema under application/problem+json. Use stable type URI, title, matching HTTP status and extension code; require no user-supplied values, stack trace, paths on disk or validator text in the body. Map schema rejection to type `urn:pudelkowo:fixture:invalid-request`, title `Invalid request` and code `invalid_request`. Give the fixture a 4 KiB request-body cap, with a documented 413 problem response for oversized input. [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html)

| Wire input (default probe=1, mode=sample, labels=["x"]) | Expected observation |
|---|---|
| count omitted, count explicitly null, count=0, count=7 | Four separate 200 exchanges. Assert the echoed path, mode and labels and respectively absent/no countValue, null/no countValue, value/0, value/7. Compare actual JSON keys and literals with hand-authored expectations. |
| mode missing, mode=null, unknown mode, count="0", missing body | Each yields 400 problem. Include a distinctive rejected value and verify it never appears in the response. |
| labels length 1 and 2, then 0 and 3 | Both boundaries pass and preserve item order. The two out-of-range cases return 400. Send the empty list through the typed client to exercise its error branch with a TS-legal but schema-invalid value. |
| probe=2, probe=3, probe=word | The valid upper boundary returns numeric 2. Invalid path inputs return 400 for the matched operation. |
| Malformed JSON, text/plain body, known-length JSON over 4 KiB | Reject before strict handler entry. Expect safe 400 for malformed/unsupported input and 413 for body limit. Assert status, media type and documented problem fields. |
| Disposable same-origin browser cookie | Set a synthetic non-secret cookie in a fresh browser context. Call the same operation with credentials include and omit. Observe cookie presence then absence at the test server. No login, identity or cookie echo. |

Use an invocation counter in the test harness to prove each accepted request reached the strict handler once and each rejection reached it zero times. Type-check a consumer using createClient<paths>, path params, body, data and error. Use compiler negative assertions for omitted required property and invalid enum, and positive assignments for all three count states. Send intentionally ill-typed wire inputs via raw HTTP in negative tests. Use the real typed client over HTTP for the successful and typed-error branches, checking Content-Type, status and parsed body against literal expected values. Handwritten expected values must be independent of generated models. Mock fetch and compilation alone cannot verify serialization or middleware behavior.

## 📝 Delta

### Capability: openapi-contract-verification

#### ADDED Requirement: Reproducible cross-language contract decision

Contributors SHALL be able to establish which dialect satisfies the agreed HTTP semantics and detect incompatible edits independently of generated-code drift.

##### Scenario: Verify a candidate before publishing

- WHEN the pinned tools consume the single fixture and actual clients send the wire cases above
- THEN the decision records each stage and its independently asserted result for that dialect, including typed success and safe typed failure.

##### Scenario: Detect incompatible edits independently

- WHEN generated output is stale, an optional input becomes required, or an optional request property is added
- THEN the drift check identifies stale output, oasdiff identifies the required-property break, and the compatible comparison passes.

##### Scenario: Recover from a failed 3.1 capability

- WHEN a required check reproducibly fails on 3.1.0 with valid input and the selected pins
- THEN the same suite runs on the semantically equivalent 3.0.3 fixture; publish only a passing dialect decision or record the contract as blocked.

## 📝 Quality gates and dialect decision

1. **Validate and generate.** Lint the single file with oasdiff validate --fail-on WARN. Use internal references only. In a clean checkout run both pinned generators with checked-in relative paths, fixed working directory and deterministic formatting. Preserve an immutable candidate snapshot of both submitted output trees. In a separate disposable copy delete only the two owned output directories, regenerate, then compare their complete path inventories and bytes against the untouched candidate snapshot. Missing, extra and stale files fail the check. Repeat in another clean path. Pin binary checksums, lock integrity and tool source revisions. Store version and graph evidence with the run.
2. **Compare independently.** Use oasdiff breaking BASE CANDIDATE --fail-on ERR. Run even when drift fails. For the control, materialize temporary copies of the accepted input, make count required, and assert exit 1 plus request-property-became-required on this operation. Add a new optional request property in a separate copy and require exit 0. Independently snapshot a deliberately altered generated Go file and a deliberately altered TS declaration as two disposable candidates. Keep their source contract unchanged and assert regeneration in a separate directory flags each alteration. After the fixture lands, compare the PR base version as well. After a public contract exists compare its most recent supported release too. On the first PR explicitly record the lack of a predecessor and use the controlled comparisons. For an expected but unavailable ref, fail with its name and retrieval instructions. Test copies and immutable historical baselines are never alternative authoring inputs.
3. **Run wire evidence.** Execute the complete matrix for the candidate through the compiled Go server. CI and Open Mercato should call the same root npm run check:api entry point with named validation/generation, compatibility and HTTP results. Retain the current frontend checks, #2's planned Go gates, browser preparation and per-file coverage for new handwritten logic. The fixture requires no PostgreSQL or #3. Document local cache/bootstrap, bounded startup and clean teardown. A missing tool, browser or baseline yields an actionable infrastructure failure and blocks a passing decision.
4. **Select or stop.** Choose 3.1.0 only on a complete green run. On failure capture the first failing stage, input, expected/observed wire or tooling result, exact versions and a clean reproduction. Fix a bad harness, invalid schema or broken install and rerun 3.1 before attributing failure to the dialect. For a reproducible interoperability failure, replace the sole file in a disposable checkout with its 3.0.3 equivalent, preserving semantics and case IDs. Generate and snapshot the proposed 3.0.3 outputs beside the equivalent contract in the disposable candidate. Use that snapshot as the regeneration oracle, and derive both diff controls from the 3.0.3 source. Re-run lint, both generators, compilation, wire/error matrix, drift and diff controls with the same pins. If all pass, propose replacement at the original path with regenerated outputs and the decision record. If both fail, record both failures, block publication and keep the last reviewed source. Never relax a case to obtain a pass. Review the decision and repeat on tool upgrades. No dialect has passed by virtue of this specification.

## 📋 Phasing and acceptance evidence

| Phase | Dependency and exit evidence | Issue #4 acceptance |
|---|---|---|
| Establish the fixture | Implemented #2 and applicable SDD approvals. One valid candidate, both generated outputs reproducible, Go and typed TS build. | 1, generation part of 3 |
| Exercise the actual transport | Working fixture toolchain. Real typed HTTP success/failure, all wire oracles and middleware rejection evidence. | 1–2 |
| Gate the decision | Both earlier phases. Independent drift and compatibility controls, recorded passing dialect or explicit publication block. | 3–4 |

## 📋 Implementation Plan

1. Reconcile #2's landed Echo composition and commands. Pin and install the isolated tools. Verify effective versions and lint the sole fixture. Preserve existing guest/subpath and health checks.
2. Generate both outputs, compile the strict handler and typed consumer, and characterize omission, null and zero with real requests. Verify the fixture route is absent from production startup.
3. Complete the request matrix, body limit, safe problem mapping and cookie round trip. Assert typed error handling and zero strict-handler invocations for rejected inputs.
4. Wire reproducible generation, oasdiff controls and HTTP checks into CI and OM. Exercise an intentionally failing 3.1 stage as a procedural dry run of the fallback, clearly distinguished from real evidence. Record the actual decision, versions, commands, results, fallback evidence when invoked, and residual limits in the implementation handoff.
5. Archive the delivered Delta into .ai/specs/capabilities/openapi-contract-verification.md on the implementation PR. Preserve the dated spec and its reviewed decision evidence.
