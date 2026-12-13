import { defineConfig } from 'vitest/config'
export default defineConfig({
  test: {
    include: ['prototypes/educational-core/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: [
        'prototypes/educational-core/simulation.ts',
        'prototypes/educational-core/program.ts',
        'prototypes/educational-core/accountFixtures.ts',
        'prototypes/educational-core/workspaceProgram.ts',
        'prototypes/educational-core/typedAnswer.ts',
      ],
      reportsDirectory: 'prototypes/educational-core/.qa/coverage',
      reporter: ['text'],
      thresholds: { perFile: true, 100: true },
    },
  },
})
