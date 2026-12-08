import { expect, it } from 'vitest'
import {
  check,
  destination,
  question,
  materialIdentity,
  transferGuestState,
  onlyGuestAttempts,
  type Item,
} from './simulation'
it.each([
  ['exercises', 's01'],
  ['scenario/demo-trays', 's02'],
  ['exercise/demo-lock', 's03'],
  ['exercise/demo-trays-needed', 's03'],
  ['scenario/demo-trays/exercise/demo-total', 's03'],
  ['scenario/demo-trays/exercise/demo-trays-needed', 's03'],
  ['exercise/demo-total', 's04'],
  ['scenario/demo-trays/exercise/demo-lock', 's04'],
  ['exercise/demo-trays', 's04'],
  ['unknown', 's04'],
])('opens %s at %s', (route, view) => expect(destination(route!)).toBe(view))
it.each([
  ['exercise/demo-lock', 'lock'],
  ['scenario/demo-trays/exercise/demo-total', 'total'],
  ['exercise/demo-trays-needed', 'inverse'],
  ['scenario/demo-trays/exercise/demo-trays-needed', 'inverse'],
])('restores material for %s', (route, id) => expect(question(route!)).toBe(id))
const cases: [Item, string, string][] = [
  ['total', '12', 'success'],
  ['total', '-12', 'wrong'],
  ['inverse', ' +007 ', 'success'],
  ['inverse', '8', 'wrong'],
  ['inverse', '   ', 'blank'],
  ['inverse', '3+4', 'integer'],
  ['inverse', '7,0', 'integer'],
  ['inverse', '1 000', 'group'],
  ['inverse', '1\u00a0000', 'group'],
  ['inverse', '1\u202f000', 'group'],
  ['inverse', '−7', 'minus'],
  ['lock', '', 'blank'],
  ['lock', '7', 'width'],
  ['lock', '008', 'wrong'],
  ['lock', '007', 'success'],
  ['lock', '007 ', 'difference'],
  ['inverse', '7'.repeat(257), 'long'],
  ['inverse', '0'.repeat(255) + '7', 'success'],
]
it.each(cases)('checks %s input %j as %s', (id, raw, outcome) =>
  expect(check(id, raw)).toBe(outcome),
)
it.each([
  ['home', 's06'],
  ['exercise/demo-program', 's05'],
  ['scenario/demo-trays/exercise/demo-program', 's05'],
  ['academy', 's07'],
  ['instructions', 's08'],
  ['progress', 's09'],
  ['profile/history', 's09'],
  ['access', 's10'],
  ['access/register', 's10'],
  ['profiles', 's11'],
  ['recover', 's16'],
  ['verify', 's17'],
  ['family/confirm', 's18'],
  ['playground', 's19'],
  ['academy/path', 's20'],
  ['transfer', 's12'],
  ['devices', 's13'],
  ['practice', 's14'],
  ['settings', 's15'],
  ['practice/total', 's03'],
  ['practice/lock', 's03'],
])('routes %s to %s', (route, id) => expect(destination(route!)).toBe(id))
it('resolves both practice prompts', () => {
  expect(question('practice/total')).toBe('total')
  expect(question('practice/lock')).toBe('lock')
})

it('keeps one work identity for both links to the inverse question', () => {
  expect(
    materialIdentity('scenario/demo-trays/exercise/demo-trays-needed'),
  ).toBe('exercise/demo-trays-needed')
  expect(materialIdentity('exercise/demo-lock')).toBe('exercise/demo-lock')
})
it('moves the exact saved state once and preserves the other learner', () => {
  const guest = { submitted: ['12', null], stage: 'finished' }
  const moved = transferGuestState<'circle' | 'triangle', typeof guest>(
    { guest, triangle: { stage: 'active', submitted: ['', ''] } },
    'circle',
  )
  expect(moved).toEqual({
    circle: guest,
    triangle: { stage: 'active', submitted: ['', ''] },
  })
  expect(transferGuestState(moved, 'circle')).toEqual(moved)
})
it('clears private attempts from memory on exit and keeps guest answers', () => {
  expect(
    onlyGuestAttempts({
      'guest-0-lock@1': '007',
      'circle-0-lock@1': '012',
      'learner:a@example.test-1-total@1': '9',
    }),
  ).toEqual({ 'guest-0-lock@1': '007' })
})
