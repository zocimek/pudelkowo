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
