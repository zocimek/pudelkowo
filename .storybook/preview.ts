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
      toolbar: { title: 'Theme', items: ['light', 'dark'], dynamicTitle: true },
    },
    locale: {
      toolbar: { title: 'Language', items: ['en', 'pl'], dynamicTitle: true },
    },
  },
  initialGlobals: {
    theme:
      import.meta.env.VITE_STORY_THEME ||
      (globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'),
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
      document.documentElement.dataset.theme = globals.theme
      document.documentElement.lang = globals.locale
      return Story()
    },
  ],
}
export default preview
