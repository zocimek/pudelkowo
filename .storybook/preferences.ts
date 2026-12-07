import { createContext } from 'react'
import type { Locale } from '../src/locales'
import type { Appearance } from '../src/design-system/learner/navigation'

export const StoryPreferences = createContext<{
  theme: Appearance
  changeLocale: (locale: Locale) => void
  changeTheme: (preference: Appearance) => void
} | null>(null)
