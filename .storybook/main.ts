import type { StorybookConfig } from '@storybook/react-vite'

export default {
  framework: '@storybook/react-vite',
  stories: [
    '../stories/**/*.stories.tsx',
    '../stories/**/*.mdx',
    // Owner-review visual proposals; their styles stay outside src/.
    '../prototypes/design-directions/*.stories.tsx',
  ],
  addons: [
    '@storybook/addon-docs',
    '@storybook/addon-vitest',
    '@storybook/addon-a11y',
  ],
  core: { disableTelemetry: true },
  // TS 7.0 lacks the docgen API. See docs/design-system.md#storybook-docgen.
  features: { docgenServer: false },
  typescript: { reactDocgen: 'react-docgen' },
} satisfies StorybookConfig
