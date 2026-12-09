import { defineConfig } from '@playwright/test'
import { accountPreview } from './account-preview'

export default defineConfig({
  globalSetup: '../../tools/browser-preflight.mjs',
  testMatch: 'session-expiry.spec.ts',
  outputDir: '../../test-results/session-expiry',
  reporter: 'dot',
  workers: 1,
  // The three scenarios share one idle window of at most three minutes.
  timeout: 240_000,
  use: {
    baseURL: accountPreview(),
    // The local --accounts launcher generates a per-run self-signed certificate.
    ignoreHTTPSErrors: true,
    viewport: { width: 1440, height: 900 },
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
  projects: (['chromium'] as const).map((browserName) => ({
    name: browserName,
    use: { browserName },
  })),
})
