import { expect, it } from 'vitest'
import {
  accessHref,
  accessMode,
  accessModeHref,
  accessToken,
  guestReturnHref,
  pageFromHash,
  scrubAccessToken,
} from './routes'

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
  '#/access/unknown',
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

it.each([
  'signin',
  'enroll',
  'resend',
  'recover',
  'activate',
  'reset',
] as const)('routes %s and retains the allowed guest destination', (mode) => {
  const href = accessModeHref(mode, '#/home')
  expect(pageFromHash(href)).toBe('access')
  expect(accessMode(href)).toBe(mode)
  expect(guestReturnHref(href)).toBe('#/home')
})
it.each([
  [
    '#/access/activate?token=proof_1',
    'proof_1',
    '#/access/activate?returnTo=%23%2Fplayground',
  ],
  [
    '#/access/reset?token=proof_2&returnTo=%23%2Fhome',
    'proof_2',
    '#/access/reset?returnTo=%23%2Fhome',
  ],
  [
    '#/access/reset?token=one&token=two',
    null,
    '#/access/reset?returnTo=%23%2Fplayground',
  ],
  [
    '#/access/reset?token=%0A',
    null,
    '#/access/reset?returnTo=%23%2Fplayground',
  ],
  ['#/access/reset', null, '#/access/reset'],
  ['#/access?token=ignore', null, '#/access?token=ignore'],
] as const)('constrains and cleans mail link %s', (hash, token, clean) => {
  expect(accessToken(hash)).toBe(token)
  expect(scrubAccessToken(hash)).toBe(clean)
})
