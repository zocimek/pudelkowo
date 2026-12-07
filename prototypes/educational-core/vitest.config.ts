import { defineConfig } from 'vitest/config'
export default defineConfig({
  test: {
    include: ['prototypes/educational-core/simulation.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['prototypes/educational-core/simulation.ts'],
      reportsDirectory: 'prototypes/educational-core/.qa/coverage',
      reporter: ['text'],
      thresholds: { perFile: true, 100: true },
    },
  },
})
