// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { Button } from './Button'
import { TextField } from './TextField'
import { Select } from './Select'
import { Disclosure } from './Disclosure'
afterEach(cleanup)

it('describes an unavailable action until its explanation is removed', () => {
  const view = render(
    <>
      <p id="sign-in-wait">Try again later.</p>
      <Button label="Sign in" disabled aria-describedby="sign-in-wait" />
    </>,
  )
  expect(
    screen
      .getByRole('button', { name: 'Sign in', description: 'Try again later.' })
      .getAttribute('aria-describedby'),
  ).toBe('sign-in-wait')
  view.rerender(<Button label="Sign in" />)
  expect(
    screen
      .getByRole('button', { name: 'Sign in', description: '' })
      .hasAttribute('aria-describedby'),
  ).toBe(false)
})

it('dispatches the available action and disables the submit action', () => {
  const act = vi.fn()
  const view = render(<Button label="Step" onClick={act} />)
  const button = screen.getByRole('button', { name: 'Step' })
  expect(button.getAttribute('type')).toBe('button')
  fireEvent.click(button)
  view.rerender(<Button label="Step" type="submit" disabled onClick={act} />)
  fireEvent.click(button)
  expect(act.mock.calls).toEqual([[]])
  expect(button.getAttribute('type')).toBe('submit')
})
it('submits natively without a click handler and keeps the requested credential field semantics', () => {
  const submitted = vi.fn()
  const view = render(
    <form
      onSubmit={(event) => {
        event.preventDefault()
        submitted()
      }}
    >
      <TextField
        label="Email"
        value="learner@example.test"
        type="email"
        required
        autoComplete="username"
        onChange={vi.fn()}
      />
      <Button label="Sign in" type="submit" variant="secondary" />
    </form>,
  )
  const email = screen.getByLabelText<HTMLInputElement>('Email')
  expect(email.type).toBe('email')
  expect(email.required).toBe(true)
  expect(email.autocomplete).toBe('username')
  screen.getByRole('button', { name: 'Sign in' }).click()
  expect(submitted).toHaveBeenCalledOnce()
  view.rerender(
    <TextField
      label="Password"
      value=""
      type="password"
      autoComplete="current-password"
      onChange={vi.fn()}
    />,
  )
  expect(screen.getByLabelText<HTMLInputElement>('Password').type).toBe(
    'password',
  )
})
it('links the correction until the caller supplies the recovered value', () => {
  const change = vi.fn()
  const view = render(
    <TextField
      label="Input"
      value=""
      error="Enter a number."
      onChange={change}
    />,
  )
  const input = screen.getByRole('textbox', { name: 'Input' })
  expect(input.getAttribute('aria-describedby')).toBe(
    screen.getByRole('alert').id,
  )
  fireEvent.change(input, { target: { value: '3' } })
  expect(change).toHaveBeenCalledWith('3')
  view.rerender(<TextField label="Input" value="3" onChange={change} />)
  expect(input.getAttribute('aria-invalid')).toBe('false')
  expect(input.hasAttribute('aria-describedby')).toBe(false)
  expect(screen.queryByRole('alert')).toBeNull()
})
it('keeps a named icon action independent from its decorative glyph', () => {
  render(<Button label="Move up" icon={<svg />} iconOnly variant="ghost" />)
  const button = screen.getByRole('button', { name: 'Move up' })
  expect(
    button.querySelector('svg')?.parentElement?.getAttribute('aria-hidden'),
  ).toBe('true')
  expect(button.textContent).toBe('')
})
it('returns stable option values, preserves the shell language and explains invalid operands', async () => {
  const change = vi.fn()
  const view = render(
    <div data-learner-shell="" lang="en">
      <Select
        label="Instruction"
        value="read"
        density="compact"
        lang="pl"
        hideLabel
        invalid
        aria-describedby="reason"
        options={[
          { value: 'read', label: 'Wczytaj do', group: 'Input', lang: 'pl' },
          { value: 'print', label: 'Wypisz napis', group: 'Input' },
          { value: '', label: 'Choose later' },
        ]}
        onChange={change}
      />
      <p id="reason">Choose an available operation.</p>
    </div>,
  )
  const trigger = screen.getByRole('combobox', {
    name: 'Instruction',
    description: 'Choose an available operation.',
  })
  expect(trigger.getAttribute('aria-invalid')).toBe('true')
  fireEvent.keyDown(trigger, { key: 'Enter' })
  const list = await screen.findByRole('listbox', { name: 'Instruction' })
  expect(list.closest('[data-learner-shell]')?.getAttribute('lang')).toBe('en')
  expect(within(list).getByRole('group', { name: 'Input' })).toBeDefined()
  const next = within(list).getByRole('option', { name: 'Choose later' })
  fireEvent.keyDown(next, { key: 'Enter' })
  expect(change).toHaveBeenCalledWith('')
  fireEvent.keyDown(trigger, { key: 'Enter' })
  const reopened = await screen.findByRole('listbox')
  fireEvent.keyDown(
    within(reopened).getByRole('option', { name: 'Wypisz napis' }),
    { key: 'Enter' },
  )
  expect(change).toHaveBeenLastCalledWith('print')
  view.rerender(
    <Select
      label="Instruction"
      value="read"
      disabled
      options={[{ value: 'read', label: 'Read' }]}
      onChange={change}
    />,
  )
  expect(screen.getByLabelText<HTMLButtonElement>('Instruction').disabled).toBe(
    true,
  )
})
it('places optional content in an initially closed native disclosure', () => {
  render(<Disclosure label="Hint">Read A.</Disclosure>)
  const details = screen.getByText('Hint').closest('details')
  expect(details?.open).toBe(false)
  expect(details?.textContent).toContain('Read A.')
})
