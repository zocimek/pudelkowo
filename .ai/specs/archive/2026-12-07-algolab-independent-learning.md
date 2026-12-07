# AlgoLab independent learning — requirements revision for owner review

Extends: .ai/specs/2026-12-07-educational-core-materials-and-library.md

Withdrawn as an execution scope by the owner on 2026-12-07. The [first focused specification](../2026-12-07-accounts-profiles-application-shell.md) takes up account access. The inventory below records the earlier proposal.

## TLDR

AlgoLab is the owner's working product name. A primary-school learner should be able to start, understand an effect and return independently. The same material can support optional help and later serve older learners. This is the interactive discovery skeleton. Public identifiers, material releases and implementation remain separate decisions.

## Open Questions

1. Should an Academy mission be a recommended visit to one existing activity or scenario, or an independently authored group with its own completion rule? This determines what can be resumed and counted.
2. What earns the first private milestone: completing a mission, or demonstrating a skill on a fresh example? The latter needs reviewed evidence of skill transfer. Neither changes a practice score.
3. For the first collection, which primary-school learners should be able to read and complete the first activity independently? A grade band and an example of a suitable task would guide text and hint review without collecting a birth date.
4. Should a shared browser offer one guest workspace with an explicit local-device boundary, or separately selectable local guests before anyone signs in? Family profile isolation applies once authenticated. Offline guest separation has a different data-loss and privacy surface.
5. Approve grouping the independently deliverable journeys below under one specification PR, with separate Deltas where different consumers or release gates apply?

## Evidence and current behavior

- The [parent's retrospective](../research/interviews/family-contest-practice.md) and [concept](../../../docs/product-concept.md) concern the same family. Paper explanations, existing contest exercises and difficulty translating a method into Assembly are reported experience. No learner interview, independent task success or measured learning gain follows from that account.
- The [brief](../product-brief.md) already supports optional individual and family accounts, guest use, original exercises, free scenario order and individual timed practice. D02 superseded D01, R06 superseded R03, and N02 superseded N01. Retain the old rows. Preserve D03–D07 and R07/R08. Scope corrections need an owner-backed entry and a link from each affected contract.
- The concept still describes ages 4–8, creator delivery and server sync exclusions. Reconcile those passages with the owner's primary-school collection, D04 and the brief's Later creator. Distinguish the observed joint activity from the default learner journey. The owner's visual preferences are design inputs for the next gate.
- On main the [router](../../../src/routes.ts) opens the Playground by default. [SectionScreen](../../../src/screens/SectionScreen.tsx) and the [design guide](../../../docs/design-system.md) supply a shell and representative patterns. A named resume flow, account service, course hierarchy and rewarded learning are not established by that shell.
- [Draft PR 52](https://github.com/zocimek/pudelkowo/pull/52), reviewed as evidence at 485d80ac, supplies a [map](https://github.com/zocimek/pudelkowo/blob/485d80ac/prototypes/educational-core/screen-map.md), [journey simulation](https://github.com/zocimek/pudelkowo/blob/485d80ac/prototypes/educational-core/journey.tsx) and [workshop](https://github.com/zocimek/pudelkowo/blob/485d80ac/prototypes/educational-core/Workbench.tsx). Its 15 screens, 68 named states and nine flows include facilitated trials and preset family services. The owner revised prototype D3/D4. The reported technical walks demonstrate interactions at their recorded heads. Layout preference, comprehension without prompting, the value of badges and A06 cross-device demand need observation. Q01/Q04/Q07 stay open.
- D1's parent cue belongs in the observation protocol. D2's rotated layouts remain experimental. D3's editable bounded simulation informs the Lab interaction, and D4's first action and named return inform entry. D5's trial scoring and D6's separate work and submission histories inform training and progress. These prototype IDs are scoped separately from discovery decisions D01–D07.

## Candidate requirement and specification map

| Learner journey | Backlog and prototype anchors | Proposed observable scope and failure case |
| --- | --- | --- |
| First visit, younger learner, optional help | E08-S01/S03/S05/S08/S09, s01–s04/s06/s07 | Start without a form. Observe one concrete change, predict the next, request a hint or retry. A helper can discuss the same example without credentials. A hint alone leaves work unfinished. An unavailable link leads back to the library. |
| Older learner, Academy and library | E08-S01–S03/S05/S09, E10-S03, s01/s02/s06/s07 | Choose a recommended path or enter a harder activity directly. Preserve standalone prompts, reusable scenario context, stable material ID/revision and free return under R05. Test an additional level without changing existing links, completions or exercise bodies. High-school content stays outside the first collection. |
| Assembly Lab, guide and tests | E08-S04–S07 and S04-T01, s05/s08 | Edit an operand, step once, name the changed box and next instruction. Trace a failed case from fresh input, repair, invalidate stale results and recheck. Keep keyboard alternatives, precise diagnostics and exact output. R04/Q02 and the worker contract govern semantics. |
| Return and private recognition | E08-S08, E09-S04, E10-S02, s06/s09 | Resume the named draft at its activity. Distinguish started, completed, milestone and submission state. A failed save offers recovery. Define milestone evidence and repeat behavior before awarding it. Preserve B08 and N04. |
| Individual access and optional family | E09-S02/S03/S07/S09, s10/s11/s15 | Show guest exit, policy-eligible individual with own profile, optional family creation, profile addition/selection/switching and safe exit. Cover interrupted recovery, inaccessible profile and unsent change. s10's adult demo omits individual entry and recovery, s11's preset picker omits creation. Defer real authorization, consent and recovery outcomes to Q05 and lifecycle decisions to Q06. |
| Transfer and second device | E09-S04–S07, s09/s11–s13/s15 | Select source records and destination, retain guest originals until durable acknowledgement, retry only outstanding work. Compare two conflicting drafts. A delayed response after a profile switch must never disclose or write another learner's work. Q07 concerns need. |
| Practice and result history | E10-S01/S02, E09-S08, s03/s09/s14 | Attempt a private timed set, finish or expire, return to its frozen history. Keep submitted answers distinct from unsent edits and local/pending/confirmed/validation-error distinct from correctness. Recognition needs its own rule. |

**Proposed delivery grouping.** Use this skeleton for Academy, mission navigation and independent entry. Extend the existing guest materials spec only where a new consumer needs a contract. Group the Lab and its diagnostic/test journey, account access and profiles, cross-device continuity, and private practice/history by outcome. Place local resume with E08-S08, scoped continuity with E09 and confirmed outcomes with the existing validation owner. Decide the milestone's owner after question 2. Maintain a single spec revision PR and retain all current story IDs. Distinct outcomes can be reviewed and released on their existing gates.

| Existing specification or archived capability | Disposition | Reason |
| --- | --- | --- |
| 2026-12-04-expanded-learning-platform | Revise affected scope through a successor | Reconcile proposed creator, audience, collection size and chapter targets with D02–D04, #41 and guided but open entry. Preserve already superseded sections. |
| 2026-12-07-educational-core-materials-and-library | Extend | Reference existing exercises/scenarios from the Academy. Keep validator, revision identity, direct links and numeric/exact checking. Reload continuity belongs to #28. |
| 2026-12-04-full-stack-foundations | Unchanged | Already owns service boundaries and identifies the owners of scoped validation, catalog continuity and isolated execution. Refine consumer journeys in execution specs. |
| 2026-12-04-technology-stack | Unchanged | Existing partial supersession and shell/runtime constraints still apply. |
| 2026-12-04-full-stack-development-baseline | Unchanged | Contributor environment is independent of these journeys. |
| 2026-12-05-go-wasm-runtime-experiment | Unchanged | Prototype simulation supplies no runtime decision or conformance evidence. |
| 2026-12-05-openapi-toolchain-interoperability | Unchanged | No wire or generator change. |
| 2026-12-05-postgresql-upgrade-and-recovery | Unchanged | No storage-engine or recovery change. |
| 2026-12-05-design-system-storybook | Extend in Phase C after reference approval | Existing shared Learning and Lab patterns need epic screens, state maps and instructions for composing them. Revisit only owner-selected visual decisions. |
| implemented/2026-12-04-engineering-standards | Unchanged | Coverage, accessibility, localization and validation remain applicable. |
| capabilities/design-system-catalog | Unchanged in discovery | Shipped capability. Archive a native Delta when a future implementation delivers it. |

No whole-spec replacement proposed. The six records in specs/briefs are prior reviews. Research and decisions retain their provenance. After owner disposition, update the brief, affected concept passages and backlog, including acceptance and dependencies on the original story IDs. Record new decisions with supersession links only where the prior rule changes. Q03 still gates distribution. Q05/Q06 need their designated owners and review. For each completed spec run the SDLC distinct-model review on its blob, resolve findings, then grill the remaining choices with the owner before acceptance.
