import { createElement } from 'react'
import { useGlobals } from 'storybook/preview-api'
import { applyAppearance, parseAppearance } from '../src/localePreference'
import { StoryPreferences } from './preferences'
import type { Preview } from '@storybook/react-vite'
import { inventory } from './inventory'
import '../src/styles.css'
import './preview.css'

import { expectedTestTheme } from '../stories/fixtures/testTheme'

export const accessibility = {
  test: 'error',
  options: { rules: { 'color-contrast': { enabled: true } } },
} as const
const preview: Preview = {
  globalTypes: {
    theme: {
      toolbar: {
        title: 'Theme',
        items: ['system', 'light', 'dark'],
        dynamicTitle: true,
      },
    },
    locale: {
      toolbar: { title: 'Language', items: ['en', 'pl'], dynamicTitle: true },
    },
  },
  initialGlobals: {
    theme: import.meta.env.VITE_STORY_THEME || 'system',
    locale: 'en',
  },
  parameters: { a11y: accessibility, backgrounds: { disable: true } },
  decorators: [
    (Story, { globals, parameters, id }) => {
      if (
        JSON.stringify(parameters.a11y) !== JSON.stringify(accessibility) ||
        globals.a11y?.manual ||
        globals.ghostStories
      )
        throw new Error('Story accessibility policy cannot be overridden')
      if (
        expectedTestTheme() &&
        JSON.stringify(parameters.checkpoints) !==
          JSON.stringify(inventory[id as keyof typeof inventory])
      )
        throw new Error('Missing story checkpoint declaration: ' + id)
      const [, updateGlobals] = useGlobals()
      const preference = parseAppearance(globals.theme)
      applyAppearance(preference)
      document.documentElement.lang = globals.locale
      return createElement(
        StoryPreferences.Provider,
        {
          value: {
            theme: preference,
            changeTheme: (theme) => updateGlobals({ theme }),
            changeLocale: (locale) => updateGlobals({ locale }),
          },
        },
        Story(),
      )
    },
  ],
}
export default preview
