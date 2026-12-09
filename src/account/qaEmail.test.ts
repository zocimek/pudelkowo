import { expect, it } from 'vitest'
import { normalizeQaEmail } from './qaEmail'

const local64 = 'a'.repeat(64)
const label63 = 'b'.repeat(63)
const address254 =
  local64 + '@' + label63 + '.' + label63 + '.' + 'c'.repeat(56) + '.test'
const address255 = address254.replace('.test', 'c.test')

it.each([
  ['  QA_User+1.Team-2@A-1.B.TEST  ', 'qa_user+1.team-2@a-1.b.test'],
  ['+@a.test', '+@a.test'],
  [local64 + '@a.test', local64 + '@a.test'],
  ['a@' + label63 + '.test', 'a@' + label63 + '.test'],
  [address254, address254],
])('accepts and lowercases a valid QA mailbox %#', (input, expected) => {
  expect(normalizeQaEmail(input)).toBe(expected)
})

it.each([
  '',
  '  ',
  '.a@example.test',
  'a.@example.test',
  'a..b@example.test',
  "o'brien@example.test",
  'first last@example.test',
  '@example.test',
  'x@@example.test',
  'x@-.test',
  'x@-a.test',
  'x@a-.test',
  'x@a..test',
  'x@a_b.test',
  'x@test',
  'x@example.test.',
  'x@example.com',
  'K@example.test',
  '\tx@example.test',
  'x@example.test\n',
  'x@example.test\u00a0',
  local64 + 'a@a.test',
  'a@' + label63 + 'b.test',
  address255,
])('rejects invalid QA mailbox %#', (input) => {
  expect(normalizeQaEmail(input)).toBeNull()
})

it('counts address length separately from local and domain label length', () => {
  expect(address254).toHaveLength(254)
  expect(address255).toHaveLength(255)
})
