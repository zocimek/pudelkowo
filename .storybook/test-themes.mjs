import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

import requireBrowserAccess from '../tools/browser-preflight.mjs'

requireBrowserAccess()
const vitest = fileURLToPath(
  new URL('vitest.mjs', import.meta.resolve('vitest/package.json')),
)
const reportDir = mkdtempSync(join(tmpdir(), 'storybook-theme-reports-'))
try {
  for (const theme of ['light', 'dark']) {
    const run = spawnSync(
      process.execPath,
      [vitest, 'run', '--config', 'vitest.storybook.config.ts'],
      {
        stdio: 'inherit',
        env: {
          ...process.env,
          VITE_STORY_THEME: theme,
          STORYBOOK_REPORT_DIR: reportDir,
          STORYBOOK_DISABLE_TELEMETRY: '1',
        },
      },
    )
    if (run.status !== 0) {
      console.error('Storybook accessibility gate FAILED for theme ' + theme)
      process.exitCode = 1
    }
  }
  if (!process.exitCode) {
    const readPass = (theme) =>
      JSON.parse(readFileSync(join(reportDir, theme + '.json'), 'utf8'))
    assert.deepEqual(
      readPass('light'),
      readPass('dark'),
      'Both themes must complete the same story inventory',
    )
  }
} finally {
  rmSync(reportDir, { recursive: true, force: true })
}
