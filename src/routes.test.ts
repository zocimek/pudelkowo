import { expect, it } from 'vitest'
import { pageFromHash } from './routes'

it.each([
  ['', 'home'],
  ['#/progress', 'progress'],
  ['#/exercises', 'exercises'],
  ['#/exercise/mineral-label', 'exercise'],
  ['#/exercise/', 'missing'],
  ['#/exercise/bad/path', 'missing'],
])('resolves %s to %s', (hash, page) => expect(pageFromHash(hash)).toBe(page))

it.each(['#', '#/'])('opens the learner home at %s', (hash) => {
  expect(pageFromHash(hash)).toBe('home')
})

it.each(['#/exercise/-id', '#/exercise/id-', '#/exercise/a--b', '#/unknown'])(
  'rejects malformed or unknown route %s',
  (hash) => expect(pageFromHash(hash)).toBe('missing'),
)

it.each([
  'playground',
  'exercises',
  'progress',
  'academy',
  'training',
  'account',
  'home',
] as const)('opens the named public section %s', (section) => {
  expect(pageFromHash('#/' + section)).toBe(section)
})
