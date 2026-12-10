# Design handoff · Educational Core — Materials & Library

For the implementer of #44, #21, #22, #29 and later #28. The behaviour contract is the [spec](../../specs/2026-12-07-educational-core-materials-and-library.md). This file records only the UI decisions. Canonical fixture: "Trzy tace / żetony" (the input is the number of counters on one tray; EN noun "counters"; 4 → 12) ([audit rules](../references.md#accepted-resolutions)).

## Screens and references

| Journey | Storybook | Prototype | Issue |
| --- | --- | --- | --- |
| First visit and return | `screens-learning--home`, `--returning` | s06 | #28 (return), shell |
| Library: search, filter, empty, unavailable | `screens-learning--library`, `--unavailable` | s01, s04, "Empty library" preset | #29 |
| Standalone question: empty, format, wrong, correct | `screens-learning--exercise`, `patterns-learning--question`, `--retry` | s03 | #21 |
| Scenario and member, free order | `screens-learning--scenario`, `--scenario-member`, `patterns-learning--scenario` | s02 | #22 |
| New material revision | `screens-learning--revision` | Not shown | #21 |
| Academy path and lesson (not specified yet) | `screens-learning--academy`, `--lesson` | s20, s07 | #23/#25 |

## Components

| Need | Component |
| --- | --- |
| Page frame and navigation | `src/design-system/learner/LearnerShell.tsx`, `navigation.ts` |
| Home card (first step, then the first lesson) | `src/design-system/learner/LearnerHome.tsx`. Pass `lessonHref` only when the Academy route exists. |
| Question, scenario and retry layout | `src/components/patterns/Learning.tsx` |
| Answer field and button | `src/components/base/TextField.tsx`, `Button.tsx`. Use a native `<form>` so Enter submits. |
| Hints and shared context | `src/components/base/Disclosure.tsx` |
| Correct and wrong feedback | `src/components/product/Feedback.tsx` |
| Illustration | `src/design-system/learner/TrayFigure.tsx`. Its caption names box B only in the Lab and the Academy. |
| Library list | `stories/learning/LibraryCatalog.tsx`. Promote it to `src/` when #29 consumes it. |

## Interaction rules

- **Checking an answer:** a typed integer. Empty input gives a prompt. A non-integer gives a format message. A wrong value gives the author's targeted hint and keeps the value for editing. A correct value gives "Dobrze!" ("Well done!"). Editing clears the old feedback. Focus stays on the field after a correction message and moves to the feedback after a correct answer.
- **Every question is answerable** or visibly marked as a discussion prompt. Scenario example: "Jaka liczba kryje się pod A?" ("Which number is hidden under A?") → 4, with a hint and a closing sentence that links A to box A in the program (prototype s02).
- **Free order:** the scenario member list shows the type of each item (Pytanie / Lekcja / Program — Question / Lesson / Program) as its eyebrow and the title as the link.
- **After a correct answer:** offer the next member or a return to the scenario as a secondary link (finding 8 applies to Learning as well).
- **First visit:** one line of purpose, MemoryBox A, Step, then "Zacznij pierwszą lekcję" ("Start the first lesson") as the primary action.

## Academy (gap; implementation waits for a spec)

Rules already decided ([audit rules](../references.md#accepted-resolutions)):
- Predictions are typed.
- A wrong prediction keeps the state and gives a specific hint; nothing advances.
- The answer is revealed only after a correct attempt or an explicit hint.

The Storybook Lesson and prototype s07 demonstrate this. The rest needs a spec through om-spec-writing: lesson structure, progress, how lessons hand over to the Lab.

## Responsiveness, accessibility, localization

- No horizontal overflow at 320 px with 200% text. Break long words in headings with `overflow-wrap: break-word` and `hyphens: auto`, not `anywhere` (finding 14).
- A Polish-only body shown in the English interface carries a visible language label.
- Check both themes against the [token pairs](../tokens.md).

## Production versus simulation

- Material comes from the validated collection (#44). Prototype data and the Storybook fixtures are not content.
- Progress before #28 lives in memory; a reload starts fresh.

## Open design gaps

The following are open:
- Library item kinds, done/started marks and level (finding 13).
- Per-item sending status in Moje zadania (finding 11).
