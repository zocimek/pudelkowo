import type { Snapshot } from '../../src/components/product/step'

export const operations = [
  'Wczytaj do',
  'Zwiększ',
  'Wypisz pudełko',
  'Jeżeli',
  'Skocz do',
] as const
export type Row = readonly [(typeof operations)[number], ...string[]]
export const addition: Row = ['Zwiększ', 'B', 'A']
const read: Row = ['Wczytaj do', 'A'],
  print: Row = ['Wypisz pudełko', 'B']
const starter = [read, addition, addition, print]
const repaired = [read, addition, addition, addition, print]
const conditional: Row[] = [
  read,
  ['Jeżeli', 'A', '0', '6', '3'],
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
    ['Jeżeli', 'A', '0', '7', '3'],
    addition,
    addition,
    addition,
    print,
  ],
  F6: [read, ['Skocz do', '2']],
} satisfies Record<string, Row[]>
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
export function trace(card: Card, input: number): Snapshot[] {
  const lines: Record<Card, number[]> = {
    F1: [1, 2, 3, 4],
    F2: [1, 2, 3, 4, 5],
    F3: [1, 2, 6],
    F4: [1, 2, 3, 4, 5, 6],
    F5: [1, 2],
    F6: [1, 2, 2, 2],
  }
  const order = lines[card]
  const frames: Snapshot[] = [
    {
      boxes: { A: 0, B: 0, C: 0, D: 0 },
      consumed: 0,
      output: '',
      next: 1,
      branch: null,
    },
  ]
  for (const [index, line] of order.entries()) {
    const prior = frames[index]!
    const op = programs[card][line - 1]![0]
    const boxes = { ...prior.boxes }
    if (op === 'Wczytaj do') boxes.A = input
    if (op === 'Zwiększ') boxes.B += boxes.A
    frames.push({
      boxes,
      consumed: 1,
      output: op === 'Wypisz pudełko' ? String(boxes.B) : prior.output,
      next: order[index + 1] ?? null,
      branch: op === 'Jeżeli' ? input === 0 : null,
    })
  }
  return frames
}
export function caseResults(rows: readonly Row[]) {
  return ['0', '2', '4'].map((input, index) => {
    const card = recognize(rows, input)
    const output = card ? trace(card, Number(input)).at(-1)!.output : ''
    const expected = ['0', '6', '12'][index]!
    return { input, expected, output, passed: output === expected }
  })
}
