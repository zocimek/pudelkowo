import { letters, type Snapshot } from '../../src/components/product/step'

export const operations = [
  'Wczytaj do',
  'Zwiększ',
  'Zmniejsz',
  'Ustaw',
  'Wypisz pudełko',
  'Jeżeli',
  'Skocz do',
  'Wypisz napis',
  'Przejdź do nowej linii',
] as const
export type Row = readonly [(typeof operations)[number], ...string[]]
export const addition: Row = ['Zwiększ', 'B', 'A']
const read: Row = ['Wczytaj do', 'A'],
  print: Row = ['Wypisz pudełko', 'B']
const starter = [read, addition, addition, print]
const repaired = [read, addition, addition, addition, print]
const conditional: Row[] = [
  read,
  ['Jeżeli', 'A', '=', '0', '6', '3'],
  addition,
  addition,
  addition,
  print,
]
export const programs = {
  F1: starter,
  F2: repaired,
  F3: conditional,
  F4: conditional,
  F5: [
    read,
    ['Jeżeli', 'A', '=', '0', '7', '3'],
    addition,
    addition,
    addition,
    print,
  ],
  F6: [read, ['Skocz do', '2']],
} satisfies Record<string, Row[]>
export const samples: Record<Row[0], Row> = {
  'Wczytaj do': ['Wczytaj do', 'A'],
  Ustaw: ['Ustaw', 'B', '2'],
  Zwiększ: addition,
  Zmniejsz: ['Zmniejsz', 'B', '1'],
  'Wypisz pudełko': ['Wypisz pudełko', 'B'],
  Jeżeli: ['Jeżeli', 'A', '=', '0', 'end', 'end'],
  'Skocz do': ['Skocz do', 'end'],
  'Wypisz napis': ['Wypisz napis', ''],
  'Przejdź do nowej linii': ['Przejdź do nowej linii'],
}

export function replaceOperation(row: Row, op: Row[0]): Row {
  const prior = row[0]
  if (prior === op) return row
  if (
    op === 'Wypisz napis' ||
    op === 'Przejdź do nowej linii' ||
    prior === 'Wypisz napis' ||
    prior === 'Przejdź do nowej linii'
  )
    return samples[op]
  const destination =
    prior === 'Jeżeli' ? row[4]! : prior === 'Skocz do' ? row[1]! : 'end'
  if (op === 'Skocz do') return [op, destination]
  const box = prior === 'Skocz do' ? samples[op][1]! : row[1]!
  if (op === 'Wczytaj do' || op === 'Wypisz pudełko') return [op, box]
  const source = prior === 'Jeżeli' ? row[3] : row[2]
  if (op === 'Jeżeli') return [op, box, '=', source ?? '0', destination, 'end']
  return [op, box, source ?? samples[op][2]!]
}
export type Card = keyof typeof programs
const cards: Card[] = ['F1', 'F2', 'F3', 'F5', 'F6']
export function recognize(
  rows: readonly Row[],
  input: string,
): Card | undefined {
  if (!['0', '2', '4'].includes(input)) return
  const shape = JSON.stringify(rows)
  const card = cards.find((id) => JSON.stringify(programs[id]) === shape)
  if ((card === 'F5' && input !== '0') || (card === 'F6' && input !== '4'))
    return
  return card === 'F3' && input !== '0' ? 'F4' : card
}
export const comparisons = ['<', '≤', '=', '≠', '>', '≥'] as const
const compare = (left: number, op: string, right: number) =>
  ({
    '<': left < right,
    '≤': left <= right,
    '=': left === right,
    '≠': left !== right,
    '>': left > right,
    '≥': left >= right,
  })[op]
export type Box = (typeof letters)[number]
export function simulate(rows: readonly Row[], input: number) {
  const frames: Snapshot[] = [
    {
      boxes: { A: 0, B: 0, C: 0, D: 0 },
      consumed: 0,
      output: '',
      next: rows.length ? 1 : null,
      branch: null,
    },
  ]
  let fault: 'invalid' | 'numberError' | 'readError' | 'limit' | null = null
  let selfJumps = 0
  while (frames.at(-1)!.next !== null) {
    const previous = frames.at(-1)!
    const line = previous.next!
    const [op, target, source, rhs, yes, no] = rows[line - 1]!
    const box = target as Box
    const frame: Snapshot = {
      ...previous,
      boxes: { ...previous.boxes },
      next: line < rows.length ? line + 1 : null,
      branch: null,
    }
    const operand = (raw: string) =>
      letters.includes(raw as Box)
        ? previous.boxes[raw as Box]
        : /^[+-]?\d+$/.test(raw)
          ? Number(raw)
          : NaN
    let jump: string | undefined
    if (op === 'Wczytaj do') {
      if (frame.consumed) fault = 'readError'
      else {
        frame.boxes[box] = input
        frame.consumed++
      }
    } else if (op === 'Wypisz napis') frame.output += target
    else if (op === 'Przejdź do nowej linii') frame.output += '\n'
    else if (op === 'Wypisz pudełko') frame.output += String(frame.boxes[box])
    else if (op === 'Skocz do') jump = target
    else if (op === 'Jeżeli') {
      const right = operand(rhs!)
      if (!Number.isSafeInteger(right)) fault = 'numberError'
      else {
        frame.branch = compare(frame.boxes[box], source!, right)!
        jump = frame.branch ? yes : no
      }
    } else {
      const amount = operand(source!)
      const value =
        op === 'Ustaw'
          ? amount
          : previous.boxes[box] + (op === 'Zwiększ' ? amount : -amount)
      if (!Number.isSafeInteger(amount) || !Number.isSafeInteger(value))
        fault = 'numberError'
      else frame.boxes[box] = value
    }
    if (jump !== undefined) {
      if (jump === 'end') frame.next = null
      else if (rows[Number(jump) - 1]) frame.next = Number(jump)
      else fault = 'invalid'
    }
    selfJumps = frame.next === line ? selfJumps + 1 : 0
    if (selfJumps >= 3 || (frames.length >= 1000 && frame.next !== null))
      fault = 'limit'
    if (fault) frame.next = null
    frames.push(frame)
  }
  return { frames, fault }
}

// Each entry identifies an old row by its index; -1 inserts a fresh addition.
// Translate jump labels using that identity, including duplicate instruction texts.
export function arrange(
  rows: readonly Row[],
  order: readonly number[],
  inserted: Row = addition,
): Row[] {
  const destination = (raw: string) => {
    if (raw === 'end' || raw === 'missing') return raw
    const position = order.indexOf(Number(raw) - 1)
    return position === -1 ? 'missing' : String(position + 1)
  }
  return order.map((i) => {
    if (i === -1) return inserted
    const row = rows[i]!
    if (row[0] === 'Skocz do') return [row[0], destination(row[1]!)]
    if (row[0] === 'Jeżeli')
      return [
        row[0],
        row[1]!,
        row[2]!,
        row[3]!,
        destination(row[4]!),
        destination(row[5]!),
      ]
    return row
  })
}
export function trace(card: Card, input: number) {
  return simulate(programs[card], input).frames
}
export function caseResults(rows: readonly Row[]) {
  return ['0', '2', '4'].map((input, index) => {
    const { frames, fault } = simulate(rows, Number(input))
    const output = frames.at(-1)!.output
    const expected = ['0', '6', '12'][index]!
    return { input, expected, output, passed: !fault && output === expected }
  })
}
