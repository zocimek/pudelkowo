import { expect, it } from 'vitest'
import { pageFromHash } from './routes'

it.each([
  ['', 'playground'],
  ['#/progress', 'progress'],
  ['#/exercises', 'exercises'],
  ['#/exercise/mineral-label', 'exercise'],
  ['#/exercise/', 'missing'],
  ['#/exercise/bad/path', 'missing'],
])('resolves %s to %s', (hash, page) => expect(pageFromHash(hash)).toBe(page))

it.each(['#', '#/'])('opens the legacy playground at %s', (hash) => {
  expect(pageFromHash(hash)).toBe('playground')
})

it.each([
  '#/exercise/-id',
  '#/exercise/id-',
  '#/exercise/a--b',
  '#/unknown',
  '#/academy',
  '#/training',
  '#/account',
])('rejects malformed or unknown route %s', (hash) =>
  expect(pageFromHash(hash)).toBe('missing'),
)

it.each(['playground', 'exercises', 'progress', 'home'] as const)(
  'opens the named public section %s',
  (section) => {
    expect(pageFromHash('#/' + section)).toBe(section)
  },
)
