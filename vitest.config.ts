import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: [
      'src/**/*.test.{mjs,ts,tsx}',
      'tests/integration/**/*.test.{ts,tsx}',
      'stories/laboratory/narrowScreen.test.ts',
    ],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: [
        'src/**/*.{ts,tsx}',
        'stories/laboratory/narrowScreen.ts',
        'tools/openapi/assert-wire.mjs',
        '.ai/scripts/test-env-config.mjs',
        '.ai/scripts/dev-env-config.mjs',
        '.ai/scripts/local-postgres.mjs',
        '.ai/scripts/agent-routes.mjs',
      ],
      exclude: ['src/**/*.test.{mjs,ts,tsx}', 'src/**/*.d.ts', 'src/main.tsx'],
      reporter: ['text', 'html', 'lcov'],
      thresholds: { perFile: true, 100: true },
    },
  },
})
