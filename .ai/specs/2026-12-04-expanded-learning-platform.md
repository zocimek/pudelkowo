---
status: draft
created: 2026-12-04
authors: []
decision-makers: []
---

# Expand the MVP into an algorithm learning platform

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

Each slice can be demonstrated and accepted on its own. Priority indicates sequencing within the expanded MVP.

| Slice | Priority / dependency | Independent evidence before release |
|---|---|---|
| A. Reference execution | P0 / shell | Trace every confirmed instruction and boundary on the chosen edition. Verify Step/Run parity, Stop, limits, reset and literal whitespace on a phone. |
| B. Debugger and program shelf | P0 / A | Stop at a backward jump breakpoint twice, inspect changes, resume, save, export and reopen on another browser; reject a malformed file without losing a draft. |
| C. Activity runner and library | P0 / A for code | Publish a small original mixed pack. Exercise all ten response types, filter by level/type/topic, reveal hints and explain both a failed case and a valid alternative solution. |
| D. Academy and reference | P0 / A,C | Ship one complete beginner chapter and linked instruction example first. Open an editable copy, pass a fresh check and return to the lesson. Expand to ten chapters and nine guide entries after reference verification. |
| E. Local learning evidence | P1 / C,D | Resume an attempt, show a skill breakdown, explain a recommendation, earn a mastery badge, export, reset with confirmation and restore; reject corrupt/newer backups. |
| F. Author and transfer | P1 / B,C | Create two different activities with hints, cases and references; verify the references, preview without credit, order a collection and import it as a new copy on a second device. |
| G. Practice contests | P1 / C,E | Publish one mixed set. Change time allowance, save and reload mid-attempt, navigate unanswered items, submit or expire once, then retry a missed item without altering the score. Expand to six sets. |
| H. Offline release | P1 / A,C,D and PWA approval | Install over HTTPS where supported. Relaunch offline, complete a cached lesson, run a program, save locally and reopen. An uncached pack offers a clear recovery action. |
| I. Catalog and release audit | P1 / C–H | Count 100–150 unique original tasks across ten skills and ten formats. Verify references, graduated hints, PL/EN parity, six independently reviewed set assemblies and accessibility on keyboard, touch and mouse. |

## Risks

Content authorship and bilingual review may dominate engineering time. Batch publication by chapter and require an independent solve before counting an item. Version references so later edits do not change a historical score. Cap histories with visible retention rules and provide backup before reset. Sharing can disclose personal text typed into a program; preview exactly what leaves the device. Learner identity on shared devices remains ambiguous. Avoid recommendations that interpret several children's work as one child's ability.

## Open Questions

Choose the contest reference edition and oldest supported device. Approve local storage migration criteria, file formats/limits and the offline pack before implementation. Confirm whether shared devices need separate local workspaces, who reviews bilingual content, and the target retention period. Validate assumed reading level, timing defaults and optimization scoring with learners and teachers.

## Validation

Review each release gate above against the [clickable mockups](../../prototypes/index.html). These illustrate sample learner and author journeys. Catalog scale, complete curriculum, semantic compatibility, import hardening, timing reliability, installation and offline behavior require production acceptance tests.
