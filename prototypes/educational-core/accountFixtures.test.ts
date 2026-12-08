import { expect, it } from 'vitest'
import { accountKindFor, exampleAddress, resetExample } from './accountFixtures'
it('accepts only a valid rehearsal address and normalises spelling', () => {
  expect(exampleAddress('  Moja.Ola+2@EXAMPLE.TEST ')).toBe(
    'moja.ola+2@example.test',
  )
  for (const invalid of [
    '',
    'ola..1@example.test',
    'a@real.org',
    '@example.test',
  ])
    expect(exampleAddress(invalid)).toBeUndefined()
})
it('recognises returning identities and isolates activated addresses', () => {
  const registered = new Map([['nowe@example.test', 'family' as const]])
  expect(accountKindFor('ola@example.test', registered)).toBe('individual')
  expect(accountKindFor('opiekun@example.test', registered)).toBe('family')
  expect(accountKindFor('nowe@example.test', registered)).toBe('family')
  expect(accountKindFor('other@example.test', registered)).toBeUndefined()
})
it('offers a different published password on consecutive resets', () => {
  expect(resetExample('Orbita7')).toBe('Orbita8')
  expect(resetExample('Orbita8')).toBe('Orbita9')
})
