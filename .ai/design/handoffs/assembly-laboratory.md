# Design handoff · Assembly Laboratory

For the implementer of #45, #24 and #26. The behaviour contract is the [spec](../../specs/2026-12-07-assembly-laboratory.md), including the instruction language and the execution contract. The [Laboratory workspace decision](../references.md#laboratory-workspace) was amended on 2026-12-09 for narrow screens.

## Blockers

- **#5 runtime go/no-go and #45 conformance fixtures** gate any real execution.
- **Q02** gates disputed semantics.
- Until then, Storybook's traces and the prototype's `program.ts` (`simulate`, `caseResults`, used by `LiveLab.tsx`) are prototype-only and must not be used as interpreter oracles.

## Screens and references

| Journey                                                       | Storybook                                                                                                     | Prototype                    | Issue      |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------- | ---------- |
| Assigned task, Build                                          | `screens-laboratory--build`, `--extended-task`, `--collapsed-task`, `--conditional-program`, `--long-program` | s05                          | #24        |
| Standalone Lab                                                | `screens-laboratory--empty-program`                                                                           | s19                          | #24        |
| Execution: Step, Play, Run, Stop, Reset; branch, limit, error | `screens-laboratory--execution`, `patterns-lab--first-step`, `--jump`, `--empty-input`                        | s05 Execution, presets F2–F6 | #24        |
| Check, replay a case, repair, stale result                    | `screens-laboratory--check`, `--repair-walkthrough`                                                           | s05 Results, F1              | #26        |
| Draft status (D09)                                            | `screens-laboratory--draft-status`                                                                            | s09 presets                  | #24, shell |

## Components

| Need                                     | Component                                                                                                                                                |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Instruction row, operands, palette, drag | `src/components/product/InstructionRow.tsx`, `InstructionFields.tsx`, `OperandField.tsx`, `InstructionPalette.tsx`, `ProgramDrag.tsx`, `programOrder.ts` |
| Task disclosure                          | `src/components/product/TaskInstructions.tsx`. The workspace composition is in `stories/laboratory/Workspace.tsx` and `taskMaterial.tsx`.                |
| Execution controls                       | `src/components/product/ExecutionControls.tsx`                                                                                                           |
| Step effect and next line                | `src/components/product/StepSummary.tsx`, `step.ts`                                                                                                      |
| Boxes A–D and output                     | `MemoryBox.tsx`, `ProgramOutput.tsx`                                                                                                                     |
| Results                                  | `stories/laboratory/Results.tsx`. Promote it to `src/` with #26.                                                                                         |
| Lab layout                               | `src/components/patterns/Lab.tsx`                                                                                                                        |

## Interaction rules

| Area            | Rule                                                                                                                                                                                                                                                                                                                                                           |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Task disclosure | Opens on first entry. Below md, Execution and Results open collapsed unless the learner toggled it. An explicit choice persists across tabs.                                                                                                                                                                                                                   |
| Palette         | Activating an entry appends the instruction and focuses the new line. Dragging places it at the marked gap. Escape, a drop outside the program or a drop at the original position preserves the draft.                                                                                                                                                         |
| Step            | Step from Build opens Execution and moves focus to the "Efekt kroku" ("Step effect") heading; a Step inside Execution keeps focus on Step. The effect names the executed line, its box change and the next line. A read says, for example, "wczytano 4 z danych wejściowych" ("read 4 from the input"). A jump shows its destination even when no box changes. |
| Results         | The child sees "Sprawdzono na tym urządzeniu" ("Checked on this device") with a "Co to znaczy?" ("What does this mean?") disclosure for R08. Each case shows input, expected and received values. Input has no quotation marks unless "Pokaż białe znaki" ("Show whitespace") is on. The four R08 statuses stay distinct.                                      |
| Starter program | If the author ships a deliberately incomplete starter, show the author's note above the program (finding 10; needs a field in the material model).                                                                                                                                                                                                             |

## Responsiveness, accessibility, localization

- **Short phone (320 × 568):** after Step, the executed line, its effect and the next line are visible without scrolling.
- **Keyboard path:** Step is reachable before the editor rows.
- **Language switch:** switching PL/EN keeps the draft and row IDs. Instruction names follow the [instruction language](../../specs/2026-12-07-assembly-laboratory.md#instruction-language) rules.
- **Touch and pointer targets:** follow the compact-editor rules in the [token contract](../tokens.md).

## Production versus simulation

| Simulated (not shipping)                                                                 | Production                                        |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Prototype `program.ts`, `workspaceProgram.ts` and the session presets in `simulation.ts` | Shared core in a dedicated worker (src/AGENTS.md) |
| Storybook trace fixtures and "Szkic w pamięci" ("Draft in memory") labels                | D09 storage states                                |
| Case results computed in the page                                                        | Check through the same core as Step and Run       |

## Open design gaps (owner-approved to resolve within these stories)

1. Primary action after a failed check: replay the first failing case (finding 8).
2. An authored hint in the task (finding 8).
3. Toolbar density, with Stop visible only while running (finding 9).
4. The default input equals the example input (finding 6).
