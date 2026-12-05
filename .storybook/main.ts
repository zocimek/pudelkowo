import type { StorybookConfig } from '@storybook/react-vite'

export default {
  framework: '@storybook/react-vite',
  stories: ['../stories/**/*.stories.tsx', '../stories/**/*.mdx'],
  addons: [
    '@storybook/addon-docs',
    '@storybook/addon-vitest',
    '@storybook/addon-a11y',
  ],
  core: { disableTelemetry: true },
  features: { docgenServer: false },
  typescript: { reactDocgen: 'react-docgen' },
} satisfies StorybookConfig
