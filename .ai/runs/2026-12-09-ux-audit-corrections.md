# UX audit corrections and design handoffs

Goals: Audit Storybook, the Orbita prototype and production in a real browser. Apply the Product Owner-approved corrections (findings 1, 3, 4, 5, 7, 17). Publish the three design implementation handoffs. The header profile change (finding 2) ships separately after #67.
Specification: None (design contracts: [audit](../design/2026-12-09-ux-audit.md), [handoffs](../design/handoffs/))
Status: in-progress

## 2026-12-09

- **Scope:**
  - Browser audit of Storybook, the Orbita prototype and production. Report in [the audit](../design/2026-12-09-ux-audit.md).
  - Owner-approved corrections in `src/design-system/learner/LearnerHome.tsx`, `stories/learning`, `stories/laboratory` and `prototypes/educational-core` (findings 1, 3, 4, 5, 7, 17).
  - [Handoffs](../design/handoffs/) and the [Laboratory workspace amendment](../design/references.md#laboratory-workspace).
- **Decisions:**
  - The header profile button (finding 2) waits for #67 to merge.
  - The inverse exercise keeps 3 tokens per tray (21 → 7).
  - Stale prototype verify steps ("Utwórz konto pokazowe", 15 screens) were already failing at HEAD and now follow the current flow.
- **Verification:**
  - `npm run check` and `npm run build` pass.
  - The implementer reports `test:e2e` (18) and `test:storybook` (269) passing.
  - All nine prototype verify scripts, prototype `tsc` and vitest (100% coverage) pass.
  - Coordinator browser check: Home → first lesson, s02 typed question, and Lab at 320 × 568 with the task collapsed and the effect visible after Step.
- **Next:** Codex Astra review, PR, then the header follow-up after #67.
