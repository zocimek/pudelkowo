import type { Locale } from './locales'
import type { Appearance } from './design-system/learner/navigation'

export const guestLocaleKey = 'pudelkowo-language'
const themeKey = 'pudelkowo-theme'
function read(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}
export function readLocale(): Locale {
  return read(guestLocaleKey) === 'en' ? 'en' : 'pl'
}
export function saveLocale(locale: Locale) {
  return save(guestLocaleKey, locale)
}
export function parseAppearance(value: unknown): Appearance {
  return value === 'light' || value === 'dark' ? value : 'system'
}
export function readAppearance() {
  return parseAppearance(read(themeKey))
}
export function saveAppearance(value: Appearance) {
  return save(themeKey, value)
}
export function applyAppearance(value: Appearance) {
  document.documentElement.dataset.shellTheme = value
  for (const meta of document.querySelectorAll<HTMLMetaElement>(
    'meta[name="theme-color"][data-theme]',
  )) {
    meta.media =
      value === 'system'
        ? '(prefers-color-scheme: ' + meta.dataset.theme + ')'
        : value === meta.dataset.theme
          ? 'all'
          : 'not all'
  }
}
