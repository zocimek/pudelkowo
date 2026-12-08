import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: [
      'src/**/*.test.{mjs,ts,tsx}',
      'src/test-support/*.test.mjs',
      'tests/integration/**/*.test.{ts,tsx}',
    ],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: [
        'src/**/*.{ts,tsx}',
        '.ai/scripts/test-env-config.mjs',
        '.ai/scripts/dev-env-config.mjs',
        '.ai/scripts/local-postgres.mjs',
      ],
      exclude: ['src/**/*.test.{mjs,ts,tsx}', 'src/**/*.d.ts', 'src/main.tsx'],
      reporter: ['text', 'html', 'lcov'],
      thresholds: { perFile: true, 100: true },
    },
  },
})
