import { expect, it } from 'vitest'
import { judgeInteger } from './typedAnswer'

it.each([
  ['', 4, 'blank'],
  ['   ', 4, 'blank'],
  ['abc', 4, 'integer'],
  ['4.5', 4, 'integer'],
  ['4 4', 4, 'integer'],
  ['5', 4, 'wrong'],
  ['0', 4, 'wrong'],
  ['4', 4, 'success'],
  [' 8 ', 8, 'success'],
  ['+4', 4, 'success'],
  ['-4', 4, 'wrong'],
] as const)('judges %j against %d as %s', (raw, expected, verdict) => {
  expect(judgeInteger(raw, expected)).toBe(verdict)
})
