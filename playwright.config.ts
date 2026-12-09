import { defineConfig } from '@playwright/test'
import { nestedApp } from './tests/e2e/deployment'

const sharedPreview = process.env.PUDELKOWO_QA_URL
if (sharedPreview && !/^https?:\/\/127\.0\.0\.1:\d+\/?$/.test(sharedPreview)) {
  throw new Error(
    'PUDELKOWO_QA_URL must point to a local IPv4 loopback preview',
  )
}

export default defineConfig({
  globalSetup: './tools/browser-preflight.mjs',
  testDir: './tests/e2e',
  testIgnore: sharedPreview ? '**/*.static.spec.ts' : undefined,
  use: {
    baseURL: sharedPreview || 'http://127.0.0.1:4173',
    ignoreHTTPSErrors: sharedPreview?.startsWith('https://'),
  },
  projects: (['chromium', 'firefox', 'webkit'] as const).map((browserName) => ({
    name: browserName,
    use: { browserName },
  })),
  webServer: sharedPreview
    ? undefined
    : [
        {
          command:
            'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
          url: 'http://127.0.0.1:4173',
        },
        {
          command: `node tests/storybook/serve-production.mjs ${nestedApp} --build`,
          env: { VITE_INDIVIDUAL_ACCESS: 'true', VITE_FAMILY_ACCESS: 'true' },
          url: nestedApp,
          gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
        },
      ],
})
