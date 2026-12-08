# E06-S01 full-stack development baseline

Issue: https://github.com/zocimek/pudelkowo/issues/2
Source doc: [Execution baseline](../../specs/2026-12-04-full-stack-development-baseline.md)
Branch: review/e06-s01-phase-1

## Tasks

| Phase | Step | Title | Exec | Status | Commit |
|---|---|---|---|---|---|
| Guest | 1.1 | Freeze both production guest journeys under the exact deployment prefix | dispatch | done | e9b7ea0 |
| Service | 2.1 | Wire typed settings, lifecycle, pool and HTTP probes through explicit constructors | dispatch | done | 1dcfbdd |
| Service | 2.2 | Pin the development database and verify outage, recovery and shutdown | dispatch | done | ec7ea66 |
| Service | 2.2-review-fix | Verify refusal and shutdown evidence and report bind conflicts | dispatch | done | 52266fa |
| Verification | 3.1 | Enforce pinned Go checks, unit coverage and separate Docker CI | dispatch | done | 5e92747 |
| Verification | 3.2 | Integrate checkout-owned startup, reuse, partial failure and teardown with native QA | dispatch | done | d7181f5 |
| Verification | 3.2-review-fix | Resolve lifecycle findings and verify cleanup failures | dispatch | done | 7bbf5c0 |
| Rehearsal | 4.1 | Document the supported workflow and rehearse it from a second clean worktree | dispatch | done | 5ff2752 |
| Archive | 5.1 | Apply the verified development-environment Delta and complete final acceptance | dispatch | done | 4d6d74a |

## Acceptance and dependencies

1. On unchanged main establish the three frontend gates. Extend existing production deployment assertions. With no API, use Chromium, Firefox and WebKit on /pudelkowo/#/exercise/mineral-label. Check PL and EN headings and html.lang, Progress, Back and reload, both persisted and denied storage, and a real loaded asset with 200 under the prefix and 404 at root. This freezes compatibility before service dependencies land.
2. After 1.1, add one backend module and a loopback-only Compose recipe with a persistent developer volume. Verify Go 1.27.4, Echo v5.4.7 and PostgreSQL 18.7, including the multi-architecture digest. Verify invalid settings, safe diagnostics, unavailable database at startup, 200 liveness, bounded 503 readiness, recovery without restart and a draining in-flight probe. Use stable container addressing, both refusal and timeout, and the execution spec's timing bounds.
3. Steps 3.1 and 3.2 consume the working service. Preserve check, test:e2e and test:storybook in order. Append check:go for formatting, vet, pinned lint, unit, native race and vulnerability checks. Keep PostgreSQL process tests in a separate CI job. Verify per-file enforcement with a missed-block negative control, missing profile and omitted file. Report exact measurable metrics and unsupported metrics with observable error, boundary and recovery tests. Exercise one QA descriptor per checkout, loopback and credential references, repeated startup, port collision, missing Docker and cleanup protecting developer data.
4. After both verification tasks, follow only README in a second clean worktree. Check both probes and the web URL, interrupt and restore connectivity, stop the second stack, then independently verify the first descriptor, service and developer sentinel. Record commands, versions, observed results and rollback rehearsal. Update the static-only assumptions in contributor guidance.
5. After the Delta scenarios pass, archive only full-stack-development-environment. On the integrated head run all three existing OM commands plus check:go, build and the separate container suite. Verify CI, browser evidence and owner QA status. Schema-aware readiness and migrations belong to #3. Typed API interoperability belongs to #4. Authentication belongs to #31.

## Execution and owner checks

Each Sol works in a fresh context with a base SHA, owned paths and an observable exit condition. The conductor checks each diff, reproduces relevant typecheck, lint, test and build evidence and repeats checks after integration. At each phase boundary record the tested commit, independent Opus verdict and resolution against CODE_REVIEW.md. Append the next step and validation outcome in the tracker. Use the native QA provider for PR evidence and honor the macOS launch approval.

Owner approval of the reviewed blobs and this plan gates all implementation. Offer the guest smoke journey at phase 1; automated compatibility evidence and the phase review gate service integration, while owner UX feedback can arrive in parallel. At phase 4 offer the clean-checkout recipe to the owner; the conductor independently performs the full mandatory rehearsal. Neither voluntary observation gates unrelated engineering. For final human QA on the integrated head, supply checkout/URL, both guest journeys and QA startup/stop with a retained sentinel. Track an exact-head verdict for the merge decision; a failed check gates the affected behavior and readiness. Any head change requires refreshing evidence as applicable. Merge requires explicit authorization naming the PR and current head.

Step 1.1 selects only the two guest deployment cases for the expanded browser matrix. Retain the app licence and catalog checks while serving the exact guest prefix. Obtain matched asset HTTP results for each engine.

2.1 verification: gofmt, vet, race unit tests, Go build, module verification, frontend check and build passed. Native statement counts were 15/15 in health.go, 55/55 in run.go and 33/33 in settings.go. Next integrate the process fixture and review both tasks as phase 2.

2.2 verification: three native Docker rehearsals plus an independent integrated Testcontainers run passed. Vet with the integration tag, unit race, Go build, frontend check and build passed. Next reconcile the phase 2 Opus verdict.

3.1 verification: the conductor reran frontend check/build, check:go and the separate PostgreSQL process command on 5e92747. All passed. Exact negative controls and measurement scope are recorded in [the coverage checkpoint](checkpoint-3.1-checks.md). Next integrate the owned QA lifecycle and verify the four OM commands in order.

3.2 verification: integrated the lifecycle regression in the separate Docker job at 2edb66c. The four OM commands passed in order, followed by the checkout-owned lifecycle suite. Both the hard-killed supervisor test and malformed descriptor recovery passed. Next reconcile the phase 3 review before the independent README rehearsal.

Phase 3 passed incremental Opus review on 7bbf5c0. Checkpoint 675e9bf records the completed validation. Phase 4.1 is in progress.

4.1 documentation landed at 4301bfc. The independent clean operator is following that README beside the first checkout. Phase 3 minor refinements integrated at 3f69e99 and passed full lifecycle, check and build.

4.1 completed with a clean operator rehearsal, source rollback and independent Opus approval. 5.1 archived the two verified requirements at 4d6d74a. Documentation follow-ups fe7c500 and 96ecdf9 clarified credential recovery and all five public API settings. Final integrated gates, re-review and owner QA are tracked on PR #57.

Integrated review follow-up 5837390 extends the Go static gate to tagged process fixtures. Sol verified the changed gate and Docker test; the conductor verifies the complete release candidate. See [final acceptance](final-gate-checks.md) and PR #57 for the exact-head outcome.
