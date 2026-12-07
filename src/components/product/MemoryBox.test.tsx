// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { MemoryBox } from './MemoryBox'
afterEach(cleanup)
it('shows the signed value, letter and a localized change only for a changed observation', () => {
  const view = render(
    <dl>
      <MemoryBox locale="pl" letter="A" value={-999999} previous={0} />
    </dl>,
  )
  expect(screen.getByRole('term').textContent).toBe('Pudełko A')
  expect(screen.getByRole('definition').textContent).toBe('-999999Poprzednio 0')
  view.rerender(
    <dl>
      <MemoryBox locale="en" letter="B" value={3} previous={3} />
    </dl>,
  )
  expect(screen.getByRole('term').textContent).toBe('Box B')
  expect(screen.getByRole('definition').textContent).toBe('3')
  view.rerender(
    <dl>
      <MemoryBox locale="en" letter="C" value={0} />
    </dl>,
  )
  expect(screen.getByRole('definition').textContent).toBe('0')
})
