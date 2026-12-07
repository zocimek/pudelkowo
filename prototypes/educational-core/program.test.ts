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
  expect(caseResults(rows).map((c) => c.passed)).toEqual([false, false, false])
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
    expect(caseResults(programs[card]).every((c) => !c.passed)).toBe(true)
  }
  expect(trace('F6', 4).map((f) => f.next)).toEqual([1, 2, 2, 2, null])
})
