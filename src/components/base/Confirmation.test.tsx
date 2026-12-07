// @vitest-environment happy-dom
import {
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Confirmation } from './Confirmation'

it('opens a named dialog, cancels and then confirms once', async () => {
  const confirm = vi.fn()
  const view = render(
    <Confirmation
      title="Finish practice?"
      description="Keep the current answers."
      action="Finish"
      cancel="Cancel"
      onConfirm={confirm}
    />,
  )
  const trigger = screen.getByRole('button', { name: 'Finish' })
  fireEvent.click(trigger)
  const modal = await screen.findByRole('alertdialog', {
    name: 'Finish practice?',
  })
  expect(modal.getAttribute('aria-describedby')).toBe(
    screen.getByText('Keep the current answers.').id,
  )
  fireEvent.click(within(modal).getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  expect(confirm).not.toHaveBeenCalled()
  view.rerender(
    <Confirmation
      destructive
      title="Discard?"
      description="Discard this draft."
      action="Discard"
      cancel="Cancel"
      onConfirm={confirm}
    />,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
  const discard = await screen.findByRole('alertdialog', { name: 'Discard?' })
  expect(
    within(discard).getByRole('button', { name: 'Discard' }).dataset.variant,
  ).toBe('destructive')
  fireEvent.click(within(discard).getByRole('button', { name: 'Discard' }))
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  expect(confirm).toHaveBeenCalledOnce()
})
