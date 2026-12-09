# Capability: openapi-contract-verification

Contributors can reproduce the cross-language checks for the [interop fixture](../../../contracts/fixtures/interop/openapi.yaml) and [individual access v1](../../../contracts/individual-access/v1/openapi.yaml). Follow the [checkout setup and commands](../../../README.md#verify-the-openapi-contracts).

## Requirement: Reproducible cross-language contract decision

Contributors SHALL be able to establish which dialect satisfies the agreed HTTP semantics and detect incompatible edits independently of generated-code drift.

### Scenario: Verify a candidate before publishing

- WHEN the pinned tools consume both contracts and the fixture clients and individual-access probe send the specified wire cases
- THEN the gate reports lint, generation and drift, compatibility, compilation, HTTP and Chromium outcomes, including typed success and safe typed failure.

### Scenario: Detect incompatible edits independently

- WHEN generated output is stale, an optional input becomes required, count loses null support within the tested dialect, or an optional request property is added
- THEN the drift check identifies stale output, oasdiff blocks both incompatible edits independently on `count` and `POST /fixture/{probe}`, and the compatible comparison passes.

### Scenario: Recover from a failed 3.1 capability

- WHEN a required check reproducibly fails on 3.1.0 with valid input and the selected pins
- THEN run the full suite on a scratch commit containing the semantically equivalent 3.0.3 fixture and regenerated outputs. Select a passing dialect or block publication if both fail.

## Coverage and decision

The [Go coverage configuration](../../../backend/.testcoverage.yml) excludes the generated Go bindings for both contracts. The root TypeScript compiler checks both generated TypeScript sources. The API gate checks both sets of bindings for drift. The HTTP and browser checks supply integration evidence separately from per-file unit coverage.

The interop fixture uses 3.1.0. Repeat its dialect checks when changing the toolchain. Individual access v1 encodes the context version as a decimal string and follows the [v1 compatibility criteria](../../../BACKWARD_COMPATIBILITY.md). The [dialect decision checkpoint](../../runs/2026-12-08-e06-s03/checkpoint-api-3.2-decision.md) records the historical interop findings.
