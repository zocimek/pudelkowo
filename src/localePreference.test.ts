// @vitest-environment happy-dom
import { beforeEach, expect, it, vi } from 'vitest'
import { readLocale, saveLocale } from './localePreference'

beforeEach(() => localStorage.clear())

it.each(['en', 'pl'] as const)('remembers a saved %s preference', (locale) => {
  expect(saveLocale(locale)).toBe(true)
  expect(localStorage.getItem('pudelkowo-language')).toBe(locale)
  expect(readLocale()).toBe(locale)
})

it('defaults to Polish for missing or unrecognized preferences', () => {
  expect(readLocale()).toBe('pl')
  localStorage.setItem('pudelkowo-language', 'unknown')
  expect(readLocale()).toBe('pl')
})

it('keeps the interface usable when storage access is denied', () => {
  vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
    throw new DOMException('Denied', 'SecurityError')
  })
  expect(readLocale()).toBe('pl')
  expect(saveLocale('en')).toBe(false)
})
