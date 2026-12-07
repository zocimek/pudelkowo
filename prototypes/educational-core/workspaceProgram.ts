import {
  row,
  type Op,
  type Row as EditorRow,
} from '../../stories/laboratory/rowModel'
import { letters } from '../../src/components/product/step'
import type { Row } from './program'

export const opcodes = {
  'Wczytaj do': 'read',
  Zwiększ: 'add',
  Zmniejsz: 'subtract',
  Ustaw: 'set',
  'Wypisz pudełko': 'print',
  Jeżeli: 'condition',
  'Skocz do': 'jump',
  'Wypisz napis': 'text',
  'Przejdź do nowej linii': 'newline',
} as const satisfies Record<Row[0], Op>
const official = Object.fromEntries(
  Object.entries(opcodes).map(([name, op]) => [op, name]),
) as Record<Op, Row[0]>
export function editorRows(program: readonly Row[]): EditorRow[] {
  const target = (value: string) => (value === 'end' ? 'end' : 'r' + value)
  return program.map(([name, first, second, third, yes, no], i) => {
    const r = row(opcodes[name], 'r' + (i + 1))
    switch (r.op) {
      case 'jump':
        r.yes = target(first!)
        break
      case 'text':
        r.text = first!
        break
      case 'newline':
        break
      default:
        r.box = first!
    }
    if (r.op === 'condition') {
      r.compare = second!
      r.yes = target(yes!)
      r.no = target(no!)
    }
    const operand = r.op === 'condition' ? third : second
    if (operand !== undefined) {
      const box = letters.find((b) => b === operand)
      r.source = box
        ? { kind: 'box', value: box }
        : { kind: 'number', value: operand }
    }
    return r
  })
}
export function learnerProgram(rows: EditorRow[]): Row[] {
  const target = (id: string) => {
    if (id === 'end') return id
    const i = rows.findIndex((r) => r.id === id)
    return i < 0 ? 'missing' : String(i + 1)
  }
  return rows.map((r) => {
    const op = official[r.op]
    switch (r.op) {
      case 'jump':
        return [op, target(r.yes)]
      case 'condition':
        return [
          op,
          r.box,
          r.compare,
          r.source.value,
          target(r.yes),
          target(r.no),
        ]
      case 'newline':
        return [op]
      case 'text':
        return [op, r.text]
      case 'read':
      case 'print':
        return [op, r.box]
      default:
        return [op, r.box, r.source.value]
    }
  })
}
