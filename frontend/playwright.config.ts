import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests against a local Anvil chain with DeployAll.s.sol already broadcast:
 *
 *   anvil
 *   cd contracts && PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 \
 *     forge script script/DeployAll.s.sol --rpc-url http://127.0.0.1:8545 --broadcast
 *   cd frontend && npm run e2e
 *
 * The app runs in E2E mode (VITE_E2E=1): a wagmi mock connector, already connected as Anvil
 * account #4, forwards transactions and EIP-712 signatures to Anvil's unlocked accounts, so the
 * real UI drives real contracts with no browser extension.
 */
const PORT = 41800;

export default defineConfig({
  testDir: './e2e',
  // the specs share one chain and one account, so they run in order
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  globalSetup: './e2e/global-setup.ts',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort --host 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    // process env wins over .env.local, so a developer's indexer/Sepolia settings don't leak in
    env: { VITE_E2E: '1', VITE_DEFAULT_CHAIN_ID: '31337', VITE_INDEXER_URL: '', VITE_REOWN_PROJECT_ID: '' },
  },
});
