import { expect, it } from 'vitest'
import { accountKindFor, resetExample } from './accountFixtures'
it('recognises returning identities without a choice of account type', () => {
  expect(accountKindFor('ola@example.test')).toBe('individual')
  expect(accountKindFor('opiekun@example.test')).toBe('family')
  expect(accountKindFor('absent@example.test', 'family')).toBeUndefined()
})
it('admits a new identity only after activation with its chosen intent', () => {
  expect(accountKindFor('nowe@example.test')).toBeUndefined()
  expect(accountKindFor('nowe@example.test', 'individual')).toBe('individual')
  expect(accountKindFor('nowe@example.test', 'family')).toBe('family')
})
it('offers a different published password on consecutive resets', () => {
  expect(resetExample('Orbita7')).toBe('Orbita8')
  expect(resetExample('Orbita8')).toBe('Orbita9')
})
