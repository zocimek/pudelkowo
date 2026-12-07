// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import App from '../../src/App'

afterEach(cleanup)

it('restores a saved language at a deep link and preserves the route across language changes', () => {
  localStorage.setItem('pudelkowo-language', 'en')
  window.history.replaceState(null, '', '#/exercise/boxes')
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Exercise' })).toBeDefined()
  expect(
    screen
      .getByRole('link', { name: 'Exercises' })
      .getAttribute('aria-current'),
  ).toBe('location')
  fireEvent.click(screen.getByRole('button', { name: 'PL' }))
  expect(localStorage.getItem('pudelkowo-language')).toBe('pl')
  expect(screen.getByRole('heading', { name: 'Zadanie' })).toBeDefined()
  expect(window.location.hash).toBe('#/exercise/boxes')
})
