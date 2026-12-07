// @vitest-environment happy-dom
import { useState } from 'react'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { OperandField, type OperandDraft } from './OperandField'

afterEach(cleanup)

it('keeps opening and Escape read-only, writes each literal verbatim, and returns to a box by keyboard', async () => {
  const change = vi.fn()
  function Editor() {
    const [value, setValue] = useState<OperandDraft>({
      kind: 'box',
      value: 'B',
    })
    return (
      <OperandField
        locale="pl"
        sourceLabel="Źródło argumentu · Linia 02"
        numberLabel="Argument · Linia 02"
        value={value}
        onChange={(next) => {
          setValue(next)
          change(next)
        }}
      />
    )
  }
  render(<Editor />)
  const trigger = screen.getByRole('combobox', {
    name: 'Źródło argumentu · Linia 02',
  })
  const open = async () => {
    fireEvent.keyDown(trigger, { key: 'Enter' })
    return within(await screen.findByRole('listbox'))
  }
  const options = await open()
  expect(options.getAllByRole('option').map((el) => el.textContent)).toEqual([
    'Pudełko A',
    'Pudełko B',
    'Pudełko C',
    'Pudełko D',
    'Wpisz liczbę…',
  ])
  expect(
    options.getByRole('group', { name: 'Wartość z pudełka' }),
  ).toBeDefined()
  fireEvent.keyDown(options.getByRole('option', { name: 'Pudełko B' }), {
    key: 'Escape',
  })
  await waitFor(() => expect(document.activeElement).toBe(trigger))
  expect(change).not.toHaveBeenCalled()
  fireEvent.keyDown(
    (await open()).getByRole('option', { name: 'Wpisz liczbę…' }),
    { key: 'Enter' },
  )
  const number = await screen.findByRole('textbox', {
    name: 'Argument · Linia 02',
  })
  await waitFor(() => expect(document.activeElement).toBe(number))
  expect(change).toHaveBeenLastCalledWith({ kind: 'number', value: '' })
  for (const draft of ['-', '-7', '0', '4x', 'A', '0007', '']) {
    fireEvent.change(number, { target: { value: draft } })
    expect(change).toHaveBeenLastCalledWith({ kind: 'number', value: draft })
    expect((number as HTMLInputElement).value).toBe(draft)
  }
  fireEvent.keyDown((await open()).getByRole('option', { name: 'Pudełko D' }), {
    key: 'Enter',
  })
  await waitFor(() => expect(document.activeElement).toBe(trigger))
  expect(change).toHaveBeenLastCalledWith({ kind: 'box', value: 'D' })
  expect(trigger.textContent).toBe('D')
  expect(screen.queryByRole('textbox')).toBeNull()
})
