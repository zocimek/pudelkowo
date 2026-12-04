---
status: draft
created: 2026-12-04
authors: []
decision-makers: []
---

# Expand the MVP into an algorithm learning platform

> ⚠️ Superseded by `.ai/specs/2026-12-04-full-stack-foundations.md` (2026-12-04) — sections: Proposed Design (bundled topic assets as the sole catalog delivery path and the exclusion of a hosted database), Alternatives (hosted content service outside the release), Shared evaluation contract and architecture impact (worker-only final evaluation and static packs plus CI as the entire publication path). See the successor for the proposed replacement and its review status.

## Summary

The requested release expands the playground into a bilingual academy for independent and supported learning. The [product concept](../../docs/product-concept.md) owns the screen map, curriculum, exercise taxonomy, original content budget, contest blueprints and success criteria. This change record owns the delta, delivery backlog and architecture proposals.

## Problem

The shipped React shell recognizes four screen types and persists the locale. The original clickable prototype supports execution, three code-writing challenges and simple completion counts. Neither establishes competition conformance. The previous delivery plan kept material transfers, additional languages and teacher-curated collections for later. The expanded MVP brings transfers and collections forward, requires PL and EN at release, and adds instruction, assessment, history, and offline installation. Existing setup, engineering rules and tests remain the baseline. [Shell routes](../../src/routes.ts) · [Engineering standards](implemented/2026-12-04-engineering-standards.md)

## Goals and Non-Goals

Deliver learning, experimentation, creation and private assessment on one device. The content target is a release scope, not a claim that the prototype contains 120 tasks or that any imported material is official. Preserve the existing exclusions in the product concept. Plan for small public releases leading to the full MVP.

## Proposed Design

One content catalog should supply revisioned activity IDs, skill tags, localized explanations, hints, examples, allowed response shape and grading policy. Lessons, sets and recommendations reference IDs and revisions. The same activity renderer accepts a learning, preview or timed context. Context controls hint availability and persistence; preview attempts must not earn learner credit. Executable activities share one worker, validator, input model, trace, console diff and reference runner. Non-code activities use bounded declarative checks. A common attempt result records the activity revision, response, outcome and local evidence of learning. Never execute author-provided script or HTML.

| Existing decision | Impact and recommendation for approval |
|---|---|
| Static React/Vite/TypeScript/Tailwind, hash links, one npm package | Retain. Bundle topic-sized content assets with the static release. Filter catalog metadata locally. Add feature screens inside the existing structure as journeys arrive. |
| Worker interpreter and run budgets | Retain. Add stop/resume commands and row-ID breakpoints; on continue skip the current breakpoint once. Cap the trace ring and mark discarded history. Reset budgets only on a fresh run. Use the same measured step count for optimization grading. |
| Small localStorage drafts | **Reconsider.** Many attempts, named programs, author packs and contest snapshots require bounded retention and multi-record writes. Measure a representative library on a school phone. Recommend browser IndexedDB for these records if synchronous writes or quota make localStorage unsuitable. Retain the tiny locale key. Review schema, limits, atomic migration and recovery before implementation. This proposal adds no hosted database. |
| Cold offline launch previously excluded | **Approve an installable static PWA.** Add a manifest and same-origin service worker. Explicitly prepare shell, worker, both locales, guide and a starter pack. Show readiness only after the complete version downloads. Serve matching shell/content versions on offline relaunch, preserve user records on upgrade, and explain uncached chapters. Test interrupted caching, update and storage eviction. |
| Sharing via public site | **Approve file-based sharing first.** Versioned, size-limited plain-data files for programs/tasks/sets; offer OS file sharing when supported and download/import everywhere. Recipient previews untrusted fields and referenced tasks before saving a new local copy. Export personal progress separately, explicitly. Consider short payload fragments only after measuring URL size and privacy trade-offs. No upload, short-link service or public gallery is required. |
| Browser-visible test cases | Suitable for practice. Persist the deadline and responses after each change, derive remaining time on reload, and freeze one scored snapshot at finish/expiry. Offline clock changes are acceptable limitations of private training. |

## Alternatives

Keeping four screens would cost least and still support isolated practice; it leaves no teaching sequence or author workflow. Building separate engines per module would let teams iterate independently but introduces divergent grading. Prefer shared response types and policies. A hosted content service would help live publishing and revocation, capabilities outside this release; reviewed static content and explicit file transfers cover the stated needs.

## Delivery backlog and release gates

Priorities sequence delivery; all three are in the complete expanded MVP. The first public release is Polish-first. Proposed small-release gate: **12 original reviewed tasks**, all nine documented instructions verified against the chosen edition, and one independently authored exercise that a learner can solve from a clean browser without registration. Count a task once across translations, sets and lessons.

| Order | Priority and dependency | Release evidence |
|---|---|---|
| 1. Reference interpreter, playground and debugger | P0 / shell | Pass edition-specific traces; test Step/Run parity, bounded execution, stop/reset, input, whitespace, box changes, taken jumps and read-only inspection. |
| 2. Open material format, validator and library | P0 / 1 for executable cases | Publish the first Polish pack with stable IDs, revisions, attribution, approved open licenses, examples and reference solutions. A deliberately broken case fails CI. Every task has immediate local feedback. |
| 3. Creator and public release | P0 / 2 | From a blank form, write a prompt, two cases and a reference, preview a failure and success, save and reopen the task. Ship the code under an approved open-source license, publish author instructions, and accept a sample content PR. Guest access throughout. |
| 4. Varied practice and academy | P1 / 1–3 | Deliver ten chapters, eleven exercise types including a validated counterexample, optional efficiency targets and explanations. Ship the linked interactive instruction guide. Verify rewind and resumed execution match a fresh run. |
| 5. Portable programs, sets and learning evidence | P1 / 2–3 | Transfer and validate a program and creator set between devices. Inspect skill coverage, saved solutions and recommendation rationale; confirm reset and restore. Publish six practice sets with configurable deadlines, scoring and private retries. |
| 6. Complete expanded MVP | P2 refinements after P1 | Audit 100–150 unique original tasks (target 120), all ten chapters and six sets. Complete English materials, richer private statistics and optional learning badges. Provide installability and basic offline preparation; extend cached coverage and test upgrade/eviction. PWA design still requires approval. |

### Open library and author workflow

Use versioned, plain data for both built-in and imported materials. A record carries schema version, stable kebab-case ID, content revision, locale availability, skill/level/type, prompt, response specification, input domain, cases, graduated hints, reference, explanation, author credit, provenance and license identifier. Preserve revision on export; refer to ID plus revision from sets and attempts. Separate the code license from the educational content license. Propose MIT for original code and CC BY 4.0 for original redistributable materials, subject to owner approval and rights checks. Export attribution and change notices with the pack. Private drafts must not silently acquire a public license. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

Author guide at P0: include one minimal record, edit-and-preview steps, how to add a boundary case and run validation, attribution examples, and a PR checklist. CI must reject unknown schema variants, duplicate IDs, broken links, conflicting outputs for identical inputs, out-of-domain or over-budget cases, missing license/credit and reference mismatches. Run executable references on every case and require at least one known witness for counterexample tasks. For optimization goals verify that an example can meet each advertised target. Explain whether targets can be achieved together.

A human reviewer independently solves the item, checks reading load, hint progression, ambiguity, rights and plausible alternative answers. An AI-assisted draft follows the same gates; record assistance in provenance, verify examples independently and assign a human maintainer. A passing reference only establishes internal consistency. Keep unrevised AI output out of the published catalog. Community collaboration happens through repository PRs; learners need no account.

### Shared evaluation contract and architecture impact

Use a tagged response (program, literal output, box values, sequence, choice, puzzle value or witness input) and a small set of pure graders behind one attempt result. Program writing, debugging, filling gaps, executable ordering, optimization and patterns can reuse the same bounded runner. Predictions compare a submitted value/text with a reference trace; program selection and non-code puzzles use declarative acceptable answers. Counterexamples validate the input domain and compare the faulty and reference programs from fresh states. In the first version only two completed, unequal outputs prove a witness; timeouts and reference errors get distinct diagnostics. Limit case generation to authored finite domains or explicit fixtures.

Keep correctness, per-case evidence, optional quality metrics, localized hint/explanation keys and score separate in the result. Academy and library may record learning, creator previews are isolated, and contests freeze policy and delay explanations until review. No plugin registry, dynamic checker code, new service, or framework is needed. Use worker trace deltas plus a bounded checkpoint buffer if phone measurements justify rewind; include input cursor and output length. Production replay must preserve cumulative resource limits. Static validated content packs and CI are sufficient for community publication. Existing local-storage and PWA proposals still await approval.

## Risks

Content authorship and bilingual review may dominate engineering time. Batch publication by chapter and require an independent solve before counting an item. Version references so later edits do not change a historical score. Cap histories with visible retention rules and provide backup before reset. Sharing can disclose personal text typed into a program; preview exactly what leaves the device. Learner identity on shared devices remains ambiguous. Avoid recommendations that interpret several children's work as one child's ability.

## Open Questions

Choose the contest reference edition and oldest supported device. Approve local storage migration criteria, file formats/limits and the offline pack before implementation. Confirm whether shared devices need separate local workspaces, who reviews original Polish materials and subsequent translations, and the target retention period. Validate assumed reading level, timing defaults and optimization scoring with learners and teachers.

## Validation

Review each release gate above against the [clickable mockups](../../prototypes/index.html). These illustrate sample learner and author journeys. Catalog scale, complete curriculum, semantic compatibility, import hardening, timing reliability, installation and offline behavior require production acceptance tests.
