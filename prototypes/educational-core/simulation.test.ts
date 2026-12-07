import { expect, it } from 'vitest'
import { check, destination, question, type Item } from './simulation'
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
