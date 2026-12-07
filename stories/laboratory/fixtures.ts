import type { OperandDraft } from '../../src/components/product/OperandField'
import type { Snapshot } from '../../src/components/product/step'
import type { Locale } from '../../src/locales'
import { labText } from './copy'

export const operations = {
  read: 'Wczytaj do',
  set: 'Ustaw',
  add: 'Zwiększ',
  subtract: 'Zmniejsz',
  print: 'Wypisz pudełko',
  text: 'Wypisz napis',
  newline: 'Przejdź do nowej linii',
  jump: 'Skocz do',
  condition: 'Jeżeli',
} as const
export type Op = keyof typeof operations
export type Row = {
  id: string
  op: Op
  box: string
  source: OperandDraft
  text: string
  compare: string
  yes: string
  no: string
}
export const presets = [
  'repaired',
  'beforeRepair',
  'scratch',
  'empty',
  'longProgram',
  'incomplete',
  'invalid',
  'branchTrue',
  'branchFalse',
  'limit',
  'error',
  'stopped',
  'historical',
  'whitespace',
  'longValue',
] as const
export type Preset = (typeof presets)[number]
export const saveStates = [
  'memory',
  'saving',
  'saved',
  'syncing',
  'acknowledged',
  'offline',
  'saveError',
  'reauth',
  'conflict',
] as const
export type SaveState = (typeof saveStates)[number]
export type View = 'build' | 'execution' | 'check'
export type Result = 'passed' | 'failed' | 'interrupted' | 'unrun'
export type Case = {
  input: string
  expected: string
  actual: string | null
  result: Result
}
export function row(op: Op, id: string): Row {
  return {
    id,
    op,
    box: op === 'read' ? 'A' : 'B',
    source: { kind: 'box', value: 'A' },
    text: '',
    compare: '=',
    yes: 'end',
    no: 'end',
  }
}
export function initialRows(preset: Preset): Row[] {
  const make = (ops: Op[]) => ops.map((op, i) => row(op, 'r' + (i + 1)))
  if (preset === 'empty') return []
  if (preset === 'longProgram') {
    // Print the first eight multiples of the input, one per line.
    const multiple: Op[] = ['add', 'print', 'newline']
    return make(['read', ...Array.from({ length: 8 }, () => multiple).flat()])
  }
  if (preset === 'branchTrue' || preset === 'branchFalse') {
    const rows = make(['read', 'condition', 'print', 'print'])
    Object.assign(rows[1]!, {
      box: 'A',
      source: { kind: 'number', value: '2' },
      yes: 'r4',
      no: 'r3',
    })
    rows[2]!.box = 'A'
    return rows
  }
  if (preset === 'limit') return [{ ...row('jump', 'r1'), yes: 'r1' }]
  if (preset === 'error') return make(['read', 'read'])
  if (preset === 'longValue')
    return [
      {
        ...row('set', 'r1'),
        box: 'A',
        source: { kind: 'number', value: '-999999' },
      },
      { ...row('print', 'r2'), box: 'A' },
    ]
  if (preset === 'whitespace') return [{ ...row('text', 'r1'), text: 'A B' }]
  const rows = make(
    preset === 'beforeRepair'
      ? ['read', 'add', 'add', 'print']
      : ['read', 'add', 'add', 'add', 'print'],
  )
  if (preset === 'incomplete' || preset === 'invalid')
    rows[2]!.source = {
      kind: 'number',
      value: preset === 'incomplete' ? '' : '4x',
    }
  return rows
}
export function destination(value: string, rows: Row[]) {
  const line = rows.findIndex((r) => r.id === value)
  return value === 'end'
    ? 'końca'
    : line === -1
      ? '[' + labText.pl.missing + ']'
      : String(line + 1)
}
export function sentence(row: Row, rows: Row[]) {
  const op = operations[row.op]
  switch (row.op) {
    case 'read':
    case 'print':
      return op + ' ' + row.box
    case 'add':
    case 'subtract':
      return op + ' ' + row.box + ' o ' + row.source.value
    case 'set':
      return op + ' ' + row.box + ' na ' + row.source.value
    case 'text':
      return op + ' ' + JSON.stringify(row.text)
    case 'newline':
      return op
    case 'jump':
      return op + ' ' + destination(row.yes, rows)
    case 'condition':
      return (
        op +
        ' ' +
        row.box +
        ' ' +
        row.compare +
        ' ' +
        row.source.value +
        ' skocz do ' +
        destination(row.yes, rows) +
        ' inaczej skocz do ' +
        destination(row.no, rows)
      )
  }
}
export function operandProblem(operand: OperandDraft, locale: Locale) {
  return operand.kind === 'number' && !/^-?\d+$/.test(operand.value)
    ? labText[locale].fix
    : ''
}
export function rowProblem(r: Row, rows: Row[], locale: Locale) {
  if (['add', 'subtract', 'set', 'condition'].includes(r.op)) {
    const issue = operandProblem(r.source, locale)
    if (issue) return issue
  }
  if (
    (r.op === 'jump' || r.op === 'condition') &&
    [r.yes, ...(r.op === 'condition' ? [r.no] : [])].some(
      (id) => id !== 'end' && !rows.some((target) => target.id === id),
    )
  )
    return labText[locale].fixTarget
  return ''
}
export function matches(rows: Row[], preset: Preset) {
  const example = initialRows(preset)
  return (
    example.length === rows.length &&
    example.every(
      (item, i) =>
        !rowProblem(rows[i]!, rows, 'pl') &&
        sentence(item, example) === sentence(rows[i]!, rows),
    )
  )
}
const capture = (
  a: number,
  b: number,
  next: number | null,
  consumed = 1,
  output = '',
  branch: boolean | null = null,
): Snapshot => ({
  boxes: { A: a, B: b, C: 0, D: 0 },
  consumed,
  output,
  next,
  branch,
})
export const zero = capture(0, 0, 1, 0)
// Hand-calculated intermediate B values; the story plays a recording only for
// these exact inputs, instructions and destinations.
const trays: Record<string, readonly [number, number, number, number]> = {
  '1': [1, 1, 2, 3],
  '2': [2, 2, 4, 6],
  '4': [4, 4, 8, 12],
  '9': [9, 9, 18, 27],
}
export function recordedTrace(rows: Row[], input: string) {
  if (matches(rows, 'whitespace')) return [zero, capture(0, 0, null, 0, 'A B')]
  if (matches(rows, 'limit')) return [zero, capture(0, 0, 1, 0)]
  if (matches(rows, 'longValue'))
    return [
      zero,
      capture(-999999, 0, 2, 0),
      capture(-999999, 0, null, 0, '-999999'),
    ]
  if (matches(rows, 'error') && input.trim().split(/\s+/).join(' ') === '4 2')
    return [zero, capture(4, 0, 2), capture(2, 0, null, 2)]
  const recording = Object.hasOwn(trays, input.trim())
    ? trays[input.trim()]
    : undefined
  if (!recording) return null
  const [a, first, second, third] = recording
  const read = capture(a, 0, 2)
  if (matches(rows, 'error')) return [zero, read]
  if (matches(rows, 'branchTrue')) {
    if (a === 2)
      return [
        zero,
        read,
        capture(2, 0, 4, 1, '', true),
        capture(2, 0, null, 1, '0'),
      ]
    if (a === 4)
      return [
        zero,
        read,
        capture(4, 0, 3, 1, '', false),
        capture(4, 0, 4, 1, '4'),
        capture(4, 0, null, 1, '40'),
      ]
    return null
  }
  if (matches(rows, 'beforeRepair'))
    return [
      zero,
      read,
      capture(a, first, 3),
      capture(a, second, 4),
      capture(a, second, null, 1, String(second)),
    ]
  if (matches(rows, 'repaired'))
    return [
      zero,
      read,
      capture(a, first, 3),
      capture(a, second, 4),
      capture(a, third, 5),
      capture(a, third, null, 1, String(third)),
    ]
  return null
}
export function recordedInputExamples(rows: Row[]) {
  if (!rows.some((item) => item.op === 'read')) return []
  const candidates = matches(rows, 'error') ? ['4', '4 2'] : Object.keys(trays)
  return candidates.filter(
    (candidate) => recordedTrace(rows, candidate) !== null,
  )
}

// Expected strings come from the task. Outcomes are independently prepared
// examples of a future checker and have no relationship to a worker/backend.
export function recordedCases(rows: Row[], interrupted = false): Case[] | null {
  if (matches(rows, 'whitespace'))
    return [{ input: '', expected: 'A  B\n', actual: 'A B', result: 'failed' }]
  const solved = matches(rows, 'repaired')
  if (!solved && !matches(rows, 'beforeRepair')) return null
  const expected = ['3', '6', '12']
  const actual = solved ? ['3', '6', '12'] : ['2', '4', '8']
  return ['1', '2', '4'].map((input, index) => ({
    input,
    expected: expected[index]!,
    actual: interrupted && index > 0 ? null : actual[index]!,
    result:
      interrupted && index === 1
        ? 'interrupted'
        : interrupted && index === 2
          ? 'unrun'
          : solved
            ? 'passed'
            : 'failed',
  }))
}
