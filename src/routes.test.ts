import { expect, it } from 'vitest'
import { accessHref, guestReturnHref, pageFromHash } from './routes'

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
  '#/access/reset',
])('rejects malformed or unknown route %s', (hash) =>
  expect(pageFromHash(hash)).toBe('missing'),
)

it.each([
  ['', '#'],
  ['#', '#'],
  ['#/', '#/'],
  ['#/home', '#/home'],
  ['#/playground', '#/playground'],
  ['#/exercises', '#/exercises'],
  ['#/progress', '#/progress'],
  ['#/exercise/mineral-label', '#/exercise/mineral-label'],
  ['#/unknown', '#/playground'],
])('uses a public return destination from %s', (origin, destination) => {
  const entry = accessHref(origin)
  expect(pageFromHash(entry)).toBe('access')
  expect(guestReturnHref(entry)).toBe(destination)
})

it('allows direct access with the playground as the default exit', () => {
  expect(pageFromHash('#/access')).toBe('access')
  expect(guestReturnHref('#/access')).toBe('#/playground')
})

it.each([
  'https://other.invalid/#/home',
  '//other.invalid/',
  'javascript:alert(1)',
  '/home',
  '#//other.invalid/',
  '#/access',
  '#/access?returnTo=%23%2Fhome',
  '#/account',
  '#/exercise/a/b',
  '#/exercise/boxes?next=other',
  '#/exercise/boxes\n',
  '%23%2Fhome',
])('rejects an unsafe or unsupported return value %s', (destination) => {
  const href = '#/access?returnTo=' + encodeURIComponent(destination)
  expect(guestReturnHref(href)).toBe('#/playground')
})

it.each(['playground', 'exercises', 'progress', 'home'] as const)(
  'opens the named public section %s',
  (section) => {
    expect(pageFromHash('#/' + section)).toBe(section)
  },
)
