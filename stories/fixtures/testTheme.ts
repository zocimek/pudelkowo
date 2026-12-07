import type { Theme } from '../../.storybook/inventory'

// The browser runner creates its worker before loading preview modules.
// Interactive Storybook deliberately follows its toolbar or the OS preference.
export function expectedTestTheme(): Theme | undefined {
  if (!('__vitest_worker__' in globalThis)) return undefined
  const configured: unknown = import.meta.env.VITE_STORY_THEME
  if (configured !== 'light' && configured !== 'dark') {
    throw new Error('Missing Storybook browser test theme')
  }
  return configured
}
