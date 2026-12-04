import type { Locale } from './locales'

const languageKey = 'pudelkowo-language'
export function readLocale(): Locale {
  try {
    return localStorage.getItem(languageKey) === 'en' ? 'en' : 'pl'
  } catch {
    return 'pl'
  }
}
export function saveLocale(locale: Locale) {
  try {
    localStorage.setItem(languageKey, locale)
    return true
  } catch {
    return false
  }
}
