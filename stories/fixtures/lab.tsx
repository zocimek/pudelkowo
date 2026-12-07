import { useId, useState } from 'react'
import type { Locale } from '../../src/locales'
import { EditableInstruction } from './EditableInstruction'
import { operations, row, rowProblem, type Op } from '../laboratory/fixtures'
import {
  type Snapshot,
  type StepObservation,
} from '../../src/components/product/step'

export const program = ['Wczytaj do', 'Zwiększ', 'Jeżeli'] as const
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
export const steps: readonly StepObservation[] = [
  {
    previous: start,
    current: read,
    executed: { line: 1, name: program[0] },
    program,
  },
  {
    previous: read,
    current: increment,
    executed: { line: 2, name: program[1] },
    program,
  },
  {
    previous: increment,
    current: { ...increment, next: 2, branch: true },
    executed: { line: 3, name: program[2] },
    program,
  },
]
export const terminal: StepObservation = {
  previous: read,
  current: { ...read, output: '3', next: null },
  executed: { line: 2, name: 'Wypisz pudełko' },
  program: ['Wczytaj do', 'Wypisz pudełko'],
}
export const exactOutput = '  3  4 \n\n5\n'

export function RowFields({
  locale,
  initial,
  line = 1,
  onEdit,
}: {
  locale: Locale
  initial: string
  line?: number
  onEdit?: () => void
}) {
  const problemId = useId()
  const [values, setValues] = useState(() =>
    row(
      (Object.keys(operations) as Op[]).find(
        (op) => operations[op] === initial,
      )!,
      String(line),
    ),
  )
  const targets = program.map((_, i) => row('read', String(i + 1)))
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
