# AlgoLab — product brief

- Date: 2026-12-04
- Mode: own · Owner: Product Owner · Full refresh with independent skeptical review
- Evidence basis: one parent's retrospective account of practice with their daughter. The concept draws on the same family. Mockups demonstrate interactions. Public benchmarks document alternatives. Independent learner demand and educational effects remain unmeasured.
- Baseline discovery coverage (2026-12-04): 32 claims — 26 sourced (interview 3, data 0, document 21, product 1, benchmark 1), 0 synthetic, 6 assumed; 5 entries on the collection plan
- Synthetic hypotheses outside Coverage: 0
- Definition of Ready: Product Owner approved the direction, scope and preparation of a bounded core backlog. Engineering Foundations is the first planning batch under D06. Each story and public release has a separate readiness decision.
- Sources: [Interview](research/interviews/family-contest-practice.md), [owner decision](research/decisions/D02-build-and-validate.md), [research index](research/README.md).

## Decision summary

[D08](research/decisions/D08-independent-learning-and-feature-sequence.md) sets the working name, independent learner audience and order of the next feature specifications.

Build a public learning platform covering mathematical understanding, algorithmic thinking and educational Assembly. D02 supersedes D01. D03 clarifies how learners can approach the same subject through a standalone exercise or a shared problem scenario. Develop the core and observe learning in parallel. The parent account grounds an initial learner problem. D04 adds optional accounts and cross-device continuity. D05 establishes the backend foundation. Cross-device demand is the owner's hypothesis; the parent interview describes learning with existing tasks.

## Vision

A learner can enter at the point where they need help: understand a mathematical relationship, derive a general method, or express and test it in Assembly. [DOCUMENT] [D02](research/decisions/D02-build-and-validate.md)

Learners can continue locally as guests or choose a private learning profile to resume work across devices. [DOCUMENT] [D04](research/decisions/D04-optional-accounts-and-sync.md)

## Target group and stakeholders

- Initial collection: Polish-speaking primary-school learners studying mathematics, logic, algorithms and programming independently. A parent can help at the learner’s request. Older learners can work independently and use their own account when eligible. Preserve room for secondary-school material in future collections. The Product Owner chose this audience and decides scope. [DOCUMENT] [D02](research/decisions/D02-build-and-validate.md) · [D08](research/decisions/D08-independent-learning-and-feature-sequence.md)
- Observed setting: one parent helping their daughter with existing InstaLogik exercises. [INTERVIEW] [Parent account](research/interviews/family-contest-practice.md)
- Access is free under R01. Teachers are potential stakeholders for later authoring research (A04).

## Problems, with evidence

The parent distinguished understanding the mathematics of a word problem, finding a general algorithm, and translating it into instructions. “Przejazdy taksówką” illustrates the task setting. The parent sometimes wrote steps on paper and had no need to author exercises in this situation. [INTERVIEW] [Parent account](research/interviews/family-contest-practice.md)

The parent described preparation sets that combined a shared problem, questions about its relationships and progressively harder programming tasks. [INTERVIEW] [Set structure recalled by the parent](research/interviews/family-contest-practice.md#structure-of-the-preparation-materials)

Frequency, the learner's own explanation and subsequent independent performance are unknown.

## Product and how it stands out

The repository has a bilingual shell and a separate [interactive mockup](../../prototypes/index.html) demonstrating execution and feedback. [PRODUCT] [Application overview](../../README.md#run-locally)

| reference | what it does well | where it falls short for our users | checked on | link |
|---|---|---|---|---|
| InstaLogik preparation materials | Supply authentic contest tasks | The family supplemented tasks with paper. Wider gaps are unknown. | 2026-12-04, repository review | [BENCHMARK] [Comparison and primary links](../../docs/product-concept.md#competitive-evidence-checked-2026-12-04) |

Prediction, replay and optional optimization have precedents in the comparison. The intended distinction is one accessible journey from reasoning about a problem to inspecting a compatible program. Preference for this combination remains untested.

## Goals and success criteria

Release a functioning platform under the active business rules. A guest can open a standalone exercise directly or choose an activity within a Polish problem scenario, complete a reasoning activity, step through a program, obtain a reproducible check result and return to locally saved progress. For practice contests, verify the time limit, score and final summary against a known set of attempts. For educational value, observe whether the learner explains the method and applies it to a fresh example independently. No baseline, effect threshold or measurement date has been established.

## Scope

**Now** — Product Owner's build scope under D02–D05, delivered in the batches below:

- Interpreter compatible with documented InstaLogik Assembly semantics, visual playground, step debugger, visible program state, automatic solution checking and language documentation.
- Library of original standalone exercises and problem scenarios. A scenario can introduce a common problem through rules, illustrations and worked examples. Its activities can ask learners to calculate an output, infer a missing input, explain a relationship, find a pattern, or generalize a method. Programming activities can offer warm-up, main and advanced variations. Authors can include hints and explanations where useful.
- Interactive academy with lessons, graduated hints and local progress. Initial activities include writing a program, predicting output, filling in instructions, and solving mathematical and algorithmic tasks without programming.
- Basic individual practice contests built from existing tasks, with a time limit, scoring and a results summary.

- Optional individual accounts (including minors subject to launch gates) and optional family accounts managing separate learning profiles. Authentication, recovery, preferences, export and account deletion. Persistent profile-owned progress, completed and unfinished exercises, programs, drafts, attempts, solution history and practice contest results. Selective guest transfer and cross-device synchronization.
- A documented API serves educational materials and authorized private data. The web client is its first consumer. Signed-in final submissions can receive independent backend validation.

**Later** — Additional exercise types, advanced optimization challenges, counterexample finding, richer interactive problem visualizations, program sharing, extended learning paths and an exercise creator. A native mobile client is a future option using the documented API. Prioritizing teacher authoring requires separate evidence.

**Not doing** — See N02–N04. D02 governs sequencing where the earlier [expanded scope](2026-12-04-expanded-learning-platform.md#delivery-backlog-and-release-gates) differs.

### Delivery batches within Now

D08 schedules the account and shell specification first and the Assembly Laboratory specification second. The batch numbers below group delivery responsibilities. Their actual order follows story dependencies. An exercise that needs no interpreter can proceed while the runtime PoC is being assessed. Local contest practice can proceed before account synchronization. Open questions retain their status in every batch.

| Batch | Backlog boundary and intended outcome | Dependencies for implementation and release |
|---|---|---|
| 1. Engineering Foundations | First bounded backlog. A contributor can reproduce the full-stack environment without breaking existing routes or locale storage. Plan the Go/Echo service baseline, PostgreSQL, Goose migration and sqlc query checks on real PostgreSQL in Testcontainers, CI and a typed OpenAPI fixture. Include the reference and runtime decision work below. | Follow the [foundations specification](2026-12-04-full-stack-foundations.md). Planning authorizes neither implementation nor deployment. Verify the applicable SDD review and owner approval before implementing a story. |
| 2. Educational Core | Guest can open an original standalone activity or flexible scenario, use interactive lessons and hints, consult the guide and retain local progress. In the visual playground the learner edits a program, steps through state and checks a solution locally. | Non-code activities can be planned independently. Production runtime stories depend on the PoC decision and independently derived traces for the semantics they use. Q02 gates disputed behaviour and compatibility claims. |
| 3. Persistent Learning | Publish versioned catalog material through the API. In private journeys, support optional accounts, profiles, preferences, stored programs, drafts and attempts, selective guest transfer, conflict-preserving sync, authenticated results, export and deletion. | Catalog read/import can precede accounts. Private writes require profile isolation; independent final validation also needs pinned material and scoring revisions and the verified runtime. Q05 gates affected minor signup, guardian authority and recovery stories; Q06 gates export, deletion and retention stories. Record applicable policy before implementing any story whose expected access or deletion outcome depends on it. |
| 4. Practice and Public Release | Deliver individual timed practice with scoring, results and history, complete the first original collection, and prepare public distribution. | Local practice needs existing activities, grading and a reproducible deadline/score. Synced history and confirmed scores depend on batch 3. Review collection completeness against the approved release scope. Q03 gates distribution. Apply Q02 to compatibility claims and Q05/Q06 to the affected public account flows. |

**Foundation decision work.** (1) Preserve shell behaviour and verify a reproducible service/DB setup, migration replay and query generation. (2) Exercise a contract fixture through Go generation, Echo validation, the TS client and a deliberate breaking change; use the documented dialect fallback if the candidate fails. (3) Have the Product Owner identify the reference and independently derive expected traces for the representative PoC operations; agree the device and interaction budgets before measuring. (4) Compare the same bounded Go slice natively and in a real browser worker, including cancellation, parity, startup and memory. Record a go/no-go for production use. Planning this investigation requires a question and an observable decision outcome; implementing disputed semantics requires the corresponding Q02 answer.

## Domain glossary

| Term | Meaning | Owned by | Visible to |
|---|---|---|---|
| Standalone exercise | A self-contained activity with the context needed to attempt it directly | Content author | Learner |
| Problem scenario | A shared problem setting for related activities. Its description and examples can be consulted across those activities. | Content author | Learner |
| Problem family | Related exercises exploring a method at increasing difficulty. A scenario can include such a family. | Content author | Learner |
| Trace | Sequence of execution states and output | Interpreter | Learner |
| Practice contest | Individual timed and scored session using existing tasks | Product Owner | Learner |
| Account | Identity, authentication and permissions. An individual account has its own learning profile; a family account can manage several authorized profiles. | Account holder | Authorized user |
| Learning profile | Isolated owner of learning records and preferences. A family profile can use an alias without its own email address. | Authorized account | Selected learner and authorized manager |
| Result status | Local, pending backend validation, backend-confirmed, or validation execution error. An incorrect answer can still have a confirmed score. | Grading component responsible for the status | Learner |

## Key flows

- **Start independently:** enter a public learning destination without an account. When private access is wanted, an eligible learner signs in to their own profile or an authorized family member selects a profile. Learning together in person requires no family account.

- **Current practice:** read an existing task together → look for a pattern → attempt a program → sometimes explain the algorithm on paper.
- **Try one exercise:** open a standalone question, prediction or programming task directly, read its own prompt, attempt it and check the answer.
- **Explore a scenario:** read the shared context and choose a question. One possible path is to compute a result, work backwards from another result, explain the pattern and implement a general solution in Assembly. A learner who already has a method can start with a program and revisit an example or hint when needed.
- **Learn Assembly:** read an instruction example → predict output or fill a missing instruction → write a program → step and inspect boxes and output → check, revise and retry. Return later to local progress.
- **Practice under time pressure:** choose a set → start the timed session → attempt existing tasks → finish or reach the time limit → inspect score and results.

- **Continue elsewhere:** authenticate, select an authorized profile, and resume a saved draft on a second device. Concurrent edits preserve both versions for a choice. On profile switch, isolate displayed records and in-flight writes.
- **Move guest work:** select records and destination profile. Remove selected originals only after durable acknowledgement; retries avoid duplicates and failures preserve guest work. Unselected records stay local.
- **Check a final answer:** run, step, debug and practice locally. Submit a signed-in final attempt for independent validation. Imported guest solutions keep local provenance until explicitly submitted and checked. Validation failure allows retry. A confirmed practice contest score says nothing about supervision or fair play.
- **Leave a shared device:** warn about unsent edits and allow cancellation. On logout clear private cached records and show only the guest area. An authorized account holder can export data or request deletion under the applicable profile and retention policy.

## Business rules

| Id | Rule | Applies to | Source | Status | Review by | Required path to change | Owner | Supersedes |
|---|---|---|---|---|---|---|---|---|
| R01 | Public, free, ad-free access without mandatory registration | Learner journeys | [DOCUMENT] [D02](research/decisions/D02-build-and-validate.md) | active | Unset | Owner-approved superseding entry | Product Owner | None |
| R02 | Publish the code as open source | Distribution | [DOCUMENT] D02 | active | Unset | Owner-approved superseding entry | Product Owner | None |
| R03 | Serve Polish users first and save learner progress locally | Initial release | [DOCUMENT] D02 | superseded by R06 | Unset | Owner-approved superseding entry | Product Owner | None |
| R04 | Ground interpreter compatibility in documented InstaLogik Assembly behaviour | Execution, checking and language guide | [DOCUMENT] D02 | active | Unset | Owner-approved superseding entry | Product Owner | None |
| R05 | Offer standalone exercises and original scenarios. Authors choose which elements each scenario needs. Learners can choose and revisit activities without a fixed solving order. Use original prompts, examples and artwork when drawing on the teaching pattern. | Library and academy | [DOCUMENT] [D03](research/decisions/D03-original-problem-scenarios.md) | active | Unset | Owner-approved superseding entry | Product Owner | None |
| R06 | Polish-first guest learning works without registration, with private progress local to that browser. Optional profiles support cross-device continuity. | Learning and persistence | [DOCUMENT] D04 | active | Unset | Owner-approved superseding entry | Product Owner | R03 |
| R07 | Authorize every private operation for its profile; isolate drafts, results and pending writes across switches. Collect only data necessary for access, recovery and requested learning functions. | Accounts, profiles, export and deletion | [DOCUMENT] D04 | active | Before minor signup launch | Owner-approved superseding entry | Product Owner | None |
| R08 | Derive confirmed final outcomes independently of client correctness or scores. Keep the four result states distinct. | Signed-in practice and explicit guest revalidation | [DOCUMENT] D04 | active | Unset | Owner-approved superseding entry | Product Owner | None |

## Non-goals

| Id | We are not building | Why | Owner | Status | Review by | Required path to change | Source | Supersedes |
|---|---|---|---|---|---|---|---|---|
| N01 | Parent authoring in the first experiment | Family used existing tasks | Product Owner | superseded by N02 | Historical | Preserve entry | [DOCUMENT] [D01](research/decisions/D01-first-family-observation.md) | None |
| N02 | Parent creator in Now | Learning with existing materials comes first | Product Owner | active | Unset | Owner-approved superseding entry | [DOCUMENT] D02 | N01 |
| N03 | Infrastructure for organizing real competitions | Practice sessions are self-directed | Product Owner | active | Unset | Owner-approved superseding entry | [DOCUMENT] D02 | None |
| N04 | Native mobile app, public rankings, social or multiplayer features, school/class administration, official online contests, anti-cheat, monetization, extensive admin tools or additional programming languages in MVP | Concentrate on private learning continuity | Product Owner | active | Unset | Owner-approved superseding entry | [DOCUMENT] D04 | None |

## Decisions

| Id | Date | Decision | Why | Owner | Status | Review by | Required path to change | Source | Supersedes |
|---|---|---|---|---|---|---|---|---|---|
| D01 | 2026-12-04 | Observe current practice before selecting a feature | Identify the point where help is needed | Product Owner | superseded by D02 | Historical | Preserve entry | [DOCUMENT] [Original record](research/decisions/D01-first-family-observation.md) | None |
| D02 | 2026-12-04 | Build the Now scope and validate educational value alongside delivery | Support all three learning needs while accepting uncertainty about wider demand and effectiveness | Product Owner | active | Unset | Owner-approved superseding entry | [DOCUMENT] [Owner record](research/decisions/D02-build-and-validate.md) | D01 |
| D03 | 2026-12-04 | Include independent exercises and flexible shared-context scenarios in Now | Connect concrete reasoning, generalization and Assembly implementation | Product Owner | active | Unset | Owner-approved superseding entry | [DOCUMENT] [Owner record](research/decisions/D03-original-problem-scenarios.md) | None |
| D04 | 2026-12-04 | Add optional accounts, profiles, documented API and synchronization; retain guest use and local interactive execution | Enable continuity while accepting unverified demand | Product Owner | active | Unset | Owner-approved superseding entry | [DOCUMENT] [Decision record](research/decisions/D04-optional-accounts-and-sync.md) | Client-only deployment and account exclusions in the accepted stack; R03 via R06 |
| D05 | 2026-12-04 | Build a Go, Labstack Echo and PostgreSQL modular monolith; keep the existing frontend | Minimize operational complexity and support independent clients through one API | Product Owner | active | Unset | Owner-approved superseding entry | [DOCUMENT] [Decision record](research/decisions/D05-backend-foundation.md) | Static deployment as the entire system |
| D06 | 2026-12-04 | Plan the full Now scope in independently assessed batches, starting with Engineering Foundations | A dependency blocks the stories and releases that consume it | Product Owner | active | When a gate or dependency changes | Owner-approved superseding entry | [DOCUMENT] [Decision record](research/decisions/D06-now-delivery-batches.md) | None |
| D07 | 2026-12-05 | Select edition VII traces, device, browsers and budgets for E06-S04 | Fix the independent reference and pass criteria before measuring | Product Owner | active | When the experimental reference or protocol changes | Owner-approved superseding entry | [DOCUMENT] [Decision record](research/decisions/D07-runtime-experiment-reference.md) | None |
| D08 | 2026-12-07 | Design AlgoLab for independent learning, with optional family access and light private recognition. Specify accounts and shell first, then Assembly Laboratory. | Give the next two feature teams the shared access and navigation boundary while preserving guest access | Product Owner | active | When audience or sequencing changes | Owner-approved superseding entry | [DOCUMENT] [Owner record](research/decisions/D08-independent-learning-and-feature-sequence.md) | None |
| D09 | 2026-12-07 | [Local-first autosave](research/decisions/D09-local-first-autosave.md) for editable learning work, progress and preferences, subject to device trust and Q06 | Resume without a manual save, with truthful local and server status | Product Owner | active | When persistence, shared-device protection or Q06 changes | Owner-approved superseding entry | [Owner decision on local-first autosave](https://github.com/zocimek/pudelkowo/pull/53#issuecomment-7481733534) | None |

## Riskiest assumptions

| Id | Assumption | Importance | Evidence today | If false | Smallest test | Owner | By when | Result |
|---|---|---|---|---|---|---|---|---|
| A01 | Educational effect: a digital aid for writing out a method could help. [ASSUMPTION] | High for aid design | Parent used paper | Reconsider aid | Observe explanation with paper and candidate aid, then try a fresh example | Product Owner | Date open | Untested |
| A02 | User need: other learners encounter similar difficulties. [ASSUMPTION] | High for wider adoption | One family | Revisit audience or emphasis | Observe another learner with an existing task | Product Owner | Date open | Untested |
| A03 | Educational effect: hints and state inspection help learners reason independently. [ASSUMPTION] | High for teaching design | Mockup shows interaction only | Revise feedback | Record prediction, explanation and assistance on a fresh task | Product Owner | Date open | Untested |
| A04 | User need: teachers want to create materials. [ASSUMPTION] | Later scope | No teacher account | Defer creator | Examine a recent teacher-prepared exercise and how it was adapted | Research owner unassigned | Before prioritization | Untested |
| A05 | Educational effect: working across related activities may help a learner derive and implement a general method. [ASSUMPTION] | High for scenario design | Parent recalls this structure; transfer in this app is unmeasured | Revise the activities or explanations | After an original scenario, ask the learner to explain the rule and implement it for a fresh variation; record help needed | Product Owner | Date open | Untested |
| A06 | Learners experience enough interruption across devices to value a synchronized profile. [ASSUMPTION] | High for adoption | Owner proposal only | Reconsider onboarding and investment in sync refinements | Ask about an actual interrupted session, how work resumed and what was repeated; separately test a two-device handoff | Product Owner | Date open | Untested |

## Kill criteria

Reconsider an aid if learners can follow its prompts but cannot explain the method on a comparable fresh task. If observations locate difficulty elsewhere, revise that feature's priority. The Product Owner reviews these findings alongside delivery. One session cannot establish a learning effect across users.

## Hypotheses to test

No synthetic walkthrough was used. User-need and educational-effect hypotheses are distinguished in A01–A06.

## Open questions

| Id | Question | Blocking | Who can answer | Status |
|---|---|---|---|---|
| Q01 | At which step is help needed and what can the learner do afterwards? | Evidence for choosing or expanding an aid | Learner and observing adult | open |
| Q02 | Which edition and traces govern disputed semantics? | Acceptance of affected behaviour and public conformance claim | Product Owner with documented references | open beyond the [D07 experiment subset](research/decisions/D07-runtime-experiment-reference.md) |
| Q03 | Which licenses and provenance apply to code and original materials? | Distribution under those licenses | Product Owner and contributors | open |
| Q04 | How broadly do the difficulties recur, and which aids help? | Claims about wider demand or effectiveness | Independent learners and observers | open |
| Q05 | What registration, guardian authority, consent and recovery policies apply to individual minors and family profiles in Poland? | Public launch of affected accounts | Product Owner with qualified privacy review | open |
| Q06 | Who may export or delete each profile, how are unsent copies handled, and when do backups expire? | Account lifecycle and retention sign-off | Product Owner and operator | open |
| Q07 | When does a device change interrupt learning in practice? | Claims about cross-device demand | Learners and caregivers | open |

## Definition of Ready addendum (own)

**Backlog readiness.** Apply the ticket-level Definition of Ready to the named batch and its dependencies. Engineering Foundations is the first eligible planning scope: its immediate users are contributors delivering the approved D02–D05 journeys, its technical outcomes and checks are listed above, and private feature delivery and publication are outside this batch. The product-level user evidence is still one family. Proposed investigations may be planned for their evidence or decision deliverable; dependent production stories wait for that result. Carry blocked items in Now with their owner and question.

**Story implementation readiness.** Require the specific acceptance checks, applicable decisions, resolved blocking questions and reviewed execution spec prescribed by [SDLC](../../SDLC.md#specification-review). Architecture direction is agreed; the repository foundation spec records its own review status. Q02 affects disputed semantics; Q05 and Q06 affect distinct private-data contracts. No batch-wide approval answers those questions.

**Public release readiness.** Verify the shipped journeys, Q03 licenses and provenance, and only the claims and account policies applicable to the release. Q01, Q04 and Q07 continue in parallel through the collection plan. They inform learning design and demand; they do not hold independent engineering work.

## Collection plan

1. **Learning evidence (Q01/Q04).** Suggested parallel work: develop one original Polish task with a mathematical warm-up, a reasoning activity and a checked program. Observe usual practice alongside development, then try the usable increment and a fresh example. Record independent steps, prompts and explanations in the [observation note](research/templates/family-task-observation.md). Seek an independent learner before generalizing. Review findings when choosing the next teaching improvement. Product Owner, date open.
2. **Compatibility (Q02).** Product Owner selects a documented edition. Derive expected state and output independently for a normal case and each disputed boundary. Use them to verify matching Step, Run and Check behaviour. [Compatibility context](../../docs/product-concept.md#assembly-compatibility)
3. **Publication (Q03).** Record separate code and content license choices and confirm provenance for the first publishable original task before distribution. Product Owner with contributors, date open.

4. **Continuity (Q07).** Ask a learner or caregiver about their last real device change, shared-device context and repeated work. Separately exercise authenticated handoff, conflicts, interrupted import and profile isolation. Product Owner, date open.
5. **Account launch (Q05/Q06).** Obtain a reviewed policy for minimum data, signup, guardian authority, recovery, scoped export/deletion and retention before enabling affected flows. Product Owner with privacy and operations reviewers, date open.
