import { useId, useState } from 'react'
import type { Locale } from '../../src/locales'
import { EditableInstruction } from './EditableInstruction'
import {
  sentence,
  row,
  rowProblem,
  type Op,
  type Row,
} from '../laboratory/fixtures'
import {
  type Snapshot,
  type StepObservation,
} from '../../src/components/product/step'

export const program: Row[] = [
  row('read', '1'),
  { ...row('add', '2'), box: 'A', source: { kind: 'number', value: '1' } },
  {
    ...row('condition', '3'),
    box: 'A',
    compare: '>',
    source: { kind: 'number', value: '3' },
    yes: '2',
  },
]
export const start: Snapshot = {
  boxes: { A: 0, B: 0, C: 0, D: 0 },
  consumed: 0,
  output: '',
  next: 1,
  branch: null,
}
const read: Snapshot = {
  boxes: { A: 3, B: 0, C: 0, D: 0 },
  consumed: 1,
  output: '',
  next: 2,
  branch: null,
}
const increment: Snapshot = { ...read, boxes: { ...read.boxes, A: 4 }, next: 3 }
export function patternSteps(locale: Locale): StepObservation[] {
  const names = program.map((r) => sentence(r, program, locale))
  const snapshots = [
    start,
    read,
    increment,
    { ...increment, next: 2, branch: true },
  ]
  return names.map((name, index) => ({
    previous: snapshots[index]!,
    current: snapshots[index + 1]!,
    executed: { line: index + 1, name },
    program: names,
  }))
}
export function terminal(locale: Locale): StepObservation {
  const rows = [row('read', '1'), { ...row('print', '2'), box: 'A' }]
  const names = rows.map((r) => sentence(r, rows, locale))
  return {
    previous: read,
    current: { ...read, output: '3', next: null },
    executed: { line: 2, name: names[1]! },
    program: names,
  }
}
export const exactOutput = '  3  4 \n\n5\n'

export function RowFields({
  locale,
  initial,
  line = 1,
  onEdit,
}: {
  locale: Locale
  initial: Op | Row
  line?: number
  onEdit?: () => void
}) {
  const problemId = useId()
  const [values, setValues] = useState(() =>
    typeof initial === 'string' ? row(initial, String(line)) : initial,
  )
  const targets = program
  const issue = rowProblem(values, targets, locale)
  return (
    <>
      <EditableInstruction
        locale={locale}
        r={values}
        rows={targets}
        index={line - 1}
        problemId={problemId}
        onEdit={(patch) => {
          setValues((current) => ({ ...current, ...patch }))
          onEdit?.()
        }}
      />
      {issue && (
        <span id={problemId} lang={locale} data-field-error="">
          {issue}
        </span>
      )}
    </>
  )
}
