# E06-S03 implementation plan

Issue: https://github.com/zocimek/pudelkowo/issues/4
Source doc: [Execution specification](../../specs/2026-12-05-openapi-toolchain-interoperability.md)
Branch: feat/e06-s03-openapi
Base: 8e2d783962a545cf10ed2f4368b52d171c086a32afe66a0a19af476c2b2313ac

The Product Owner approved the full issue #4 implementation plan and execution spec Git SHA-256 6ee00ab84933d5e75d6d66beafeac1cbbc8cb52163b80170d53c956eee2c15c0. For issues #3 and #4 only, the owner accepts the existing independent Opus review of Foundations Git SHA-256 9d2648659389476d5191edb9d5b769417052304040e510bac186727819eddec2 despite the unknown exact historical author model ID. Material specification changes require review of the new blob and a new owner decision. Merge requires separate explicit approval naming this PR and its current HEAD.

| Phase | Step | Acceptance evidence | Exec | Status | Commit |
|---|---|---|---|---|---|
| Toolchain | API-1.1 | Establish one 3.1.0 fixture and verify exact pins, effective Go decoder, both npm installs, dependency discovery, audits and lint. | dispatch | done | f02e7628 |
| Toolchain | API-1.2 | Generate Go and TS, compile strict server and typed consumer, exercise omission/null/zero/value over HTTP and verify fixture isolation. | dispatch | done | 3226ec9b |
| Review | API-1.2-review-fix | Verify accepted phase review findings. | dispatch | done | 7ba27200 |
| Transport | API-2.1 | Run the raw wire matrix, marker and decision A on actual bindings with decoder build evidence. | dispatch | done | 52e7140c |
| Transport | API-2.2 | Verify RFC 9457, routing, framing limits, invocation counts, typed error path and browser credentials. | dispatch | done | 5d183064 |
| Decision | API-3.1 | Detect drift in both generated trees and run all three unfiltered same-dialect compatibility controls independently. | dispatch | done | 233a28fc |
| Decision | API-3.2 | Record the measured dialect decision or publication block, exercise fallback procedure and archive the contributor capability. Verify README and SDLC document clean install order, install:api:tools, test:api:http, and audit:dependencies for both lockfiles. | dispatch | done | 7ef1adba |
| Review | API-3.2-review-fix | Verify accepted phase review findings. | dispatch | done | cab42a2d |
| Review | API-3.2-review-fix-review-fix | Verify accepted phase review findings. | dispatch | done | 97a3d081 |

Astra verifies each integrated commit. Claude Opus reviews each completed phase. Refresh affected gates and review after integration with main. The linked execution specification defines the full test matrix.
