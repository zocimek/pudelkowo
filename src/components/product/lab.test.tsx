// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { StepSummary } from './StepSummary'
import { InstructionRow } from './InstructionRow'
import { ProgramOutput } from './ProgramOutput'
afterEach(cleanup)
it('publishes the observed step into the same status region', () => {
  const view = render(<StepSummary locale="en" observation={null} />)
  const status = screen.getByRole('status', { name: 'Step result' })
  expect(status.textContent).toBe('No step yet.')
  const before = {
    boxes: { A: 0, B: 0, C: 0, D: 0 },
    consumed: 0,
    output: '',
    branch: null,
    next: 1,
  }
  view.rerender(
    <StepSummary
      locale="en"
      observation={{
        previous: before,
        current: {
          ...before,
          boxes: { ...before.boxes, A: 3 },
          consumed: 1,
          next: null,
        },
        executed: { line: 1, name: 'Wczytaj do' },
        program: ['Wczytaj do'],
      }}
    />,
  )
  expect(status.textContent).toContain('A 0 → 3 · Input consumed +1')
  expect(status.textContent).toContain('Program finished.')
})
it('distinguishes a same-line next step and forwards removal', () => {
  const remove = vi.fn()
  const view = render(
    <InstructionRow line={2} locale="pl" executed next onRemove={remove}>
      Jeżeli
    </InstructionRow>,
  )
  const group = screen.getByRole('group', {
    name: 'Linia 2 · Wykonano · Następna',
  })
  expect(group.getAttribute('aria-current')).toBe('step')
  fireEvent.click(screen.getByRole('button', { name: 'Usuń linię 2' }))
  expect(remove).toHaveBeenCalledOnce()
  view.rerender(
    <InstructionRow
      line={2}
      locale="pl"
      executed={false}
      next={false}
      onRemove={remove}
    >
      Jeżeli
    </InstructionRow>,
  )
  expect(
    screen.getByRole('group', { name: 'Linia 2' }).hasAttribute('aria-current'),
  ).toBe(false)
})
it('preserves every printed character, including a whitespace-only output', () => {
  const view = render(<ProgramOutput locale="en" value="" />)
  expect(screen.getByText('Printed characters will appear here.')).toBeDefined()
  for (const value of ['  1 \n\n3\n', ' \n']) {
    view.rerender(<ProgramOutput locale="en" value={value} />)
    expect(
      screen.getByRole('region', { name: 'Output' }).querySelector('pre')
        ?.textContent,
    ).toBe(value)
  }
})

it('reads trace rows without editing controls and names both edges of a self-jump', () => {
  const view = render(
    <ol>
      <InstructionRow line={1} locale="en" executed next>
        Skocz do 1
      </InstructionRow>
    </ol>,
  )
  const line = screen.getByRole('listitem')
  expect(line.textContent).toContain('Skocz do 1')
  expect(line.getAttribute('aria-current')).toBe('step')
  expect(screen.getByText('Executed')).toBeDefined()
  expect(screen.getByText('Next')).toBeDefined()
  expect(screen.queryByRole('button')).toBeNull()
  view.rerender(
    <ol>
      <InstructionRow line={1} locale="en" executed={false} next={false}>
        Skocz do 1
      </InstructionRow>
    </ol>,
  )
  expect(line.hasAttribute('aria-current')).toBe(false)
  expect(screen.queryByText('Executed')).toBeNull()
  expect(screen.queryByText('Next')).toBeNull()
})
