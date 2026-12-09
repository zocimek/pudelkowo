import { defineConfig } from '@playwright/test'
import { accountPreview } from './account-preview'

export default defineConfig({
  globalSetup: '../../tools/browser-preflight.mjs',
  testMatch: 'individual-access.spec.ts',
  outputDir: '../../test-results/individual-access',
  reporter: 'dot',
  workers: 1,
  timeout: 60_000,
  use: {
    baseURL: accountPreview(),
    // The local --accounts launcher generates a per-run self-signed certificate.
    ignoreHTTPSErrors: true,
    viewport: { width: 1440, height: 900 },
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
  projects: (['chromium', 'firefox', 'webkit'] as const).map((browserName) => ({
    name: browserName,
    use: { browserName },
  })),
})
