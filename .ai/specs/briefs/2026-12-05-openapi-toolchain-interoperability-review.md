# OpenAPI interoperability specification review

Reviewed file: [Verify OpenAPI interoperability before publishing the first API contract](../2026-12-05-openapi-toolchain-interoperability.md)

Author: Codex, GPT-6 family. The exact author model ID is unavailable. The owner confirmed the single HTTP fixture scope at the skeleton gate. The evidence below covers design and upstream source inspection. The toolchain experiment and dialect decision belong to implementation after issue #2.

| Git blob (repository SHA-256) | Fresh-context reviewer selected by runner | Verdict and disposition |
|---|---|---|
| ecf6d1382823f5511673a3b37a0ede8ccaf5687db0e6cf904b56b581ea12c466 | gpt-6.2-astra | Request changes. In-place regeneration could erase the deliberately stale Go/TS outputs. A 3.0.3 fallback compared with committed 3.1 outputs could fail despite reproducible generation. |
| ddcd62e4781cceb7d519a08268d8ce15855467cdbc0e51d4080837c321b69cc1 | gpt-6.1-sol | Approve on content. The revised gates preserve immutable candidate inventories, regenerate separately, and test 3.0.3 against its own snapshot. No material findings on scope, wire outcomes or the four issue criteria. |

Formal distinct-model evidence is pending under [SDLC](../../../SDLC.md#specification-review). The PR is ready for independent review and owner consideration. Neither dialect has runtime acceptance evidence yet.

## Claude review dispositions

Claude Opus 5.5 (`claude-opus-5-5`) requested changes on commit `9970ee43`, spec blob `ddcd62e4781cceb7d519a08268d8ce15855467cdbc0e51d4080837c321b69cc1`. The owner accepted the direction and selected an isolated tool-only npm package. The reviewer's partial Go probe used Go 1.26.10 and did not run the generated Echo server. Its observations motivate the tests below. The dialect decision still requires the complete experiment on the #2 toolchain. [Independent review and probe results](https://github.com/zocimek/pudelkowo/pull/9#pullrequestreview-6198958361)

| Decision or finding | Disposition and evidence required at implementation |
|---|---|
| Generator installation | The published 7.13.0 manifest exports bin/cli.js and requires typescript ^5.x. Pin TypeScript 5.9.3 alongside it under tools/openapi-typescript and use the independent npm lock. Compile the consumer under root TS 7. AGENTS.md grants the narrow exception and CODE_REVIEW.md covers updates and audits of both graphs. [Registry metadata](https://registry.npmjs.org/openapi-typescript/7.13.0) |
| High · Validator and decoder disagree | Send literal 7.0/7e0, bounded and oversized integers, duplicate names and case variants. Assert the decoded state, handler entry and validation stage. At this revision a safe binder 400 for a mathematically valid seven was a failed interoperability check. Superseded for raw 7.0/7e0 by owner decision A below. Freeze decoder selection and record build settings. [Generated strict binder](https://github.com/oapi-codegen/oapi-codegen/blob/v2.9.0/pkg/codegen/templates/strict/strict-echo.tmpl) · [Runtime field matching](https://github.com/oapi-codegen/runtime/blob/v1.9.1/bindjson.go) |
| High · Streaming body size | Cover 4096 and 4097 bytes with known and unknown lengths. Apply the limit before validation and inspect the wrapped size sentinel so chunked overflow also returns a safe 413. [BodyLimit](https://github.com/labstack/echo/blob/v5.4.7/middleware/body_limit.go) · [RequestError unwrapping](https://github.com/getkin/kin-openapi/blob/v0.152.0/openapi3filter/errors.go) |
| Medium · Error scope | Dedicated test Echo instance, route-scoped validator, fixture error handler and recovery. Assert 400/404/405/413/500 mappings, fixed fields, canary absence and handler counts. Reuse #2's production probe regressions. [Validator routing and wrapping](https://github.com/oapi-codegen/echo-v5-middleware/blob/v0.3.0/oapi_validate.go) |
| Medium · Cross-dialect differences | Review the keyword mapping and identical case oracles. Keep both directional reports and the normal WARN gate. Only a documented and approved exact rule/operation/field/direction/blob pair may be dispositioned for a representation-only change. The observed INFO/ERR asymmetry is evidence from Claude's v1.42.0 probe. |
| Medium · Browser and pipeline | The fixture server owns both page and operation. An opt-in Chromium project uses the existing Playwright installation, outside the shell test discovery and shared QA URL. CI and OM reuse check:api after the Go gate. The TS declarations stay type-checked and receive only path-scoped formatter/linter exclusions. [Current harness](../../../playwright.config.ts) |
| Low · YAML scalar | The enum uses the string explicit-null. Assert the exact JSON string and absence of countValue. |
| Low · Schema engine | 3.1 requests 2020 validation; the visitor can fall back. The nested Label reference and failing empty label verify the observable constraint on the resolved graph. [Visitor selection](https://github.com/getkin/kin-openapi/blob/v0.152.0/openapi3/schema_jsonschema_validator.go) |
| Low · Drift | Clean Git worktrees and scoped diff/status replace custom snapshots. Scratch commits exercise both languages, obsolete and missing files; use a scratch 3.0.3 commit for its own regeneration check. |
| Low · Threshold and future comparisons | ERR and WARN block; compatible INFO passes. Exit 102 is an input/load failure. Compare against the PR base when available; the first public API contract owns release-baseline verification. [oasdiff policy](https://github.com/oasdiff/oasdiff/blob/v1.42.0/docs/BREAKING-CHANGES.md) · [Exit codes](https://github.com/oasdiff/oasdiff/blob/v1.42.0/docs/ERRORS.md) |

## Candidate for Claude re-review

Specification blob SHA-256 `52f4f5e65d31797c4ff1032331e8d73063f1ad17afbdec3906d0fb8031eda06b` (same bytes, SHA-1 `7244068eb95de8cc4499ed7210f179fe06f1d8d0`). Revision author: Codex, GPT-6 family, exact ID unavailable. Fresh-context reviewer selected by runner: `gpt-6.2-astra`. **Content verdict: pass, no material findings.** The reviewer checked scope cohesion, the streamed-size error chain, routing and numeric binding oracles. Claude's changes-requested verdict applies to the preceding blob. The revised spec remains In review for a new independent verdict. Source inspection and partial upstream probes do not establish which dialect will pass the pinned end-to-end experiment.

## Second Claude review and candidate for final review

On commit `d198829`, Claude Opus 5.5 (`claude-opus-5-5`) requested changes for M1 and M2. The owner accepted both. The review runner verified that commit's spec blob `52f4f5e65d31797c4ff1032331e8d73063f1ad17afbdec3906d0fb8031eda06b`. This is independent cross-family review evidence for that blob. The earlier nine findings and the tool-package decision were accepted in that review. [Full verdict and limits](https://github.com/zocimek/pudelkowo/pull/9#pullrequestreview-6199075232)

| Item | Disposition in the revised candidate |
|---|---|
| M1 · Null removal | Quality gate 2 and the Delta require an unfiltered same-dialect mutation removing only null support from optional count. Both the exit status and exact operation/property/rule are asserted. Missing detection fails that dialect's stage. In an isolated document-only check, oasdiff 1.42.0 with --fail-on WARN returned 1 and ERR request-property-became-not-nullable on POST /fixture/{probe}, count, for both 3.1.0 and 3.0.3. The implementation must repeat this on its actual fixture. |
| M2 · Unit evidence | The handwritten Go adapter, error mapping and count-state decisions enter #2's per-file unit gate, with observable success/error outcomes and canary checks. The two generated paths are documented mechanical exclusions. Separate HTTP and browser evidence cannot replace unit results. |
| N1 · Shared binder | Attribute the stage with the marker, reproduce on fallback, and record a shared failure when observed on both. The API maintainer owns a pin/option proposal and rerun. A change to the supported subset requires the owner's decision. |
| N2 · Size limit | Known and unknown lengths must both return 413 with zero application calls. The middleware error handler is an additional point to inspect the cause. |
| N3 · Exception | Verify the switch-specific blob pair, direction and finding against the raw report. A temporary native severity-specific ignore entry applies only to the reviewed PR-base comparison. The repeated WARN gate must pass and all experimental controls remain unfiltered. |
| N4 · Bootstrap | The implementation README will cover both installs, the pinned diff tool and existing browser preparation; the disposable Vite build stays outside production dist/. |
| N5 · Capability ownership | The archived Delta is a developer verification workflow. Publishing a production API capability remains the responsibility of its future feature. |
| N6 · Tool metadata | Specify private: true, Node 26.x, and npm dependency-updater discovery for both the root and /tools/openapi-typescript. |
| N7 · Review identity | The identified Anthropic review applies to the verified pre-edit blob. The revised candidate requires a new verdict. |

Candidate author: Codex (GPT-6 family, exact ID unavailable). Spec blob (Git SHA-256): `342333df10870269eb1a50ea2af3a8f61ccc7b3549da9b70c28850e8c3ef4b57`. Status: In review. The null-removal probe exercised only oasdiff. End-to-end dialect selection and implementation evidence remain open.

Fresh-context content reviewer selected by runner: `gpt-6.1-sol`. Verdict: **proceed, no material findings** on the candidate above (same bytes, SHA-1 `165edbe42624f8811b02dbb3ffbcfcb4c041c830`). Review covered scope, null-removal controls, unit-gate boundaries and regression risks. Final independent sign-off on this revision remains pending.

## Additional Claude review and owner decision A

The [additional Claude Opus 5.5 review](https://github.com/zocimek/pudelkowo/pull/9#pullrequestreview-6199091189) examined `d198829`, before the unit gate and third oasdiff control landed in `1d0a21d`. Its Go 1.26.10 probe used an equivalent nullable integer struct. It observed validation success and bind failure for both spellings in both dialects. The full generated-server run on #2’s pinned compiler is still due.

- **Integer representation.** The owner chose A. Each raw 7.0/7e0 case must reach the post-validation marker, return safe 400 invalid_request and leave application calls at zero. This characterizes a shared binder limitation. That observed outcome does not select a dialect, trigger fallback or authorize a public API limitation. Canonical 7 still succeeds. No custom type or decoder is proposed.
- **Additional properties.** Omit the keyword in both request schemas. The raw Count case must still validate and yield absent. Omission keeps the pinned generators on their ordinary model paths and preserves TS excess-property checking on fresh literals. Explicit true would generate an extra Go map/custom unmarshaler and a TS index signature.
- **Prior dispositions.** The existing per-file unit gate includes the handwritten validation marker. The reviewed one-PR compatibility exception now names the native ignore flags. The mandatory unfiltered same-dialect null-removal control and the developer-only capability from the preceding revision remain in force. The additional review's suggestion to make that control optional was not adopted.

**Final focused verdict: approve.** Reviewer: Claude Opus 5.5 (`claude-opus-5-5`, Anthropic). Author: Codex (GPT-6 family). The runner byte-compared the review copy with the candidate specification and verified its Git SHA-256 blob `6ee00ab84933d5e75d6d66beafeac1cbbc8cb52163b80170d53c956eee2c15c0`. No material findings on the requested scope. The historical 400 disposition above is marked superseded. When recording the characterization in the implementation handoff, attach the already required decoder build settings to each numeric observation. The verdict covers design only; the Go 1.27.4 generated-server results and dialect decision remain pending.
