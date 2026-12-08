import { defineConfig } from '@playwright/test'

import { app } from './tests/storybook/deployment'

export default defineConfig({
  globalSetup: './tools/browser-preflight.mjs',
  testDir: './tests/storybook',
  use: { serviceWorkers: 'block' },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    ...(['firefox', 'webkit'] as const).map((browserName) => ({
      name: browserName,
      testMatch: [
        '**/app-contrast.spec.ts',
        '**/appearance.spec.ts',
        '**/drag.spec.ts',
        '**/foundations.spec.ts',
        '**/guest-deployment.spec.ts',
        '**/overlays.spec.ts',
        '**/operand.spec.ts',
        '**/laboratory-language.spec.ts',
        '**/live-progress.spec.ts',
        '**/workspace.spec.ts',
      ],
      use: { browserName },
    })),
  ],
  webServer: [
    {
      command: `node tests/storybook/serve-production.mjs ${app}`,
      url: app,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
    },
    {
      command:
        'vite preview --bypass-lock --outDir storybook-static --base /pudelkowo/catalog/ --host 127.0.0.1 --port 4182 --strictPort',
      url: 'http://127.0.0.1:4182/pudelkowo/catalog/',
    },
  ],
})
