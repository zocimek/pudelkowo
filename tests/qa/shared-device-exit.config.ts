import { defineConfig } from '@playwright/test'
import accountQa from './individual-access.config'

export default defineConfig(accountQa, {
  testMatch: 'shared-device-exit.spec.ts',
  outputDir: '../../test-results/shared-device-exit',
  projects: accountQa.projects!.map((project) =>
    project.name === 'chromium'
      ? {
          ...project,
          use: {
            ...project.use,
            channel: 'chromium',
            launchOptions: {
              ignoreDefaultArgs: ['--disable-back-forward-cache'],
            },
          },
        }
      : project,
  ),
})
