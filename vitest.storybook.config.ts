import { mergeConfig, defineConfig } from 'vitest/config'
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin'
import { playwright } from '@vitest/browser-playwright'
import vite from './vite.config'
import AccessibilityReporter from './.storybook/reporter'

const theme = process.env.VITE_STORY_THEME
if (theme !== 'light' && theme !== 'dark')
  throw new Error('Use npm run test:storybook to run both themes')
export default mergeConfig(
  vite,
  defineConfig({
    // The catalog loads the drag provider through stories discovered by the addon.
    // Pre-bundle its entry points before running either theme's accessibility checks.
    optimizeDeps: {
      include: [
        '@dnd-kit/react',
        '@dnd-kit/dom',
        '@dnd-kit/collision',
        '@dnd-kit/abstract',
      ],
    },
    plugins: [storybookTest({ configDir: '.storybook' })],
    test: {
      name: 'storybook-' + theme,
      reporters: ['default', new AccessibilityReporter()],
      browser: {
        enabled: true,
        headless: true,
        provider: playwright({
          contextOptions: {
            colorScheme: theme === 'light' ? 'dark' : 'light',
            reducedMotion: 'reduce',
          },
        }),
        instances: [{ browser: 'chromium' }],
      },
    },
  }),
)
