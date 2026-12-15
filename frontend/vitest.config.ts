import { defineConfig } from 'vitest/config';

// Vitest 5's on-disk module cache goes stale here: every suite then fails at its first describe()
// with "Cannot read properties of undefined (reading 'config')". The `fsModuleCache: false` option
// doesn't take effect (5.1.2), the environment variable does. The suite runs in ~2s without it.
process.env.VITEST_FS_MODULE_CACHE ??= '0';

// Unit tests for the pure modules in src/utils (no DOM, no RPC). E2E lives in e2e/ (Playwright).
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
