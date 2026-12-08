import { it, expect } from 'vitest'
import {
  recognize,
  caseResults,
  programs,
  addition,
  trace,
  type Row,
} from './program'
it.each([1, 2, 3])(
  'recognizes the repaired list after insertion at %i',
  (at) => {
    const rows: Row[] = [...programs.F1]
    rows.splice(at, 0, addition)
    expect(recognize(rows, '4')).toBe('F2')
    expect(caseResults(rows).map((c) => [c.output, c.passed])).toEqual([
      ['0', true],
      ['6', true],
      ['12', true],
    ])
  },
)
it('uses operands and input and rejects unknown programs', () => {
  const rows: Row[] = [...programs.F2]
  rows[2] = ['Zwiększ', 'B', 'C']
  expect(recognize(rows, '4')).toBeUndefined()
  expect(recognize(programs.F1, '5')).toBeUndefined()
  expect(caseResults(rows).map((c) => c.passed)).toEqual([true, false, false])
})
it('shows only the first starter case passing', () =>
  expect(caseResults(programs.F1).map((c) => [c.output, c.passed])).toEqual([
    ['0', true],
    ['4', false],
    ['8', false],
  ]))
it('walks both branches, invalid target and bounded loop', () => {
  expect(recognize(programs.F3, '0')).toBe('F3')
  expect(recognize(programs.F3, '4')).toBe('F4')
  expect(trace('F3', 0).map((f) => [f.next, f.branch, f.output])).toEqual([
    [1, null, ''],
    [2, null, ''],
    [6, true, ''],
    [null, null, '0'],
  ])
  expect(trace('F4', 4).map((f) => [f.boxes.B, f.next])).toEqual([
    [0, 1],
    [0, 2],
    [0, 3],
    [4, 4],
    [8, 5],
    [12, 6],
    [12, null],
  ])
  expect(trace('F4', 4)[2]?.branch).toBe(false)
  for (const card of ['F5', 'F6'] as const) {
    expect(recognize(programs[card], card === 'F5' ? '0' : '4')).toBe(card)
    expect(recognize(programs[card], '2')).toBeUndefined()
    expect(caseResults(programs[card]).map((c) => c.passed)).toEqual(
      card === 'F5' ? [false, true, true] : [false, false, false],
    )
  }
  expect(trace('F6', 4).map((f) => f.next)).toEqual([1, 2, 2, 2, null])
})

import { arrange, simulate } from './program'
it('evaluates literals, boxes, signed values and fresh outputs', () => {
  const rows: Row[] = [
    ['Ustaw', 'B', '2'],
    ['Zwiększ', 'B', '7'],
    ['Zmniejsz', 'B', '3'],
    ['Ustaw', 'C', 'B'],
    ['Zwiększ', 'C', '-11'],
    ['Zmniejsz', 'D', 'C'],
    ['Wypisz pudełko', 'C'],
    ['Wypisz pudełko', 'D'],
  ]
  const { frames, fault } = simulate(rows, 0)
  expect(fault).toBeNull()
  expect(frames.slice(1, 4).map((f) => f.boxes.B)).toEqual([2, 9, 6])
  expect(frames.at(-1)).toMatchObject({
    boxes: { A: 0, B: 6, C: -5, D: 5 },
    output: '-55',
    next: null,
  })
})
it.each([
  ['<', false],
  ['≤', true],
  ['=', true],
  ['≠', false],
  ['>', false],
  ['≥', true],
] as const)('compares with %s and executes either end target', (op, yes) => {
  const rows: Row[] = [
    ['Ustaw', 'A', '2'],
    ['Wypisz pudełko', 'A'],
    ['Jeżeli', 'A', op, 'A', yes ? 'end' : '4', yes ? '4' : 'end'],
    ['Zwiększ', 'A', '7'],
  ]
  expect(simulate(rows, 0).frames.at(-1)).toMatchObject({
    boxes: { A: 2 },
    output: '2',
    next: null,
    branch: yes,
  })
})
it('keeps target identity through moves, insertion, deletion and recovery', () => {
  const moved = arrange(programs.F3, [0, 1, 2, 5, 3, 4])
  expect(moved[1]).toEqual(['Jeżeli', 'A', '=', '0', '4', '3'])
  expect(simulate(moved, 0).frames[2]?.next).toBe(4)
  const gone = arrange(moved, [0, 1, 2, 4, 5])
  expect(gone[1]?.[4]).toBe('missing')
  expect(simulate(gone, 0).fault).toBe('invalid')
  expect(arrange(gone, [0, 1, 2, 3, 4, -1])[1]?.[4]).toBe('missing')
  gone[1] = ['Jeżeli', 'A', '=', '0', 'end', '3']
  expect(simulate(gone, 0).fault).toBeNull()
  const jump: Row[] = [
    ['Ustaw', 'A', '2'],
    ['Skocz do', 'end'],
    ['Zwiększ', 'A', '7'],
  ]
  expect(simulate(arrange(jump, [0, 1, 2, -1]), 0).frames.at(-1)?.boxes.A).toBe(
    2,
  )
  expect(arrange([['Skocz do', '2'], addition], [1, 0])[1]).toEqual([
    'Skocz do',
    '1',
  ])
})
it('stops at malformed numbers, overflow, exhausted input and bounded loops', () => {
  expect(simulate([], 0).frames[0]?.next).toBeNull()
  expect(simulate([['Ustaw', 'B', '-']], 0).fault).toBe('numberError')
  expect(
    simulate(
      [
        ['Ustaw', 'B', '9007199254740991'],
        ['Zwiększ', 'B', '1'],
      ],
      0,
    ).fault,
  ).toBe('numberError')
  expect(simulate([['Jeżeli', 'A', '>', 'x', 'end', 'end']], 0).fault).toBe(
    'numberError',
  )
  expect(
    simulate(
      [
        ['Wczytaj do', 'A'],
        ['Wczytaj do', 'B'],
      ],
      2,
    ).fault,
  ).toBe('readError')
  expect(simulate(programs.F6, 4).fault).toBe('limit')
})

it('bounds a multi-line cycle and allows completion on step 1000', () => {
  expect(
    simulate(
      [
        ['Skocz do', '2'],
        ['Skocz do', '1'],
      ],
      0,
    ).fault,
  ).toBe('limit')
  expect(simulate(Array<Row>(1000).fill(addition), 0).fault).toBeNull()
})

it.each([
  ['-1', '9007199254740992'],
  ['1', '-9007199254740992'],
])('rejects unsafe sources even when the sum fits', (start, amount) => {
  expect(
    simulate(
      [
        ['Ustaw', 'B', start],
        ['Zwiększ', 'B', amount],
      ],
      0,
    ).fault,
  ).toBe('numberError')
})

import { replaceOperation, samples } from './program'
it('preserves compatible instruction fields and outgoing destinations', () => {
  const arithmetic: Row = ['Zwiększ', 'C', '7']
  expect(replaceOperation(arithmetic, 'Zwiększ')).toBe(arithmetic)
  expect(replaceOperation(arithmetic, 'Zmniejsz')).toEqual([
    'Zmniejsz',
    'C',
    '7',
  ])
  expect(replaceOperation(arithmetic, 'Jeżeli')).toEqual([
    'Jeżeli',
    'C',
    '=',
    '7',
    'end',
    'end',
  ])
  const conditional: Row = ['Jeżeli', 'B', '>', 'D', '3', 'end']
  expect(replaceOperation(conditional, 'Ustaw')).toEqual(['Ustaw', 'B', 'D'])
  expect(replaceOperation(conditional, 'Skocz do')).toEqual(['Skocz do', '3'])
  expect(replaceOperation(['Skocz do', '2'], 'Jeżeli')).toEqual([
    'Jeżeli',
    'A',
    '=',
    '0',
    '2',
    'end',
  ])
  expect(replaceOperation(['Wczytaj do', 'A'], 'Wypisz pudełko')).toEqual([
    'Wypisz pudełko',
    'A',
  ])
  expect(replaceOperation(arithmetic, 'Wczytaj do')).toEqual([
    'Wczytaj do',
    'C',
  ])
  expect(replaceOperation(['Wypisz pudełko', 'D'], 'Zmniejsz')).toEqual([
    'Zmniejsz',
    'D',
    '1',
  ])
  expect(
    arrange([['Skocz do', '2'], arithmetic], [-1, 0, 1], samples.Ustaw),
  ).toEqual([samples.Ustaw, ['Skocz do', '3'], arithmetic])
})

import { editorRows, learnerProgram } from './workspaceProgram'
it('preserves destinations, signed operands and exact text across editor moves', () => {
  const rows: Row[] = [
    ['Ustaw', 'D', '-13'],
    ['Skocz do', '4'],
    ['Wypisz napis', 'bad'],
    ['Wypisz pudełko', 'D'],
    ['Przejdź do nowej linii'],
    ['Wypisz napis', ' x  '],
    ['Jeżeli', 'D', '=', 'D', 'end', '2'],
  ]
  const editable = editorRows(rows)
  expect(learnerProgram(editable)).toEqual(rows)
  const moved = [
    editable[0]!,
    editable[1]!,
    editable[3]!,
    editable[4]!,
    editable[5]!,
    editable[6]!,
    editable[2]!,
  ]
  expect(learnerProgram(moved)[1]).toEqual(['Skocz do', '3'])
  expect(simulate(learnerProgram(moved), 0).frames.at(-1)?.output).toBe(
    '-13\n x  ',
  )
  expect(
    learnerProgram(moved.filter((r) => r.id !== editable[3]!.id))[1],
  ).toEqual(['Skocz do', 'missing'])
  expect(learnerProgram(editorRows(programs.F1))).toEqual(programs.F1)
})
it('uses fresh compatible defaults when switching to or from literal output', () => {
  for (const [prior, op, next] of [
    [['Ustaw', 'B', '2'], 'Wypisz napis', ['Wypisz napis', '']],
    [['Ustaw', 'B', '2'], 'Przejdź do nowej linii', ['Przejdź do nowej linii']],
    [['Wypisz napis', 'abc'], 'Ustaw', ['Ustaw', 'B', '2']],
    [['Przejdź do nowej linii'], 'Zwiększ', ['Zwiększ', 'B', 'A']],
  ] as const)
    expect(replaceOperation(prior, op)).toEqual(next)
})

it('accepts the same signed and safe integers in the editor and executor', async () => {
  const { validOperand } = await import('../../stories/laboratory/rowModel')
  const { simulate } = await import('./program')
  for (const [value, valid] of [
    ['+2', true],
    ['-2', true],
    ['9007199254740991', true],
    ['9007199254740992', false],
    ['2.0', false],
  ] as const) {
    expect(validOperand({ kind: 'number', value })).toBe(valid)
    expect(simulate([['Ustaw', 'A', value]], 0).fault).toBe(
      valid ? null : 'numberError',
    )
  }
})
