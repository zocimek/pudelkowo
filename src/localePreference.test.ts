// @vitest-environment happy-dom
import { beforeEach, expect, it, vi } from 'vitest'
import {
  readLocale,
  saveLocale,
  applyAppearance,
  readAppearance,
  saveAppearance,
} from './localePreference'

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

it('validates stored appearance and restores its real value before a new visit', () => {
  expect(readAppearance()).toBe('system')
  localStorage.setItem('pudelkowo-theme', 'future-value')
  expect(readAppearance()).toBe('system')
  for (const appearance of ['light', 'dark', 'system'] as const) {
    expect(saveAppearance(appearance)).toBe(true)
    expect(readAppearance()).toBe(appearance)
  }
})
it('synchronizes document and browser chrome with the chosen appearance and restores OS following', () => {
  const metas = ['light', 'dark'].map((theme) => {
    const meta = document.createElement('meta')
    meta.name = 'theme-color'
    meta.dataset.theme = theme
    document.head.append(meta)
    return meta
  })
  for (const theme of ['dark', 'light', 'system'] as const) {
    applyAppearance(theme)
    expect(document.documentElement.dataset.shellTheme).toBe(theme)
    expect(metas.map((el) => el.media)).toEqual(
      theme === 'system'
        ? ['(prefers-color-scheme: light)', '(prefers-color-scheme: dark)']
        : theme === 'light'
          ? ['all', 'not all']
          : ['not all', 'all'],
    )
  }
  metas.forEach((meta) => meta.remove())
})
