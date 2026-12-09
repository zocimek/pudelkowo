import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from '@playwright/test'

const root = fileURLToPath(new URL('../..', import.meta.url))
const checkout = createHash('sha256').update(root).digest('hex').slice(0, 12)
const setup =
  'From this checkout, start sh .ai/scripts/test-env-up.sh --accounts'

function familyPreview(): string {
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
  testMatch: 'family-access.spec.ts',
  outputDir: '../../test-results/family-access',
  preserveOutput: 'never',
  reporter: 'list',
  workers: 1,
  timeout: 90_000,
  use: {
    baseURL: familyPreview(),
    // Only the checkout-owned loopback preview uses this run's self-signed TLS.
    ignoreHTTPSErrors: true,
    serviceWorkers: 'block',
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
