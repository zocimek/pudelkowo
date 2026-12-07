import { defineConfig } from '@playwright/test'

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
      command:
        'vite preview --bypass-lock --outDir dist --base /pudelkowo/app/ --host 127.0.0.1 --port 4181 --strictPort',
      url: 'http://127.0.0.1:4181/pudelkowo/app/',
    },
    {
      command:
        'vite preview --bypass-lock --outDir storybook-static --base /pudelkowo/catalog/ --host 127.0.0.1 --port 4182 --strictPort',
      url: 'http://127.0.0.1:4182/pudelkowo/catalog/',
    },
  ],
})
