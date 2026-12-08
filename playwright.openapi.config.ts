import { defineConfig } from '@playwright/test'

const address = process.env.PUDELKOWO_FIXTURE_ADDR
const outputDir = process.env.PUDELKOWO_FIXTURE_RESULTS
if (
  !address ||
  !/^127\.0\.0\.1:[1-9]\d{0,4}$/.test(address) ||
  !process.env.PUDELKOWO_FIXTURE_BINARY ||
  !outputDir ||
  !process.env.PUDELKOWO_FIXTURE_STATIC ||
  !process.env.PUDELKOWO_FIXTURE_SPEC
) {
  throw new Error('Start the isolated fixture with npm run test:api:browser')
}

const baseURL = `http://${address}`
export default defineConfig({
  globalSetup: './tools/browser-preflight.mjs',
  testDir: './tests/fixtures/openapi/browser',
  outputDir,
  use: { baseURL },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: {
    command:
      'exec "$PUDELKOWO_FIXTURE_BINARY" -test.v -test.run=^TestServeFixture$',
    url: `${baseURL}/readyz`,
    reuseExistingServer: false,
    timeout: 10_000,
    stdout: 'pipe',
  },
})
