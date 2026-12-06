import { useState } from 'react'
import { labCopy } from '../../src/locales/lab'
import type { Locale } from '../../src/locales'
import { Select } from '../../src/components/base/Select'
import { TextField } from '../../src/components/base/TextField'
import {
  letters,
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
  current: { ...read, output: ' 3 \n', next: null },
  executed: { line: 2, name: 'Wypisz pudełko' },
  program: ['Wczytaj do', 'Wypisz pudełko'],
}
export const exactOutput = '  3  4 \n\n5\n'

export function RowFields({
  locale,
  initial,
}: {
  locale: Locale
  initial: string
}) {
  const c = labCopy[locale]
  const [opcode, setOpcode] = useState(initial)
  const [box, setBox] = useState('A')
  const [source, setSource] = useState('number')
  const [operand, setOperand] = useState('1')
  const [other, setOther] = useState('B')
  const [comparison, setComparison] = useState('=')
  const [yes, setYes] = useState('2'),
    [no, setNo] = useState('END')
  const choices = (values: readonly string[]) =>
    values.map((value) => ({ value, label: value }))
  const targets = [
    ...choices(['1', '2', '3']),
    { value: 'END', label: c.finish },
  ]
  return (
    <>
      <Select
        label={c.opcode}
        options={choices(program)}
        value={opcode}
        onChange={setOpcode}
      />
      <Select
        label={c.destination}
        options={choices(letters)}
        value={box}
        onChange={setBox}
      />
      {opcode !== 'Wczytaj do' && (
        <>
          <Select
            label={c.source}
            value={source}
            options={[
              { value: 'number', label: c.constant },
              { value: 'box', label: c.destination },
            ]}
            onChange={setSource}
          />
          {source === 'number' ? (
            <TextField
              label={c.operand}
              value={operand}
              onChange={setOperand}
            />
          ) : (
            <Select
              label={c.operand}
              value={other}
              options={choices(letters)}
              onChange={setOther}
            />
          )}
        </>
      )}
      {opcode === 'Jeżeli' && (
        <>
          <Select
            label={c.comparison}
            value={comparison}
            options={choices(['=', '≠', '<', '>'])}
            onChange={setComparison}
          />
          <Select
            label={c.whenTrue}
            value={yes}
            options={targets}
            onChange={setYes}
          />
          <Select
            label={c.whenFalse}
            value={no}
            options={targets}
            onChange={setNo}
          />
        </>
      )}
    </>
  )
}
