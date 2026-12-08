# Capability: openapi-contract-verification

Contributors can reproduce the cross-language compatibility decision for the [OpenAPI interoperability fixture](../../../contracts/fixtures/interop/openapi.yaml) using the [checkout setup and commands](../../../README.md#verify-the-openapi-fixture).

## Requirement: Reproducible cross-language contract decision

Contributors SHALL be able to establish which dialect satisfies the agreed HTTP semantics and detect incompatible edits independently of generated-code drift.

### Scenario: Verify a candidate before publishing

- WHEN the pinned tools consume the single fixture and actual clients send the specified wire cases
- THEN the gate reports lint, generation and drift, compatibility, compilation, HTTP and Chromium outcomes, including typed success and safe typed failure.

### Scenario: Detect incompatible edits independently

- WHEN generated output is stale, an optional input becomes required, count loses null support within the tested dialect, or an optional request property is added
- THEN the drift check identifies stale output, oasdiff blocks both incompatible edits independently on `count` and `POST /fixture/{probe}`, and the compatible comparison passes.

### Scenario: Recover from a failed 3.1 capability

- WHEN a required check reproducibly fails on 3.1.0 with valid input and the selected pins
- THEN run the full suite on a scratch commit containing the semantically equivalent 3.0.3 fixture and regenerated outputs. Select a passing dialect or block publication if both fail.

## Coverage and decision

`npm run check:go` measures per-file unit coverage of the handwritten fixture code. The [coverage configuration](../../../backend/.testcoverage.yml) records the generated Go files in `backend/internal/contractfixture/generated/` from `npm run generate:api:go` and the generated TypeScript in `tests/fixtures/openapi/generated/` from `npm run generate:api:ts`. Both output trees are compiled and checked for drift. The HTTP and browser runs supply integration evidence independently of unit coverage.

The fixture uses 3.1.0. Repeat the verification when changing the toolchain. The first public API contract must revisit numeric spelling and decide its compatibility policy before publication. See the [decision checkpoint](../../runs/2026-12-08-e06-s03/checkpoint-api-3.2-decision.md) and [reviewed execution specification](../2026-12-05-openapi-toolchain-interoperability.md).
