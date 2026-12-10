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
    effects: ['wczytano liczbę z danych wejściowych'],
    next: 'Następna · Linia 2 · Jeżeli',
  })
})
it('names the actual number read from the input, by position', () => {
  const read = (
    input: string | undefined,
    already: number,
    locale: 'pl' | 'en',
  ) =>
    formatStep(
      {
        program,
        previous: { ...base, consumed: already },
        current: {
          ...base,
          boxes: { ...base.boxes, A: 4 },
          next: 2,
          consumed: already + 1,
        },
        executed: { line: 1, name: 'Wczytaj do' },
        input,
      },
      locale,
    ).effects
  expect(read('4', 0, 'pl')).toEqual([
    'A 0 → 4',
    'wczytano 4 z danych wejściowych',
  ])
  expect(read(' 7  9 ', 1, 'en')).toEqual(['A 0 → 4', 'read 9 from the input'])
  expect(read('7', 1, 'en')).toEqual([
    'A 0 → 4',
    'read a number from the input',
  ])
})
it('preserves the exact fragment appended by a final print-text instruction', () => {
  const result = formatStep(
    {
      program: ['Print text'],
      previous: { ...base, output: 'abc' },
      current: { ...base, next: null, output: 'abc  ' },
      executed: { line: 1, name: 'Print text' },
    },
    'en',
  )
  expect(result).toEqual({
    instruction: 'Executed · Line 1 · Print text',
    effects: ['Appended "  "'],
    next: 'Program finished.',
  })
})
it.each([
  [true, 2, 'Condition true → Line 2 · If', 'Next · Line 2 · If'],
  [false, null, 'Condition false → End', 'Program finished.'],
] as const)(
  'reports branch %s with its actual target',
  (branch, next, effect, following) => {
    expect(
      formatStep(
        {
          program: ['Read into', 'If'],
          previous: { ...base, next: 2 },
          current: { ...base, branch, next },
          executed: { line: 2, name: 'If' },
        },
        'en',
      ),
    ).toEqual({
      instruction: 'Executed · Line 2 · If',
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
