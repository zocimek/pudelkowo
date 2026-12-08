import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: [
      'src/**/*.test.{ts,tsx}',
      'src/test-support/*.test.mjs',
      'tests/integration/**/*.test.{ts,tsx}',
    ],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: [
        'src/**/*.{ts,tsx}',
        '.ai/scripts/test-env-config.mjs',
        'tools/openapi/assert-wire.mjs',
      ],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/**/*.d.ts', 'src/main.tsx'],
      reporter: ['text', 'html', 'lcov'],
      thresholds: { perFile: true, 100: true },
    },
  },
})
