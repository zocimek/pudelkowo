import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from '@playwright/test'

const mailbox = resolve('.ai/qa/test-mail')
const setup =
  'Start this checkout with sh .ai/scripts/test-env-up.sh --accounts'

function accountPreview(): string {
  try {
    const descriptor = JSON.parse(readFileSync('.ai/qa/test-env.json', 'utf8'))
    if (
      descriptor.status === 'running' &&
      descriptor.startedByThisRepo === true &&
      descriptor.accounts === true &&
      typeof descriptor.mailbox === 'string' &&
      resolve(descriptor.mailbox) === mailbox &&
      typeof descriptor.baseUrl === 'string'
    ) {
      const url = new URL(descriptor.baseUrl)
      if (
        url.protocol === 'https:' &&
        url.hostname === '127.0.0.1' &&
        url.port &&
        url.href === `${url.origin}/`
      ) {
        return url.href
      }
    }
  } catch {
    throw new Error(setup)
  }
  throw new Error(setup)
}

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
