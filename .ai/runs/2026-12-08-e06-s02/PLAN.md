# E06-S02 implementation plan

Issue: https://github.com/zocimek/pudelkowo/issues/3
Source doc: [Execution specification](../../specs/2026-12-05-postgresql-upgrade-and-recovery.md)
Branch: feat/e06-s02-postgresql
Base: 8e2d783962a545cf10ed2f4368b52d171c086a32afe66a0a19af476c2b2313ac

The Product Owner approved the full issue #3 implementation plan and execution spec Git SHA-256 4351c4454ddba2fc3ddb7b5013c586a21da93607087d17df7787966b2e0f7531. For issues #3 and #4 only, the owner accepts the existing independent Opus review of Foundations Git SHA-256 9d2648659389476d5191edb9d5b769417052304040e510bac186727819eddec2 despite the unknown exact historical author model ID. Material specification changes require review of the new blob and a new owner decision. Merge requires separate explicit approval naming this PR and its current HEAD.

| Phase | Step | Acceptance evidence | Exec | Status | Commit |
|---|---|---|---|---|---|
| Baseline | DB-1.1 | Pin Goose/sqlc, validate and apply the production stream to fresh PostgreSQL 18.7 and read the expected value with generated SQL. | dispatch | done | fb764cd4 |
| Review | DB-1.1-review-fix | Verify accepted phase review findings. | dispatch | done | 3c07c9ac |
| Operator | DB-2.1 | Prove separate roles and one-session serialization through exact-prefix pre/post checks, no-op, gaps and stale-runner races. | dispatch | done | f1289da5 |
| Operator | DB-2.2 | Prove transactional failure recovery, identical retry, holder loss and half-open detection within the deadline. | dispatch | done | b5787678 |
| Operator | DB-2.3 | Initialize owned environments and rehearse persisted branch divergence and both documented recovery paths with a protected second checkout. | dispatch | done | bac05df7 |
| Operator | DB-2.3-test-fix | Inject a migration refusal against the reused QA build and verify cleanup. | dispatch | done | 5e75d900 |
| Review | DB-2.3-review-fix | Verify accepted phase review findings. | dispatch | done | e49433dd |
| Readiness | DB-3.1 | Freeze connectivity-only readiness, recovery and draining on unchanged service code. | dispatch | done | e76a8e63 |
| Readiness | DB-3.2 | Verify generation/floor and permissions with the real application process, including recovery without restart. | dispatch | done | fac14c4e |
| Release | DB-4.1 | Verify the A/B/C matrix, transition binary at B and C, both reversible cycles and refusal of irreversible Down. | dispatch | done | b0f3dcee |
| Release | DB-4.2 | Restore pre-upgrade data, privileges, old reader and readiness on an isolated cluster. Exercise failed and unsafe targets. | dispatch | done | e99f8fa6 |
| Review | DB-4.2-review-fix | Verify accepted phase review findings. | dispatch | done | 3405b6ee |
| Delivery | DB-5.1 | Prove trusted-baseline immutability and generator controls, integrate CI/OM, verify documentation and apply both capability Deltas. | dispatch | done | 5a07b53e |
| Review | DB-5.1-review-fix | Verify accepted phase review findings. | dispatch | done | f6b12e41 |
| Review | DB-5.1-doc-fix | Standalone shallow-clone directions match the verified CI preparation. | dispatch | done | 7f788272 |

Astra verifies each integrated commit. Claude Opus reviews each completed phase. Refresh affected gates and review after integration with main. The linked execution specification defines the full test matrix.
