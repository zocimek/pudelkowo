# Educational Core — guest reasoning activities, scenarios and library

Extends: .ai/specs/2026-12-04-expanded-learning-platform.md

Extends: .ai/specs/2026-12-04-full-stack-foundations.md

## 📝 TLDR

A guest will be able to open an original reasoning question from a shared link or find it in the library, check an answer locally and retry. A scenario will offer direct entry to related questions and keep the learner's response while they consult the shared problem. All three entry points use one validated, revisioned collection.

## Problem and current behavior

One parent described three distinct challenges in preparation materials: understanding the mathematics, deriving a method and translating it into Assembly. This increment serves the first two. Whether it helps learners solve a fresh problem independently remains open under Q01/Q04. [Interview](research/interviews/family-contest-practice.md) · [Decision D03](research/decisions/D03-original-problem-scenarios.md)

The [router](../../src/routes.ts) recognizes exercise slugs but returns only a page type. The [screen](../../src/screens/SectionScreen.tsx) shows a translated heading and description. The prototype contains demonstration content. The [material model](2026-12-04-expanded-learning-platform.md) and [Git release contract](2026-12-04-full-stack-foundations.md) describe planned capabilities. The shell persists the locale. The merged [PR #16](https://github.com/zocimek/pudelkowo/pull/16) supplies the Learning controls required for the learner UI.

## 📝 Decisions in play

D02 and D06 allow bounded non-code delivery while educational evidence is gathered. D03/R05 establish original content, optional elements and free order. R01/R06 protect free Polish-first guest access. D04/D05 govern future private continuity and catalog publication. R04/Q02 apply when an activity relies on Assembly semantics. N02/N04 exclude creator tooling and advanced product surfaces here. Q03 remains a distribution gate. See the [brief](product-brief.md) and [issue dependencies](backlog.md#educational-core).

The Product Owner confirmed the following for this increment:

- Learners type answers, including negative integers and zero. Authors must select a comparison strategy and pose a question with one unambiguous answer under that strategy. Single- and multiple-choice activities are future types.
- Authors choose which activities have sufficient context to stand alone. An activity keeps the same identity and attempt across entries. Every scenario member supports direct entry.
- An English title and a visible language label make Polish-only bodies discoverable in the English interface.
- The active application retains responses and results across navigation and language changes. Reload starts a fresh attempt until [#28](https://github.com/zocimek/pudelkowo/issues/28).

## Architecture and data model

One build-time validator checks the selected JSON collection. The library indexes its metadata, the router resolves material references and a pure local checker grades the response. The mounted application holds attempts across screens. Guest practice needs no server or persistent storage. The same text-entry control family supports different comparison policies, an established pattern in [Moodle numerical questions](https://docs.moodle.org/30/en/question/type/numerical).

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
| Activity | Author's standalone flag, prompt, authored correction guidance, skill/level metadata and a typed response definition. A standalone prompt supplies every fact needed to answer, in plain text. The first response kind is typed text. Its check holds an expected string and a required `strategy` field, either `numeric` (recommended for mathematics) or `exact`. |
| Scenario | Shared setting, ordered activities referenced by exact ID and revision, and optional text rules and worked example. Store shared context once. A scenario-only activity must belong to at least one scenario. An activity may be reused wherever its prompt remains valid. |
| Attempt | Key by activity ID and revision. Keep raw input and the latest result for that input in memory. An edit clears stale feedback. Revisiting restores the value and applicable result. A new revision starts fresh. Store semantic feedback codes for relabeling on locale change. |

### Collection validation (#44)

Validate each candidate in isolation. Reject an unknown schema, kind or strategy, a missing required field, duplicate ID or membership, a reserved legacy slug, an invalid bound, an incomplete advertised locale, an orphan scenario-only activity or a reference with the wrong kind, ID or revision. Report the record, field or reference, and reason. Authors retain the ID when correcting content, increment its revision and update affected references. #28 owns continuity for saved attempts. The catalog import in #30/#46 owns cross-release identity checks, publication history and rollback under the foundations contract. #44 needs no publication ledger.

Before #44, obtain independently reviewed activity and scenario examples. For each question, a reviewer records the independently solved response for its ID and revision, checks standalone context where applicable, and records plausible alternative answers considered. Validate the reference response and any example for the same inputs against the key. For #22 an inverse question must have a unique solution in its stated domain; a generalization may ask for the result on a fresh, specified input. Multiple equivalent spellings in numeric mode represent one value. Illustrations and questions asking learners to explain a relationship are deferred within the brief’s Now scope. The [#22/#41 backlog note](backlog.md#educational-core) tracks them. Activities accepting multiple correct answers require a later grading decision. This increment accepts text-only materials and rejects illustration fields.

### Browser acceptance and distribution

| Build | Inventory, entry point and evidence |
| --- | --- |
| Browser acceptance | #21 extends `npm run test:e2e` to build the app with a dedicated test build entry selecting only `tests/fixtures/educational-core/inventory.json` and preview its separate output (for example `dist-e2e/`) at a nested path. Point the populated Playwright cases explicitly at the test preview. Existing shell cases retain their production preview and optional `PUDELKOWO_QA_URL` override. Both builds use the same validator, screens and checker. Include a reviewed, newly authored Polish test question, a scenario with two directly reachable members, numeric and exact cases, a shared standalone member, and a different standalone item. These redistributable synthetic materials exercise #21/#22/#29 through a clean browser, including retries, keyboard choice and locale fallback. |
| Production | `npm run build` always selects `content/inventory.json` and emits `dist/`. Only explicitly listed, approved records enter the bundle. Keep test imports, globs and fixtures outside the production entry and public directory. No URL, storage setting or runtime switch can select the test inventory. CI builds both into clean, separate directories; asserts the unique fixture ID and marker text appear in the test build and neither appears anywhere in production output (including maps and copied assets); and opens the fixture URL on the production preview to verify the unavailable state. Exercise the empty production inventory before any original is cleared. |

The browser suite proves the guest journey using test materials. #41/#42 verify the selected original in the actual public build. Q03/#47 gates distribution of real originals, including their first appearance in public Git. Keep uncleared originals private. Rights clearance for the public collection is independent of #21's functional acceptance.

## Answer contract

Use a labeled native single-line text field for numeric or single-line exact keys, and a textarea when an exact key contains LF. Both the expected answer and the independent response must be nonempty and expressible through that control. Require NFC for authored exact keys, LF for line breaks and reject CR or CRLF in keys. Preserve literal spaces. Cap keys and responses at 256 UTF-16 code units before comparison; report overflow without silent truncation.

| Strategy | Decision and feedback |
| --- | --- |
| Both | Empty input prompts for an answer. Preserve the editable response, announce one result and allow retry. Editing clears the previous result. |
| Numeric | Trim outer ASCII spaces. All spaces count as empty. Require optional ASCII plus/minus and decimal digits 0–9 in both key and response. Compare integer values without floating-point rounding. Zero and negative zero agree. For expected 7, ` +007 ` succeeds and `8` receives value guidance. For `1 000` explain how to remove the grouping space (test ASCII space, U+00A0 and U+202F), for `7,0` request whole-number notation, and for `−7` identify the ASCII minus to type. Decimals, exponents and expressions receive format feedback. Never evaluate expressions. |
| Exact | Compare the raw control value character for character, including case, whitespace and Unicode sequence. Never normalize the submission. Literal whitespace can be correct. Two unequal integer values receive value guidance. Equal integer values with different spelling receive format guidance. For other mismatches identify the first difference; make spaces, line endings and end of input visible. |

Report the first differing position as a 1-based line and column, counting Unicode code points and advancing the line after LF. Explain invisible differences in learner language. For expected `ą` (U+0105) and submitted `a` plus combining ogonek (U+0061 U+0328), mark line 1, column 1, explain that the pasted letter uses two characters and suggest retyping it. Diagnostic character names or Unicode codes can distinguish identical-looking glyphs. The verdict always uses the original strings.

Exact checking can assess an authored literal representation or known output. Executing a learner program and establishing its output are owned by #26. Expected strings belong to material data and survive language changes verbatim.

## 📝 UI/UX and compatibility

Use the Learning pattern, one prominent question, labeled native controls, keyboard-operable context disclosures, visible focus, and feedback linked to the field and announced once. On navigation move focus to the destination heading. Opening and closing context preserves the response and returns focus to the disclosure. Use the typed PL/EN UI catalogs for instructions, outcomes, recovery links and empty states. Resolve a missing English body as a complete Polish block with `lang="pl"`; keep English controls, the localized title and an explicit content-language label in both the listing and the activity. Apply the same language marking to scenario context and authored correction guidance inside localized feedback. Render authored strings as text nodes. Separate prose paragraphs at blank lines and retain authored spacing and line breaks in prompts, including literal output. The scenario’s optional worked example carries labeled example data. Use B06 data typography and preserve significant whitespace wherever program or output data is presented. [Design decisions B01/B04–B07 and P1](../design/references.md) · [Protected surfaces](../../BACKWARD_COMPATIBILITY.md)

| Hash under the deployment subpath | Behavior |
| --- | --- |
| `#/exercises` | Library lists scenarios and author-designated standalone activities once each, with localized kind and title. |
| `#/exercise/<id>` | Open the self-contained current activity. Reserve legacy `mineral-label` and preserve its exercise destination and localized heading until the programming task exists. A scenario-only activity ID, a scenario ID or an unknown ID shows the localized unavailable state with a library link. Scenario-only questions remain directly reachable at their member URLs. |
| `#/scenario/<id>` | Open shared setting and links to all available members in authored order. |
| `#/scenario/<id>/exercise/<activity-id>` | Resolve membership in the active release, then open the chosen question with shared context available. A missing scenario, member or invalid pairing offers a localized return to the library. |

Keep root, playground, progress and locale-storage behavior. Existing valid section links, browser Back/Forward, direct entry and refresh must work without server rewrites. A malformed hash retains the existing missing-page recovery. The URL carries navigation context. Resolve the attempt from the underlying material key. A checked programming variation may link to its task once #26 supplies a resolvable target. Omit unavailable optional variations at authoring time; reject dangling published links.

## 📝 Delta

### Capability: guest-reasoning-library

#### ADDED Requirement: Validate one material release (#44)

The build SHALL validate the selected collection and its pinned references before learner access.

##### Scenario: Broken or contradictory material

- WHEN a fixture duplicates an ID, omits its strategy, references an absent ID or revision, or disagrees with the independent answer
- THEN validation identifies the offending material and reason, exits unsuccessfully and prevents bundling that candidate.

##### Scenario: Independently reviewed material

- WHEN the selected collection (test fixtures or cleared originals) contains a self-contained question and a scenario with valid pinned activities, including one reused standalone item
- THEN validation accepts the release and the two entry paths resolve one activity record.

#### ADDED Requirement: Check and correct a direct attempt (#21)

The app SHALL let a guest answer a directly linked question locally and recover from a failed check.

##### Scenario: Signed answer and retry

- WHEN a clean browser directly opens a newly authored Polish question from the selected inventory and submits blank input, an expression, an incorrect integer and finally the independently expected integer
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
- THEN every member is directly reachable and checkable. Omitted rules, examples and program variations produce no dead controls.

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

One implementation PR may deliver #44, #21, #22 and #29 in dependency order. Keep each issue in its own commit or sequence of commits, identify the issue in each commit, and record its Delta acceptance results in the PR. For #29 keep the green characterization commit before the library change. Separate PRs remain possible. In either form each story needs its applicable approval and acceptance evidence. Apply the full SDLC review, validation, QA and merge gates to the final implementation head.

1. **#44 · Material contract.** Obtain reviewed examples, freeze schema and independent fixtures, add a build-time validation entry point, then require it in CI and the production build. Exercise the negative cases above, numeric/exact conflicts, missing locale blocks, unknown versions, ambiguous inverse examples at editorial review and revision mismatches within one candidate. Test the length boundary and one over. Keep the existing shell usable.
2. **#21 · Direct question.** Characterize current routing and locale behavior first. Use PR #16's Learning controls, resolve the activity ID, render the original prompt, retain the raw response and check both strategies. Independently derive cases for signs, zero, padding, large adjacent integers, Polish number formats, expression input, literal whitespace, CR rejection, composed/decomposed letters and a difference after a supplementary Unicode character or LF. Introduce the two build entries and fixture-marker checks here. Run the populated direct-link cases with storage denied and on a clean subpath load.
3. **#22 · Shared context.** Extend the test inventory with scenario members. Add scenario and member links with pinned membership checks. Verify arbitrary entry order, omitted extras, independent attempts for two members and a shared attempt for the same member reached from two contexts. Test an English shell with Polish-only material, locale changes after a wrong answer, Back/Forward and fresh state after reload. Add checked programming links only when #26 delivers its target.
4. **#29 · Freeze the exercise section.** Land a green characterization step before changing the view. Extend the cited shell browser suite with the current exercise section heading and description, missing-page recovery and legacy deep link on a production preview under a real nested deployment path. Record which placeholder assertions the Delta intentionally replaces.
5. **#29 · Library.** Add deterministic listing, localized empty and unavailable states, and a return path. Test scenario-only, scenario-kind and unknown IDs under the standalone route. Use keyboard alone to complete the #29 journey with two distinguishable entry types. Inspect focus, feedback announcements, both themes, PL/EN and reflow at 320 × 568. Add the second standalone item to the library journey and check the fixture URL on the production preview.
6. **Verify and archive.** For each delivered increment, exercise its normal entry point and achieve 100% statement, branch, function and line unit coverage per affected source file with unit-testable logic. Keep browser integration separate. Run the repository validation and production build. At implementation merge archive only the delivered Delta requirements into `.ai/specs/capabilities/guest-reasoning-library.md` and retain this dated spec. #28 takes durable progress, #30/#46 take publication and historical reads, and #41 owns the release collection.
