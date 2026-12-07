// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Confirmation } from './Confirmation'

afterEach(cleanup)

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
  expect(trigger.hasAttribute('inert')).toBe(true)
  view.rerender(
    <Confirmation
      title="Finish practice?"
      description="Keep the current answers."
      action="Finish"
      cancel="Back"
      onConfirm={confirm}
    />,
  )
  expect(trigger.hasAttribute('inert')).toBe(true)
  expect(modal.getAttribute('aria-describedby')).toBe(
    screen.getByText('Keep the current answers.').id,
  )
  fireEvent.click(within(modal).getByRole('button', { name: 'Back' }))
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  expect(trigger.hasAttribute('inert')).toBe(false)
  await waitFor(() => expect(document.activeElement).toBe(trigger))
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

it('gives confirmed navigation its destination after closing and otherwise restores the trigger', async () => {
  const confirm = vi.fn()
  const resolveTarget = vi.fn<() => HTMLElement | null>()
  render(
    <div>
      <button>First instruction</button>
      <Confirmation
        title="Start empty?"
        description="Clear the rows."
        action="Start empty"
        cancel="Keep program"
        onConfirm={confirm}
        focusAfterConfirm={resolveTarget}
      />
    </div>,
  )
  const destination = screen.getByRole('button', { name: 'First instruction' })
  const trigger = screen.getByRole('button', { name: 'Start empty' })
  fireEvent.click(trigger)
  let modal = await screen.findByRole('alertdialog')
  fireEvent.click(within(modal).getByRole('button', { name: 'Keep program' }))
  await waitFor(() => expect(document.activeElement).toBe(trigger))
  expect(resolveTarget).not.toHaveBeenCalled()
  resolveTarget.mockReturnValueOnce(destination)
  fireEvent.click(trigger)
  modal = await screen.findByRole('alertdialog')
  expect(destination.hasAttribute('inert')).toBe(true)
  fireEvent.click(within(modal).getByRole('button', { name: 'Start empty' }))
  await waitFor(() => expect(document.activeElement).toBe(destination))
  expect(destination.hasAttribute('inert')).toBe(false)
  resolveTarget.mockReturnValueOnce(null)
  fireEvent.click(trigger)
  modal = await screen.findByRole('alertdialog')
  fireEvent.click(within(modal).getByRole('button', { name: 'Start empty' }))
  await waitFor(() => expect(document.activeElement).toBe(trigger))
  expect(confirm).toHaveBeenCalledTimes(2)
})
it('releases its background when an open Radix Alert Dialog unmounts', async () => {
  const view = render(
    <div>
      <button>Outside the dialog</button>
      <Confirmation
        title="Leave?"
        description="End this session."
        action="Leave"
        cancel="Stay"
        onConfirm={vi.fn()}
      />
    </div>,
  )
  const background = screen.getByRole('button', { name: 'Outside the dialog' })
  fireEvent.click(screen.getByRole('button', { name: 'Leave' }))
  await screen.findByRole('alertdialog')
  expect(background.hasAttribute('inert')).toBe(true)
  view.rerender(
    <div>
      <button>Outside the dialog</button>
    </div>,
  )
  expect(background.hasAttribute('inert')).toBe(false)
  background.focus()
  expect(document.activeElement).toBe(background)
})
