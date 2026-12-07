// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { TaskInstructions } from './TaskInstructions'

afterEach(cleanup)

it('keeps the native disclosure choice when its material is translated', () => {
  const view = render(
    <TaskInstructions
      locale="en"
      label="Task instructions"
      summary="Count the counters."
      illustration={<figure>Three trays</figure>}
    >
      <p>Read the number of counters on one tray.</p>
    </TaskInstructions>,
  )
  const details = screen.getByText('Task instructions').closest('details')!
  expect(details.open).toBe(true)
  expect(screen.getByText('Three trays')).toBeDefined()
  details.open = false
  view.rerender(
    <TaskInstructions
      locale="pl"
      label="Treść zadania"
      summary="Policz żetony."
    >
      <p>Wczytaj liczbę żetonów na jednej tacy.</p>
    </TaskInstructions>,
  )
  expect(screen.getByText('Treść zadania').closest('details')).toBe(details)
  expect(details.open).toBe(false)
  expect(screen.queryByRole('figure')).toBeNull()
})

it('allows a closed first render without a summary or an illustration', () => {
  const { container } = render(
    <TaskInstructions locale="en" label="Task instructions" initialOpen={false}>
      <p>Print two spaces.</p>
    </TaskInstructions>,
  )
  expect(container.querySelector('summary')?.textContent).toBe(
    'Task instructions',
  )
  expect(container.querySelector('details')?.open).toBe(false)
  expect(container.querySelector('[data-task-summary]')).toBeNull()
  expect(container.querySelector('[data-task-illustration]')).toBeNull()
})
