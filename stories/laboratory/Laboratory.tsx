import type { Locale } from '../../src/locales'
import { Workspace } from './Workspace'
import { labText } from './copy'
import { taskMaterial, type MaterialVariant } from './taskMaterial'
import {
  initialRows,
  recordedTrace,
  recordedCases,
  recordedInputExamples,
  matches,
  type Row,
  type View,
  type Preset,
  type SaveState,
} from './fixtures'

export type LaboratoryProps = {
  locale: Locale
  initialView: View
  preset: Preset
  saveState: SaveState
  material?: MaterialVariant
  initialTaskOpen?: boolean
}
function observe(rows: Row[], input: string) {
  const frames = recordedTrace(rows, input)
  return {
    frames,
    error: matches(rows, 'error') && frames?.at(-1)?.next === 2,
    limit: matches(rows, 'limit'),
  }
}
export function Laboratory({
  locale,
  initialView,
  preset,
  material,
  saveState,
  initialTaskOpen,
}: LaboratoryProps) {
  const t = labText[locale]
  const task = taskMaterial(preset, locale, material)
  const rows = initialRows(preset)
  const branch = preset === 'branchTrue' || preset === 'branchFalse'
  const historical = preset === 'historical'
  const initialStep =
    initialView === 'execution' || historical
      ? preset === 'repaired'
        ? 3
        : branch || historical || preset === 'stopped'
          ? 2
          : ['limit', 'error', 'longValue'].includes(preset)
            ? 1
            : 0
      : 0
  return (
    <Workspace
      saveState={saveState}
      initialTaskOpen={initialTaskOpen}
      locale={locale}
      initialView={initialView}
      task={task}
      title={
        !task
          ? t.playground
          : preset === 'whitespace'
            ? t.spaceTask
            : branch
              ? t.branchTask
              : t.taskTitle
      }
      initialRows={rows}
      manualInput={
        preset === 'beforeRepair' || historical
          ? '9'
          : preset === 'branchTrue'
            ? '2'
            : rows.some((r) => r.op === 'read')
              ? '4'
              : ''
      }
      initialCaseInput={historical ? '2' : undefined}
      initialStep={initialStep}
      initialSignal={
        preset === 'historical' ||
        preset === 'stopped' ||
        preset === 'limit' ||
        preset === 'error'
          ? preset
          : 'ready'
      }
      initialCases={
        initialView === 'check' || historical
          ? recordedCases(rows, historical)
          : null
      }
      observe={observe}
      verdict={recordedCases}
      examples={recordedInputExamples}
      footer={t.demo}
      restoreRows={() =>
        initialRows(
          preset === 'empty' || preset === 'longProgram'
            ? 'scratch'
            : preset === 'incomplete' || preset === 'invalid'
              ? 'repaired'
              : preset,
        )
      }
      previousVersion={() => initialRows('beforeRepair')}
    />
  )
}
