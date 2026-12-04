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

it.each(['#', '#/', '#/playground'])('opens the playground at %s', (hash) => {
  expect(pageFromHash(hash)).toBe('playground')
})

it.each(['#/exercise/-id', '#/exercise/id-', '#/exercise/a--b', '#/unknown'])(
  'rejects malformed or unknown route %s',
  (hash) => expect(pageFromHash(hash)).toBe('missing'),
)
