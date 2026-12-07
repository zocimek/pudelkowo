import { expect, it } from 'vitest'
import type { Op } from '../../src/locales/assembly'
import {
  initialRows,
  matches,
  row,
  sentence,
} from '../../stories/laboratory/fixtures'

it.each([
  ['read', 'Wczytaj do A', 'Read into A'],
  ['set', 'Ustaw A na -2', 'Set A to -2'],
  ['add', 'Zwiększ A o -2', 'Increase A by -2'],
  ['subtract', 'Zmniejsz A o -2', 'Decrease A by -2'],
  ['print', 'Wypisz pudełko A', 'Print box A'],
  ['text', 'Wypisz napis "  Jeżeli  "', 'Print text "  Jeżeli  "'],
  ['newline', 'Przejdź do nowej linii', 'Start a new line'],
  ['jump', 'Skocz do końca', 'Jump to the end'],
  [
    'condition',
    'Jeżeli A ≠ -2 skocz do końca inaczej skocz do 1',
    'If A ≠ -2 then jump to the end otherwise jump to line 1',
  ],
] satisfies [Op, string, string][])(
  'renders %s with its operands in each locale',
  (op, pl, en) => {
    const draft = {
      ...row(op, 'stable-id'),
      box: 'A',
      source: { kind: 'number' as const, value: '-2' },
      text: '  Jeżeli  ',
      compare: '≠',
      no: 'stable-id',
    }
    expect(sentence(draft, [draft], 'pl')).toBe(pl)
    expect(sentence(draft, [draft], 'en')).toBe(en)
  },
)

it('matches recordings by active values and resolved line identities', () => {
  const rows = initialRows('branchTrue')
  const ids = new Map(rows.map((r, i) => [r.id, 'new' + i]))
  const renamed = rows.map((r) => ({
    ...r,
    id: ids.get(r.id)!,
    yes: ids.get(r.yes) ?? r.yes,
    no: ids.get(r.no) ?? r.no,
    text: 'unused in this program',
  }))
  expect(matches(renamed, 'branchTrue')).toBe(true)
  const branch = renamed[1]!
  branch.no = 'removed-id'
  expect(matches(renamed, 'branchTrue')).toBe(false)
  expect(sentence(branch, renamed, 'pl')).toBe(
    'Jeżeli A = 2 skocz do 4 inaczej skocz do [Brak linii]',
  )
  expect(sentence(branch, renamed, 'en')).toBe(
    'If A = 2 then jump to line 4 otherwise jump to [Missing line]',
  )
  expect(matches(initialRows('invalid'), 'invalid')).toBe(false)
})
