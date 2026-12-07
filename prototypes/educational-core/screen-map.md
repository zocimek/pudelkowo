# Explore a scenario · Lesson 07 screen map

**Approved by the Product Owner on 2026-12-07.** Can a school-age guest find a question, understand it, choose an activity, check a response and correct it without a parent's help? Start in the library or follow a member or standalone link. Success in the observation means the learner makes those choices and returns to a previous question independently. Record where help was needed.

The [brief](../../.ai/specs/product-brief.md) supplies the flow and decisions D02, D03, D06, R01, R05 and R06. The [Educational Core Delta](../../.ai/specs/2026-12-07-educational-core-materials-and-library.md) bounds this increment. The [backlog](../../.ai/specs/backlog.md) connects it to four stories. The [family account](../../.ai/specs/research/interviews/family-contest-practice.md) motivates the research question. Q01/Q04 remain open until observations are available.

## Screen inventory

| ID | Screen | Role | Counted states | Story and observable acceptance | Design system |
| --- | --- | --- | --- | --- | --- |
| s01 | Exercise library | Guest | Populated, empty | E08-S09 (#29). Keyboard users can distinguish a scenario from a standalone question by localized kind and title, open either in authored order and return. Empty inventory gives a localized explanation. | Semantic headings and lists of native links, surface and focus tokens |
| s02 | Scenario | Guest | Shared setting with rules and worked example, setting and members only | E08-S02 (#22). Choose either member first. A minimal scenario still exposes every member. Optional sections appear only when supplied. | Heading, prose, Disclosure, native activity links, data typography for example values |
| s03 | Question | Guest | Fresh, edited draft, checked empty, checked malformed, checked wrong value, checked correct | E08-S01 (#21), E08-S02 (#22). Direct entry opens one question. Check announces one actionable result. Editing clears it. Revisiting restores raw input and its current result by activity ID and revision. | Learning, TextField, Button, Disclosure for scenario context, Feedback |
| s04 | Material unavailable | Guest | Unresolved material or membership | E08-S09 (#29). An unknown item, scenario-only item opened as standalone, wrong kind or invalid pairing gives a localized recovery link to s01. | Heading, explanatory text, native library link |

**4 screens, 11 primary states, 0 unresolved product decisions required to build.** Locale, theme, entry point, open disclosure and response strategy are independent dimensions exercised below. The reviewer operates the same guest simulation. #44 supplies the future material contract. For this prototype its relevant evidence is a stable revision, a shared reference and independently derived answers.

## Transitions and manual rehearsal

| Start and action | Expected destination or outcome |
| --- | --- |
| s01 → choose the scenario → choose its second question | s02 → s03 inverse. All questions are available immediately. |
| Open a member directly, type an answer, expand and collapse context | s03 throughout. Context includes supplied rules and example. Retain the draft and disclosure focus. |
| From s03 return to s02, choose another member, then revisit the first | Restore each member's own draft or checked result. Move focus to the destination heading on navigation. |
| Check the shared member, visit s01, choose its standalone entry | Same s03 response and feedback, with sufficient information in the standalone prompt. Also exercise the reverse path. |
| Open a standalone link directly, check empty, malformed, wrong and correct input; edit after success | Keep one editable field. Clear the stale result on the first edit, even if the learner later restores the old spelling. Check again to obtain a new result. |
| Switch PL → EN during a wrong attempt; return to PL | Preserve the raw answer, relabel the result. For Polish-only material show English title, visible language label and a complete Polish block marked as Polish in listing/detail as applicable, including context and correction guidance. |
| Open a missing member → choose library | s04 → s01. Exercise empty inventory separately. |
| Navigate between two questions, use browser Back and Forward, then reload the member URL | Restore destination, entry context and current attempt on history traversal. Reload keeps the destination and starts a fresh attempt. Check reviewer Back separately. |

Reviewer presets: populated library, empty library, full scenario, minimal scenario, direct inverse question, shared standalone question, exact question and unavailable link. Screen picker uses s01–s04. PL/EN and light/dark switches exercise each view. Reset clears simulated attempts and returns to the populated library. Scope reset to the simulation so review threads survive. Learners reach each response state by typing and checking. Presentation hides reviewer controls during observation.

## Rehearsal data

Synthetic test fixtures for this experiment, separate from the public learning inventory under Q03/#47. One guest, no account and no clock. Each material starts at revision 1.

| ID | Entry / content | Independent answer and checks |
| --- | --- | --- |
| demo-trays | Scenario. Each tray holds three counters. Members in order: total, inverse. Example: two trays hold six counters. Minimal preset retains setting and both members, omitting optional rules and example. | 3 + 3 = 6. Both questions depend only on the stated setting or their own text. |
| demo-total | Scenario-only forward calculation. Four full trays; how many counters? PL and EN. | 3 + 3 + 3 + 3 = 12. Numeric: 11 is incorrect. |
| demo-trays-needed | Shared inverse, also listed independently. Each full tray holds three counters. How many full trays hold exactly 21 counters? Polish body, PL and EN titles. | Seven groups of three exhaust 21; six give 18 and eight give 24. Numeric: blank, “3+4”, “8”, then “ +007 ” exercise entry, format, value and success. |
| demo-lock | Different standalone logic question. A three-digit lock starts with two zeros. Its last digit is one less than eight. Type the full code. PL and EN. | Last digit 7 and fixed prefix 00 give exactly “007”. Exact: “7” needs spelling guidance, “008” needs value guidance, “007” succeeds. A trailing space changes the answer. |

## Specification and design gaps

All four screens map to a Delta criterion. The specification already settles free order, fallback language, direct links, comparison strategy, shared attempts and reload. The wider brief's programming variation has no destination in this increment. The remaining research question is whether a child finds and uses the context link unaided. Record the child's actions before proposing a requirement change.

The [component catalog](../../docs/design-system.md) has no dedicated library row or unavailable-material pattern. Compose headings, text and links from existing tokens. Header includes fixed links to the production playground and progress sections. Use a minimal prototype heading and library navigation where that contract cannot serve the flow. TextField supplies an alert for errors and Feedback supplies a live status. Use one announcement per check and verify its association with the field. The demo exact key fits a single-line input.

## Build and verification plan

0. Approve this map, fixtures and simulation boundary. Use one task journal for the PR. The neutral revision has its own required artifact manifest and evidence.
1. Run om-mockup-prototype against the brief with flow “Explore a scenario” and slug educational-core. Build [revision 001](../discovery/educational-core/revision-001/index.html) under the configured prototypes directory, walk it in agent-browser and record actual results. Then build s01 → s02 → s03, standalone entry and recovery, with React, strict TypeScript, Tailwind and existing root Vite. Planned command from the repo root: `npm exec -- vite prototypes/educational-core --host 127.0.0.1 --port 4177 --strictPort`. Confirm the working command and URL in the prototype README.
2. Integrate the course engine from a Git-ignored local copy. Give the HTML educational-core and s01 as its prototype and start IDs. Import comments and engine scripts, engine styles and a semantic-token bridge. Mount toolbar, screen navigation and all four sections with metadata, frames and notes before calling the engine start hook. The engine selects visible sections; the prototype carries material identity and entry context in the URL. The engine replaces the hash and keeps screen-only Back history. Verify direct URLs, two different visits to s03, native Back/Forward, reviewer Back and comment anchors together. Add the mapped presets, transient attempts and typed PL/EN messages.
3. Walk every inventory row and transition at 320 × 568, 768 and 1440 widths, both themes and locales. Verify keyboard order, destination focus, control names, a single feedback announcement, enlarged text, presentation, hotspots, map, comment threads and Markdown export. Check the production bundle for fixture and engine leakage. Run the configured check, browser and Storybook gates, build and coverage. Record actual outcomes and native GitHub evidence for the reviewed head.
4. Leave the local preview running for the child observation. Ask the observer to record independent steps, retries and any assistance without identifying details. Wait for actual feedback. Map each finding to a screen, issue and proposed acceptance criterion or reason to decline. Obtain owner approval before changing requirements, then update the same prototype and spec, request independent current-blob review and verify the single PR.
