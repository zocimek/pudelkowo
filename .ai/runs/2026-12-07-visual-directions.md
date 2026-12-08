# Visual directions for Pudełkowo (stage 1)

Goals: Present two complete visual directions (A Box table, B Programmer notebook) as working Storybook screens for the owner's choice. After approval, move the chosen direction into shared tokens, components, the design guide and s05/s06.
Specification: None. The owner brief in PR #52 sets the scenes and checks. A spec follows the owner's choice.
Status: in-progress

## 2026-12-07 · Two directions ready for owner comparison
Added prototypes/design-directions with home, editing, after-step and palette scenes per direction, driven by the s05 simulation, MemoryBox and ProgramOutput. Styles stay scoped to [data-direction] outside src/, so the token guard and shared roles are unchanged. Review stories only scan. Separate check stories drive Step, keyboard editing and printing, because a play function leaves the reviewer in its final state.
Zero-incomplete axe gate pitfalls: pseudo-element lids, glyph text, sticky overlap and single characters with their own background. Every story passed both theme runs. verify.mjs passed 2 × 7 stories × 320/390/1440 × light/dark × PL/EN. Root check and build passed. 49 Storybook cases ran per theme, and 94 catalog Playwright cases passed.
Next: the owner chooses a direction and palette; then write the migration spec for tokens, components, guide, reference story and s05/s06.
