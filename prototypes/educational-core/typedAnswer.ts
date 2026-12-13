export type Verdict = 'blank' | 'integer' | 'wrong' | 'success'

/** Classify a typed whole-number answer against the expected value. */
export function judgeInteger(raw: string, expected: number): Verdict {
  const answer = raw.trim()
  if (!answer) return 'blank'
  if (!/^[+-]?\d+$/.test(answer)) return 'integer'
  return Number(answer) === expected ? 'success' : 'wrong'
}
