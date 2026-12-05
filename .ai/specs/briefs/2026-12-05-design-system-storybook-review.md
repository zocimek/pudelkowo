# Design system and Storybook specification review

Reviewed [stage 0 plan](../2026-12-05-design-system-storybook.md), Git blob `5ce8043a2c008b339625be60d3f30a88e755dd79641c0c7e926a31f95542ebf2`. Author: Codex (GPT-6 family, exact model ID unavailable). Fresh-context reviewer selected by the runner: `gpt-6.1-sol`.

**Content verdict.** Approve the stage 0 proposal. The reviewer traced the catalog to the shell, tests, CI and approved design and product contracts. On the first revision the reviewer requested clarification of the partially superseded stack reference. The revised opening limits the dependency to frontend and static-hosting conventions and links the successor. The reviewer approved the revised blob with no outstanding findings.

The author checked npm manifests and strict peer resolution on copies of the root manifest and lock. The reviewer did not independently verify the registry data. Runtime and CI checks belong to stage 1. The author verified the 35 local links in the plan, including targeted fragments, and the 38-story estimate.

**Implementation gate.** Owner approval and formal distinct-model evidence remain pending under the [specification review rule](../../../SDLC.md#specification-review). The exact author model ID is unavailable. Use this spec handoff for the decision and review record.

## Lesson 6 revision on PR #12

The owner accepted the technical direction, directories, component inventory and approximate 38-story scope. Final owner acceptance of the revised specification is pending.

Reviewed file: [Stage 0 plan](../2026-12-05-design-system-storybook.md). Final Git blob: `c3447c8527dc3ef93da4369890fbfbcee3d72cb810b00d815845e598c1ae2446`. Revision author: `gpt-6.2-astra`. Fresh-context reviewer: `gpt-6.2-sol`. Each identity was verified against its own active session's turn_context.model metadata. This resolves the distinct-model gate for this revision.

The reviewer requested changes on blob `df1e013721e7912e7bc39d429a3406af66a4482c12c9cc8822529183f9f2e22a`. A story index cannot identify an omitted interaction-state scan. The specification now requires independent expected checkpoint metadata, a per-theme comparison against completed scans and a missing-scan negative control. The reviewer also identified an empty-catalog risk in the tooling smoke test. Stage 1a now uses the first of the four budgeted foundation specimens.

**Final verdict.** The reviewer rechecked the final blob and approved with both findings resolved. The six-pin strict-peer dry run including Docs passed. Local application checks, production build and all six browser tests passed. Catalog runtime, both-theme gates and the independent screen exercise are future implementation acceptance tests.

## Opus review and owner dispositions

[Claude Opus 5.5 review of PR #12](https://github.com/zocimek/pudelkowo/pull/12#pullrequestreview-6202747548) requested changes on blob `c3447c8527dc3ef93da4369890fbfbcee3d72cb810b00d815845e598c1ae2446`. The owner accepted both P1s and all eight P2s and assigned the eight P3s to future batches. Numbers follow the source review order. The table records specification decisions and the stage at which implementation must demonstrate them.

| # | Priority | Disposition | Acceptance stage |
| ---: | --- | --- | --- |
| 1 | P1 | Full reference for every base/product component and layout pattern. Explain N/A fields and any omitted pattern Playground. | Each batch, 2–4 |
| 2 | P1 | Freeze a novel composition and required decisions. A second reviewer checks every citation and relabels unsupported choices GUESS. | 5 |
| 3 | P2 | Direct axe-core, explicit state scans, typed results and an independent expected checkpoint list. Prove missing-scan and dark-only failure detection. | 1a |
| 4 | P2 | WCAG 2.2 AA and product-specific contrast, hit rectangle and motion assertions. Resolve incomplete results and separate AT evidence from learner research. | 1a mechanism, 1b–5 on shipped specimens |
| 5 | P2 | Full authored-source guard, structural allowlist, scoped justified exceptions, shrinking path/declaration baseline and rejection of dynamic utility construction. | 1b, closure in 5 |
| 6 | P2 | Use approved raw space stops for component interiors and document each use in anatomy. | 1b onward |
| 7 | P2 | TS7 uses react-docgen with exhaustive typed argTypes for supported native props and callbacks. Prove a missing inherited prop fails. | 1a, each component batch |
| 8 | P2 | Apply seven-day age policy, compare eligible stable lines and audit the full candidate lock. High/critical blocks rollout. Lower-level exceptions need rationale and approval. | 1a |
| 9 | P2 | Keep three editable rows in the focus test. Step must be reachable within two Tabs from the last header language control, crossing zero editor stops. | 3 anatomy, 4 journey |
| 10 | P2 | Pure PL/EN formatter derives effects from adjacent runtime snapshots with independent expected strings and 100% per-file coverage. | 3 |
| 11 | P3 | Isolate fixture-only Tailwind CSS from the explicit production source list. | 1a |
| 12 | P3 | Restrict production imports and verify a catalog fixture sentinel is absent from the app build. | 1a |
| 13 | P3 | Automate nested-path checks for fonts, requests, errors, old routes and storage failure. | 1b |
| 14 | P3 | Assign checks to verify and storybook jobs and add a separate browser-dependent OM command. Branch protection remains a repository setting. | 1a–b |
| 15 | P3 | Deliver local Lucide icons for named controls under the accepted icon role with notices. | 1b–2 |
| 16 | P3 | Add the catalog SHALL requirement. Preserve decorative hidden letters, restyle them and characterize protected routes and locale behavior. | 2 and 5 |
| 17 | P3 | Record the whitespace-perception question for the owner and test the exact-output example with AT. | 3 and 5 |
| 18 | P3 | Define tooling exclusions, telemetry, docs links, contributor routing and minimum manual AT matrix. | 1a tooling, 4 AT, 5 routing |

**Independent re-review.** Author `gpt-6.2-astra` and fresh-context reviewer `gpt-6.2-sol` verified their identities from current turn metadata. On blob `03beac38044515056e66397184a70e44234c52ae4976ff8f81073d7115140d1e` the reviewer identified a sequencing defect: the 1a proof depended on theme roles scheduled for 1b. Stage 1a now establishes the minimum approved roles in the shared stylesheet and exercises initial, invalid and recovered states and the omitted native prop on its retained foundation specimen.

**Verdict on final spec blob** `c5b9d0931c4cb41f77fa7921ff313a9bd02aeb557dda08ed2ba79d905e26fadf`: approve, no remaining material findings. Review covered the B/P and token contracts, runtime traces, shell, CSS, compatibility, CI and OM configuration. Local validation passed: 20 unit tests at 100% in all four metrics, one integration test, production build and six Playwright cases across three engines. All 44 repository links in the two documents resolved. The candidate selection, Storybook runtime proofs, AT and learner observations remain future work. Owner acceptance and stage 1 authorization are pending.
