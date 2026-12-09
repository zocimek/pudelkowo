// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App'
import * as preference from './localePreference'

afterEach(cleanup)

it('labels the current section and its exercise detail for assistive technology', () => {
  window.history.replaceState(null, '', '#/exercises')
  render(<App />)
  const link = screen.getByRole('link', { name: 'Zadania' })
  expect(link.getAttribute('aria-current')).toBe('page')
  window.history.replaceState(null, '', '#/exercise/boxes')
  fireEvent(window, new Event('hashchange'))
  expect(
    screen.getByRole('link', { name: 'Zadania' }).getAttribute('aria-current'),
  ).toBe('location')
  expect(document.title).toBe('Zadanie · AlgoLab')
})

it('offers a route back from an unknown page', () => {
  window.history.replaceState(null, '', '#/unknown')
  render(<App />)
  expect(
    screen.getByRole('link', { name: 'Wróć do pracowni' }).getAttribute('href'),
  ).toBe('#/playground')
})

it('explains a failed save and clears the notice after a successful retry', () => {
  const save = vi
    .spyOn(preference, 'saveLocale')
    .mockReturnValueOnce(false)
    .mockReturnValue(true)
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: 'EN' }))
  expect(save).toHaveBeenCalledWith('en')
  expect(screen.getByRole('status').textContent).toContain('only in this tab')
  expect(document.documentElement.lang).toBe('en')
  fireEvent.click(screen.getByRole('button', { name: 'PL' }))
  expect(screen.queryByRole('status')).toBeNull()
  expect(document.documentElement.lang).toBe('pl')
})

it('renders the learner home inside a single public main landmark', () => {
  window.history.replaceState(null, '', '#/home')
  render(<App />)
  expect(screen.getAllByRole('main')).toHaveLength(1)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
    'Odkryj, jak program zmienia liczby',
  )
  expect(screen.queryByRole('link', { name: 'Akademia' })).toBeNull()
  expect(screen.getByText('Zwiększ A o 1').getAttribute('lang')).toBe('pl')
  fireEvent.click(screen.getByRole('button', { name: 'Wykonaj krok' }))
  fireEvent.click(screen.getByRole('button', { name: 'EN' }))
  expect(screen.getByText('Increase A by 1').getAttribute('lang')).toBe('en')
  expect(document.querySelector('[data-box="A"] strong')?.textContent).toBe('3')
  expect(screen.getByRole('button', { name: 'Start again' })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'PL' }))
  expect(screen.getByText('Zwiększ A o 1').getAttribute('lang')).toBe('pl')
  expect(document.querySelector('[data-box="A"] strong')?.textContent).toBe('3')
})

it('saves an explicit theme or explains its session-only fallback independently of the language', () => {
  vi.spyOn(preference, 'saveAppearance')
    .mockReturnValueOnce(false)
    .mockReturnValue(true)
  vi.spyOn(preference, 'saveLocale').mockReturnValue(false)
  render(<App />)
  const theme = screen.getByRole('combobox', { name: 'Motyw' })
  fireEvent.keyDown(theme, { key: 'ArrowDown' })
  fireEvent.keyDown(screen.getByRole('option', { name: 'Ciemny' }), {
    key: 'Enter',
  })
  expect(document.documentElement.dataset.shellTheme).toBe('dark')
  expect(screen.getByRole('status').textContent).toContain('Wybrany motyw')
  fireEvent.click(screen.getByRole('button', { name: 'EN' }))
  expect(screen.getByRole('status').textContent).toContain('Your theme choice')
  expect(screen.getByRole('status').textContent).toContain(
    'Your language choice',
  )
  fireEvent.keyDown(theme, { key: 'ArrowDown' })
  fireEvent.keyDown(screen.getByRole('option', { name: 'System' }), {
    key: 'Enter',
  })
  expect(screen.getByRole('status').textContent).not.toContain('theme')
  expect(screen.getByRole('status').textContent).toContain('language')
})
