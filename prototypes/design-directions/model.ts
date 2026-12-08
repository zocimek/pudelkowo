import { useMemo, useState } from 'react'
import {
  arrange,
  replaceOperation,
  samples,
  simulate,
  type Box,
  type Row,
} from '../educational-core/program'
import type { Translate } from './copy'

// The shared example for both proposals. Execution uses the s05 simulation.
export const demoProgram: readonly Row[] = [
  ['Ustaw', 'B', '2'],
  ['Zwiększ', 'B', '7'],
  ['Wypisz pudełko', 'B'],
]
export type Field = 0 | 1 | 2
export type Editing = { line: number; field: Field } | null

export const usesNumber = (op: Row[0]) =>
  op === 'Ustaw' || op === 'Zwiększ' || op === 'Zmniejsz' || op === 'Jeżeli'
// Jeżeli keeps its operand in position 3 of the s05 row.
export const numberIndex = (op: Row[0]) => (op === 'Jeżeli' ? 3 : 2)

export function plain(row: Row, t: Translate) {
  const [op, box] = row
  if (op === 'Skocz do')
    return op + ' ' + (row[1] === 'end' ? t('end') : row[1])
  if (op === 'Jeżeli') return op + ' ' + box + ' ' + row[2] + ' ' + row[3]
  if (op === 'Ustaw') return op + ' ' + box + ' ' + t('toValue') + ' ' + row[2]
  if (op === 'Zwiększ' || op === 'Zmniejsz')
    return op + ' ' + box + ' ' + t('byValue') + ' ' + row[2]
  return op + ' ' + box
}

export function useWorkshop(initialSteps = 0) {
  const [rows, setRows] = useState<readonly Row[]>(demoProgram)
  const [keys, setKeys] = useState(() => demoProgram.map((_, i) => i))
  const [nextKey, setNextKey] = useState(demoProgram.length)
  const [index, setIndex] = useState(initialSteps)
  const [selected, setSelected] = useState(-1)
  const [editing, setEditing] = useState<Editing>(null)
  const { frames, fault } = useMemo(() => simulate(rows, 0), [rows])
  const cursor = Math.min(index, frames.length - 1)
  const frame = frames[cursor]!
  const previous = frames[cursor - 1]
  const executed = previous?.next ?? null

  function restructure(order: number[], select: number, inserted?: Row) {
    setKeys(order.map((i, n) => (i === -1 ? nextKey + n : keys[i]!)))
    setNextKey(nextKey + order.length)
    setRows(arrange(rows, order, inserted))
    setSelected(select)
    setEditing(null)
    setIndex(0)
  }
  const order = rows.map((_, i) => i)
  return {
    rows,
    keys,
    frame,
    previous,
    executed,
    next: frame.next,
    fault,
    selected,
    editing,
    ended: frame.next === null,
    select(line: number) {
      setSelected(line === selected ? -1 : line)
      setEditing(null)
    },
    edit(line: number, field: Field) {
      setSelected(line)
      setEditing({ line, field })
    },
    close() {
      setEditing(null)
    },
    update(line: number, field: Field, value: string) {
      const row = rows[line]!
      let replacement: Row
      if (field === 0) replacement = replaceOperation(row, value as Row[0])
      else {
        const position = field === 2 ? numberIndex(row[0]) : 1
        replacement = row.map((part, n) =>
          n === position ? value : part,
        ) as unknown as Row
      }
      setRows(rows.map((r, n) => (n === line ? replacement : r)))
      setIndex(0)
    },
    move(from: number, to: number) {
      if (to < 0 || to >= rows.length) return
      const moved = order.filter((i) => i !== from)
      moved.splice(to, 0, from)
      restructure(moved, to)
    },
    remove(line: number) {
      restructure(
        order.filter((i) => i !== line),
        Math.min(line, rows.length - 2),
      )
    },
    insert(op: Row[0]) {
      const at = selected < 0 ? rows.length : selected + 1
      const added = [...order]
      added.splice(at, 0, -1)
      restructure(added, at, samples[op])
    },
    step() {
      setEditing(null)
      setIndex(cursor + 1)
    },
    reset() {
      setIndex(0)
    },
  }
}
export type Workshop = ReturnType<typeof useWorkshop>

// The visible effect of the last executed line, derived from two snapshots.
export function effectOf(w: Workshop, t: Translate) {
  if (!w.previous || !w.executed) return ''
  const [op, target] = w.rows[w.executed - 1]!
  if (op === 'Wypisz pudełko')
    return t('printed', { v: w.frame.output.slice(w.previous.output.length) })
  if (op === 'Jeżeli' || op === 'Skocz do')
    return w.next === null ? t('finished') : t('goTo', { n: w.next })
  const box = target as Box
  return box + ': ' + w.previous.boxes[box] + ' → ' + w.frame.boxes[box]
}
