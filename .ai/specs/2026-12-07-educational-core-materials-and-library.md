# Educational Core — guest reasoning activities, scenarios and library

Extends: .ai/specs/2026-12-04-expanded-learning-platform.md

Extends: .ai/specs/2026-12-04-full-stack-foundations.md

## 📝 TLDR

A guest will be able to open an original reasoning question from a shared link or find it in the library, check an answer locally and retry. A scenario will offer direct entry to related questions and keep the learner's response while they consult the shared problem. All three entry points use one validated, revisioned collection.

## Problem and current behavior

One parent described three distinct challenges in preparation materials: understanding the mathematics, deriving a method and translating it into Assembly. This increment serves the first two. Whether it helps learners solve a fresh problem independently remains open under Q01/Q04. [Interview](research/interviews/family-contest-practice.md) · [Decision D03](research/decisions/D03-original-problem-scenarios.md)

The [router](../../src/routes.ts) recognizes exercise slugs but returns only a page type. The [screen](../../src/screens/SectionScreen.tsx) shows a translated heading and description. The prototype contains demonstration content. The [material model](2026-12-04-expanded-learning-platform.md) and [Git release contract](2026-12-04-full-stack-foundations.md) describe planned capabilities. The application currently persists only the locale. The open [PR #16](https://github.com/zocimek/pudelkowo/pull/16) supplies the Learning controls required for the learner UI.

## 📝 Decisions in play

D02 and D06 allow bounded non-code delivery while educational evidence is gathered. D03/R05 establish original content, optional elements and free order. R01/R06 protect free Polish-first guest access. D04/D05 govern future private continuity and catalog publication. R04/Q02 apply when an activity relies on Assembly semantics. N02/N04 exclude creator tooling and advanced product surfaces here. Q03 remains a distribution gate. See the [brief](product-brief.md) and [issue dependencies](backlog.md#educational-core).

The Product Owner confirmed the following for this increment:

- Learners type answers, including negative integers and zero. Authors select integer-value or exact-text comparison. Single- and multiple-choice activities are future types.
- Authors choose which activities have sufficient context to stand alone. An activity keeps the same identity and attempt across entries. Every scenario member supports direct entry.
- An English title and a visible language label make Polish-only bodies discoverable in the English interface.
- The active application retains responses and results across navigation and language changes. Reload starts a fresh attempt until [#28](https://github.com/zocimek/pudelkowo/issues/28).

## Architecture and data model

One build-time validator reads declarative JSON in Git under `content/`. The frontend bundles only the validated public inventory selected for that release. The library indexes its metadata, the route resolver follows references and the question view passes the raw response to a pure local checker. Keep routing, validation and checking independent of React. Hold attempts in the mounted application above route screens. No network request, account, learner telemetry or persistent attempt record is needed. A second catalog for scenarios would split identity. A backend dependency would block local delivery on [#30](https://github.com/zocimek/pudelkowo/issues/30). Moodle illustrates the distinction between answer entry and comparison policy. Its numerical tolerances and unit scoring exceed the two agreed strategies. [Moodle numerical questions](https://docs.moodle.org/30/en/question/type/numerical)

```mermaid
flowchart LR
    entity_1["Bundled release"] -->|selects one revision per ID| entity_2["Activity"]
    entity_1 -->|selects| entity_3["Scenario"]
    entity_3 -->|ordered references to one or more| entity_2
    entity_4["Current guest attempt"] -->|one activity ID and revision| entity_2
```

| Record | Contract for the first bundled release |
| --- | --- |
| Release | Supported schema version (initially 1), one current revision per material ID and deterministic authored display order. An empty release is valid. |
| Material | Stable globally unique kebab-case ID matching the existing exercise slug grammar, positive integer content revision, kind, PL and EN titles, complete Polish body, optional complete English body, author credit, provenance and rights status. Store localized prose as plain text. Required content must contain visible text. |
| Activity | Author's standalone flag, prompt, authored correction guidance, skill/level metadata and a typed response definition. A standalone prompt supplies every fact needed to answer, including accessible equivalents for necessary illustrations. The first response kind is typed text. Its check holds an expected string and a strategy, defaulting to `numeric`. No handler registry or choice schema is needed. |
| Scenario | Shared setting, ordered activities referenced by exact ID and revision, optional rules, illustration with localized text equivalent, and worked example. Store shared context once. A scenario-only activity must belong to at least one scenario. An activity may be reused wherever its prompt remains valid. |
| Attempt | Key by activity ID and revision. Keep raw input and the latest result for that input in memory. An edit clears stale feedback. Revisiting restores the value and applicable result. A new revision starts fresh. Store semantic feedback codes for relabeling on locale change. |

Validation runs before a production build exposes the collection. Reject the entire candidate on an unknown schema/kind/strategy, invalid field or bound, duplicate identity or membership, unresolved/wrong-kind/wrong-revision reference, incomplete advertised locale, orphan scenario-only item, reserved legacy ID (including mineral-label) or missing required context metadata. Only a later compatibility-reviewed change delivering that legacy task may lift its reservation. Emit the record, field or reference, and reason. A human checks self-sufficiency, originality, accessible equivalence and ambiguity. Compare every candidate against a cumulative, append-only manifest of distributed records keyed by ID and revision, with kind and SHA-256 digest of exact UTF-8 record bytes. Use the protected release-history tip in Git as the authority, independent of the currently deployed build. Bootstrap once from an explicitly reviewed empty manifest. Missing or unverifiable history blocks subsequent publication. Before exposure, serialize admission by appending reviewed digest reservations against the current history tip. A competing writer must revalidate against the new tip. Only a build whose entries are already reserved may ship. An interrupted or failed deployment leaves its reservations in place; retry with identical bytes or assign a new revision. Rolling the site back never rewinds this history. Exercise rollback to the build preceding X, interrupted deployment and concurrent publication of conflicting bytes. Reuse these identities and digests for #30/#46. Test A publishing X@1, B omitting X or selecting X@2, and C reintroducing X@1: identical bytes pass, changed bytes fail. A correction increments the revision and updates referring records and their revisions. Roll back by redeploying a previous complete build. Retain prior source in Git for #30/#46.

For each item require an independently solved reference response, maintained as review evidence keyed by ID and revision. Check it against the authored expectation using the selected comparison. Any worked example for that same question and inputs must agree as well. A second copy generated from the answer key cannot establish mathematical correctness. Before implementation of #44 obtain reviewer-checked activity and scenario examples. The public inventory admits only exact revisions with recorded human review and distribution approval under Q03. Review uncleared originals privately, outside shared Git and build inputs. Use only independently distributable synthetic fixtures in the shared test tree, outside the frontend asset graph and public directory. Obtain distribution approval before placing original material in public Git as well as before exposure through the static build. With no approvals the production build ships an empty catalog. Reject an unapproved inventory entry, even if a component would hide it. Inspect the built asset tree using a distinctive fixture string to prove its absence, then verify a cleared item is reachable from an authorized build. #41/#42 own collection and public release sign-off.

## Answer contract

Render a labeled native text field that preserves the entered spelling. Use a textarea for exact checking and a single-line text field for numeric checking. Admit only nonempty answer keys and independently solved responses expressible through the learner control. Require valid integer syntax for numeric keys. For exact data preserve literal whitespace, require LF for line breaks and reject CR or CRLF at author validation. Cover empty, all-space, CR, multiline LF and malformed numeric fixtures under the applicable strategy. Grade the control value without trimming or converting it for exact equality. Cap each expected and submitted response at 256 UTF-16 code units for this increment, reject over-limit input visibly without silent truncation, and validate before normalization. The cap bounds text length, independent of Assembly arithmetic.

| Submission | Local outcome and recovery |
| --- | --- |
| Empty input | Ask the learner to enter an answer. For numeric items an all-space input is also empty. Preserve the field. |
| Numeric | Remove outer ASCII spaces, accept optional ASCII plus/minus and one or more ASCII decimal digits. Compare signed integer values without floating-point rounding. Zero, negative zero and padded zero compare equal. With expected 7, ` +007 ` succeeds, `8` receives the authored value guidance, and `7.0`, `7e0` or `3+4` receives integer-format guidance. Never evaluate expressions. |
| Exact | Compare the full string including spaces, signs, case and line breaks. With expected `007`, only `007` succeeds. If both strings denote the same integer in numeric mode, report a formatting difference. For other text identify the first differing position, marking spaces, line endings and end of input. For two valid unequal integers report wrong value. Whitespace-only submissions are literal data in this strategy. |
| Retry | Keep the response editable, announce the outcome and offer a concrete next action. Rechecking an edited response replaces its result. All results are local practice results. |

Exact checking can assess an authored literal representation or known output. Executing a learner program and establishing its output are owned by #26. Expected strings belong to material data and survive language changes verbatim.

## 📝 UI/UX and compatibility

Use the Learning pattern, one prominent question, labeled native controls, keyboard-operable context disclosures, visible focus, and feedback linked to the field and announced once. On navigation move focus to the destination heading. Opening and closing context preserves the response and returns focus to the disclosure. Use the typed PL/EN UI catalogs for instructions, outcomes, recovery links and empty states. Resolve a missing English body as a complete Polish block with `lang="pl"`; keep English controls, the localized title and an explicit content-language label in both the listing and the activity. Apply this rule to scenario context as well. [Design decisions B01/B04–B07 and P1](../design/references.md) · [Protected surfaces](../../BACKWARD_COMPATIBILITY.md)

| Hash under the deployment subpath | Behavior |
| --- | --- |
| `#/exercises` | Library lists scenarios and author-designated standalone activities once each, with localized kind and title. |
| `#/exercise/<id>` | Open the self-contained current activity. Reserve legacy `mineral-label` and preserve its exercise destination and localized heading until the programming task exists. Other unavailable items offer a library return. |
| `#/scenario/<id>` | Open shared setting and links to all available members in authored order. |
| `#/scenario/<id>/exercise/<activity-id>` | Resolve membership in the active release, then open the chosen question with shared context available. A missing scenario, member or invalid pairing offers a localized return to the library. |

Keep root, playground, progress and locale-storage behavior. Existing valid section links, browser Back/Forward, direct entry and refresh must work without server rewrites. A malformed hash retains the existing missing-page recovery. The URL carries navigation context. Resolve the attempt from the underlying material key. A checked programming variation may link to its task once #26 supplies a resolvable target. Omit unavailable optional variations at authoring time; reject dangling published links.

## 📝 Delta

### Capability: guest-reasoning-library

#### ADDED Requirement: Validate one material release (#44)

The build SHALL admit only a consistent release of independently reviewed originals.

##### Scenario: Broken or contradictory material

- WHEN a fixture duplicates an ID, changes an immutable revision, references a missing activity or disagrees with the independent answer
- THEN validation identifies the offending material and reason, exits unsuccessfully and prevents publishing that candidate.

##### Scenario: Original reviewed material

- WHEN a release contains a self-contained question and a scenario with valid pinned activities, including one reused standalone item
- THEN validation accepts the release and the two entry paths resolve one activity record.

#### ADDED Requirement: Check and correct a direct attempt (#21)

The app SHALL let a guest answer a directly linked question locally and recover from a failed check.

##### Scenario: Signed answer and retry

- WHEN a clean browser opens an original direct link and submits blank input, an expression, an incorrect integer and finally the independently expected integer
- THEN it shows entry, format, value and success feedback respectively and retains the editable question throughout.

##### Scenario: Exact answer

- WHEN the expected spelling is 007 and the learner enters 7, 008 and finally 007
- THEN the learner sees format guidance, value guidance and success respectively.

#### ADDED Requirement: Revisit scenario activities freely (#22)

The app SHALL keep a revision's current attempt across changes of context, activity, entry point and locale within the running application.

##### Scenario: Enter through the inverse question

- WHEN a guest opens the second member directly, types a response, consults the worked example, visits another activity and returns
- THEN the original response is editable and unchanged. A shared standalone entry shows that same response and any current result.

##### Scenario: Minimal scenario

- WHEN an author includes only the common setting and questions
- THEN every member is directly reachable and checkable. Omitted illustrations, examples and program variations produce no dead controls.

#### MODIFIED Requirement: Browse materials from the exercise section (#29)

The exercise section SHALL offer keyboard access to available activities and scenarios at its existing address.

##### Scenario: Choose another starting point

- WHEN a keyboard user opens the library, selects a scenario and a member, returns to the library and selects a different standalone exercise
- THEN each opens by localized title without prerequisites. Returning to a checked item restores the result for its current response.

##### Scenario: Empty or unavailable

- WHEN the valid catalog is empty or a material link no longer resolves
- THEN show the corresponding localized state. The unavailable screen links back to the library. The old mineral-label URL and saved locale survive a direct subpath reload.

Frozen by: `tests/e2e/shell.spec.ts`, `src/routes.test.ts`

## 📋 Phasing and Implementation Plan

Each issue ships and is reviewed separately against the shared contract. Implementation requires the SDLC spec review and applicable story approval. The numbered steps are acceptance work for the implementing PRs.

1. **#44 · Material contract.** Obtain reviewed examples, freeze schema and independent fixtures, add a build-time validation entry point, then require it in CI and the production build. Exercise the negative cases above, numeric/exact conflicts, missing locale blocks, unknown versions and unchanged/revised releases. Test the length boundary and one over. Keep the existing shell usable.
2. **#21 · Direct question.** Characterize current routing and locale behavior first. Once PR #16's Learning controls are available, resolve the activity ID, render the original prompt, retain the raw response and check both strategies. Independently derive cases for signs, zero, padding, large adjacent integers, whitespace, expression input and exact differences. Verify recovery with storage denied and on a clean direct subpath load.
3. **#22 · Shared context.** Add scenario and member links with pinned membership checks. Verify arbitrary entry order, omitted extras, independent attempts for two members and a shared attempt for the same member reached from two contexts. Test an English shell with Polish-only material, locale changes after a wrong answer, Back/Forward and fresh state after reload. Add checked programming links only when #26 delivers its target.
4. **#29 · Freeze the exercise section.** Land a green characterization step before changing the view. Extend the cited shell browser suite with the current exercise section heading and description, missing-page recovery and legacy deep link on a production preview under a real nested deployment path. Record which placeholder assertions the Delta intentionally replaces.
5. **#29 · Library.** Add deterministic listing, localized empty and unavailable states, and a return path. Use keyboard alone to complete the #29 journey with two distinguishable entry types. Inspect focus, feedback announcements, both themes, PL/EN and reflow at 320 × 568. Retry after choosing an unavailable item.
6. **Verify and archive.** For each delivered increment, exercise its normal entry point and achieve 100% statement, branch, function and line unit coverage per affected source file with unit-testable logic. Keep browser integration separate. Run the repository validation and production build. At implementation merge archive only the delivered Delta requirements into `.ai/specs/capabilities/guest-reasoning-library.md` and retain this dated spec. #28 takes durable progress, #30/#46 take publication and historical reads, and #41 owns the release collection.
