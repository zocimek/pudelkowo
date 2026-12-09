import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from '@playwright/test'

const root = fileURLToPath(new URL('../..', import.meta.url))
const checkout = createHash('sha256').update(root).digest('hex').slice(0, 12)

function accountPreview(): string {
  const setup =
    'From the checkout root, start VITE_FAMILY_ACCESS=true sh .ai/scripts/test-env-up.sh --accounts'
  try {
    const descriptor = JSON.parse(readFileSync('.ai/qa/test-env.json', 'utf8'))
    const owner = JSON.parse(readFileSync('.ai/qa/test-env-owner.json', 'utf8'))
    const url = new URL(descriptor.baseUrl)
    const port = Number(url.port)
    if (
      descriptor.status === 'running' &&
      descriptor.startedByThisRepo === true &&
      descriptor.accounts === true &&
      descriptor.mailbox === '.ai/qa/test-mail' &&
      owner.accounts === true &&
      owner.checkout === checkout &&
      /^[a-f0-9]{32}$/.test(owner.id) &&
      descriptor.runId === owner.id &&
      owner.project === `pudelkowo-qa-${checkout}-${owner.id}` &&
      owner.endpoints.web === port &&
      descriptor.services[1].container === owner.project + '-postgres-1' &&
      url.protocol === 'https:' &&
      url.hostname === '127.0.0.1' &&
      port &&
      url.href === `${url.origin}/`
    ) {
      return url.href
    }
  } catch {
    throw new Error(setup)
  }
  throw new Error(setup)
}

export default defineConfig({
  globalSetup: '../../tools/browser-preflight.mjs',
  testMatch: 'profile-preferences.spec.ts',
  outputDir: '../../test-results/profile-preferences',
  preserveOutput: 'never',
  reporter: [['list', { printSteps: true }]],
  workers: 1,
  timeout: 90_000,
  use: {
    baseURL: accountPreview(),
    // The checkout-owned accounts preview uses a per-run self-signed certificate.
    ignoreHTTPSErrors: true,
    serviceWorkers: 'block',
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
  projects: (['chromium', 'firefox', 'webkit'] as const).map((browserName) => ({
    name: browserName,
    use: { browserName },
  })),
})
