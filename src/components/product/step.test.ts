import { expect, it } from 'vitest'
import { formatStep, type Snapshot } from './step'
const base: Snapshot = {
  boxes: { A: 0, B: 0, C: 0, D: 0 },
  output: '',
  consumed: 0,
  branch: null,
  next: 1,
}
const program = ['Wczytaj do', 'Jeżeli']
it('reports consumed input even when the box already holds that number', () => {
  const summary = formatStep(
    {
      program,
      previous: base,
      current: { ...base, next: 2, consumed: 1 },
      executed: { line: 1, name: 'Wczytaj do' },
    },
    'pl',
  )
  expect(summary).toEqual({
    instruction: 'Wykonano · Linia 1 · Wczytaj do',
    effects: ['Zużyte dane +1'],
    next: 'Następna · Linia 2 · Jeżeli',
  })
})
it('keeps final effects and exact appended output', () => {
  const result = formatStep(
    {
      program,
      previous: { ...base, output: 'abc' },
      current: {
        ...base,
        boxes: { A: 3, B: 0, C: 0, D: -9 },
        next: null,
        output: 'abc  \n',
      },
      executed: { line: 2, name: 'Wypisz pudełko' },
    },
    'en',
  )
  expect(result).toEqual({
    instruction: 'Executed · Line 2 · Wypisz pudełko',
    effects: ['A 0 → 3', 'D 0 → -9', 'Appended "  \\n"'],
    next: 'Program finished.',
  })
})
it.each([
  [true, 2, 'Condition true → Line 2 · Jeżeli', 'Next · Line 2 · Jeżeli'],
  [false, null, 'Condition false → End', 'Program finished.'],
] as const)(
  'reports branch %s with its actual target',
  (branch, next, effect, following) => {
    expect(
      formatStep(
        {
          program,
          previous: { ...base, next: 2 },
          current: { ...base, branch, next },
          executed: { line: 2, name: 'Jeżeli' },
        },
        'en',
      ),
    ).toEqual({
      instruction: 'Executed · Line 2 · Jeżeli',
      effects: [effect],
      next: following,
    })
  },
)
it('identifies an unchanged observation', () => {
  expect(
    formatStep(
      {
        program,
        previous: base,
        current: base,
        executed: { line: 1, name: 'Wczytaj do' },
      },
      'pl',
    ).effects,
  ).toEqual(['Wartości pudełek bez zmian.'])
})
