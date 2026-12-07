// @vitest-environment happy-dom
import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Confirmation } from './Confirmation'

it('opens a named dialog, cancels and then confirms once', () => {
  const confirm = vi.fn()
  render(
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
  const modal = screen.getByRole('dialog', { name: 'Finish practice?' })
  expect(modal.getAttribute('aria-describedby')).toBe(
    screen.getByText('Keep the current answers.').id,
  )
  fireEvent.click(within(modal).getByRole('button', { name: 'Cancel' }))
  expect(modal.hasAttribute('open')).toBe(false)
  expect(confirm).not.toHaveBeenCalled()
  fireEvent.click(trigger)
  fireEvent.click(within(modal).getByRole('button', { name: 'Finish' }))
  expect(modal.hasAttribute('open')).toBe(false)
  expect(confirm).toHaveBeenCalledOnce()
})
