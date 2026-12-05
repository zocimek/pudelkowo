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
| High · Validator and decoder disagree | Send literal 7.0/7e0, bounded and oversized integers, duplicate names and case variants. Assert the decoded state, handler entry and validation stage. A safe binder 400 for a mathematically valid seven is a failed interoperability check. Freeze decoder selection and record build settings. [Generated strict binder](https://github.com/oapi-codegen/oapi-codegen/blob/v2.9.0/pkg/codegen/templates/strict/strict-echo.tmpl) · [Runtime field matching](https://github.com/oapi-codegen/runtime/blob/v1.9.1/bindjson.go) |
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
