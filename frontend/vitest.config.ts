import { defineConfig } from 'vitest/config';

// Unit tests for the pure modules in src/utils (no DOM, no RPC). E2E lives in e2e/ (Playwright).
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
