# Discovery source index

Use this index to find the original evidence before discussing scope with the product owner. The concept and expanded scope describe the same project. Their overlap counts once. The dated run notes record what contributors checked.

## What the sources establish

| Evidence | What it supports |
|---|---|
| [Owner's account in the product concept](../../../docs/product-concept.md#problem) · [DOCUMENT] | The owner describes wanting to learn alongside their children and give them room to experiment independently. This is a documented account from one family. The adjacent table lists anticipated needs. The [parent interview](interviews/family-contest-practice.md) expands on this same family's experience. The materials contain no separate learner interview, classroom observation or usage measurements. |
| [Application description](../../../README.md#run-locally) and [routes](../../../src/routes.ts) · [PRODUCT] | The application has a bilingual shell with playground, exercise list, exercise detail and progress screens. The shell remembers the language selection. Use the separate mockup to explore execution and authoring. |
| [Clickable mockup](../../../prototypes/index.html), [playground](../../../prototypes/app.ts) and [learning flows](../../../prototypes/learning.ts) · [PRODUCT] | Try predicting a box value, stepping through a jump, finding a counterexample, or checking a reference solution in the author form. The [scope run](../../runs/2026-12-04-expand-learning-platform.md) and [follow-up checks](../../runs/2026-12-04-competitive-positioning.md) record browser verification. Offline readiness is simulated. These checks establish the interactions exercised, with no learner outcomes measured. |
| [Competitive comparison and primary links](../../../docs/product-concept.md#competitive-evidence-checked-2026-12-04) · [BENCHMARK] | The review dated 2026-12-04 covers nine products and five independent project leads. InstaKod and InstaLogik supply curriculum and contest references. Looponi illustrates prediction and replay, and Human Resource Machine illustrates optional efficiency goals. Read the published evidence separately from the authors’ assessment of fit. The review did not test competing interpreters for conformance or establish market exclusivity. |
| [Workbook and textbook references](../../../docs/product-concept.md#what-to-teach-before-asking-a-child-to-write-a-program) · [BENCHMARK] | The cited worksheets ask learners to trace a program and analyse whether it works. Their sequence supports trying prediction and debugging activities. Its effect on beginners remains to be tested. |

[Assembly reference traces and browser budgets](2026-12-05-assembly-runtime-reference.md) records the edition VII evidence and the owner-selected protocol for issue 6.

## Accepted decisions

- **Local-first autosave.** [D09](decisions/D09-local-first-autosave.md) sets the recovery and privacy boundaries for guest, trusted and untrusted work.

- **Independent learning.** [D08](decisions/D08-independent-learning-and-feature-sequence.md) records the working product name, primary-school collection, optional family access, credential choice and order of the next two specifications.

- **Runtime experiment.** The owner selected the edition, fixtures, hardware and performance budgets for issue 6. [D07](decisions/D07-runtime-experiment-reference.md)

- **Build and learn in parallel.** The owner approved the [current Now and Later scope](../product-brief.md#scope), including basic practice contests in Now and a creator in Later. [D02](decisions/D02-build-and-validate.md) supersedes the earlier observation-first decision. The feature proposals below preserve the earlier design history.

- **Technical baseline.** The project owner accepted one static React application, a dedicated worker for execution and grading, and browser storage for small drafts and achievements. Use these constraints when discussing a journey that needs a server, shared data or offline installation. Production worker behaviour still needs implementation and verification. [Accepted stack](../2026-12-04-technology-stack.md#summary) · [Engineering standards and implementation boundary](../../runs/2026-12-04-engineering-standards.md)
- **Decision ownership.** The product owner confirms scope, rules and the brief, and approves a backlog before filing. The discovery setup records the choice to work without separate domain-expert or designer roles. [Discovery process](../../../SDLC.md#discovery-and-intake) · [Setup record](../../runs/2026-12-04-setup-discovery-pipeline.md)

## Feature proposals

| Proposed scope | Where to find the detail |
|---|---|
| First Polish guest release with local feedback. An adult authors an original exercise, checks a reference solution and shares the material for a learner to try. | [Staged release gates](../2026-12-04-expanded-learning-platform.md#delivery-backlog-and-release-gates) and [author workflow](../2026-12-04-expanded-learning-platform.md#open-library-and-author-workflow). The run records this prioritization. The scope document is still a draft. |
| Expanded bilingual academy, prediction and debugging activities, practice sets and local learning history. Ten chapters, a target of 120 original activities and six sets describe the intended catalog size. | [Curriculum and content budget](../../../docs/product-concept.md#curriculum-and-original-content-budget) and [practice sets](../../../docs/product-concept.md#practice-set-proposals). The mockup contains samples. |
| File transfer for sharing, larger local histories and offline preparation. | [Expanded scope](../2026-12-04-expanded-learning-platform.md#shared-evaluation-contract-and-architecture-impact) and [scope change record](../../runs/2026-12-04-expand-learning-platform.md). IndexedDB migration and a service worker require separate approval. |

## Hypotheses to test

| Hypothesis | Evidence that would help decide |
|---|---|
| Feedback on a branch helps a child predict the next instruction. A counterexample helps them explain why a program fails. | Observe an unassisted prediction at an equality boundary and ask the learner to explain their witness input. |
| Parents or teachers value preparing a checked exercise for another learner. | Observe an adult create a case and verify the reference. Ask about actual reuse a week later. |
| Learners distinguish a correct solution from an optional efficiency improvement. | Show a passing solution over the suggested budget and ask what the result means. |

The [pilot proposal](../../../docs/product-concept.md#pilot-decisions-with-real-users) supplies the tasks and provisional thresholds. No completed pilot is recorded. The [positioning hypothesis](../../../docs/product-concept.md#competitive-evidence-checked-2026-12-04) concerns the combination of contest compatibility, inspectable exercises, guest privacy and authoring. The benchmark alone cannot establish that families prefer that combination.

## Open questions for discovery

| Question | What the answer changes | Source |
|---|---|---|
| Which contest edition and reference traces should govern disputed behaviour? | The owner’s choice establishes the reference against which compatibility can be tested. | [Assembly compatibility](../../../docs/product-concept.md#assembly-compatibility) |
| Who can approve the code and content licenses, and who will review original Polish exercises and translations? | Publication and reuse of the first pack depend on rights and review capacity. MIT and CC BY 4.0 are proposals. | [Author workflow](../2026-12-04-expanded-learning-platform.md#open-library-and-author-workflow) |
| How do families share devices today, and what progress or drafts must survive a handoff? | Evidence from actual device use informs separate workspaces, retention and backup. | [Risks and open questions](../2026-12-04-expanded-learning-platform.md#risks) |
| Which device and offline journey must the release support? | A concrete device and use case would guide execution budgets, storage limits and offline acceptance checks. | [Expanded scope questions](../2026-12-04-expanded-learning-platform.md#open-questions) |
