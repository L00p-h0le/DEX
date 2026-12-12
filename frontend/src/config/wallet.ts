import { createConfig, http, type Config } from 'wagmi';
import { injected, mock } from 'wagmi/connectors';
import { anvil, sepolia } from 'wagmi/chains';
import type { AppKitNetwork } from '@reown/appkit/networks';

/**
 * Wallet + chain configuration.
 *
 * With VITE_REOWN_PROJECT_ID set (free at https://dashboard.reown.com), wallets connect through
 * Reown AppKit: injected wallets, WalletConnect QR / mobile, Coinbase, etc.
 * Without it (fresh clone, CI) the app falls back to plain injected wallets.
 *
 * AppKit is ~1 MB, so it is loaded with a dynamic import only when a project id is configured.
 */
const projectId = import.meta.env.VITE_REOWN_PROJECT_ID as string | undefined;
export const APPKIT_ENABLED = !!projectId;

/** The subset of the AppKit instance the UI uses (undefined when AppKit is disabled). */
export interface AppKitHandle {
  open(options?: { view: 'Connect' | 'Account' | 'Networks' }): Promise<unknown>;
  setThemeMode(mode: 'light' | 'dark'): void;
}
export let appKit: AppKitHandle | undefined;

// The first chain is the default read chain before a wallet connects.
// VITE_DEFAULT_CHAIN_ID=31337 in .env.local defaults to local Anvil.
const preferAnvil = import.meta.env.VITE_DEFAULT_CHAIN_ID === String(anvil.id);
const chains = preferAnvil ? ([anvil, sepolia] as const) : ([sepolia, anvil] as const);

const sepoliaRpc = import.meta.env.VITE_SEPOLIA_RPC_URL as string | undefined;
const transports = {
  // batch: coalesce concurrent eth_calls into one JSON-RPC request
  [sepolia.id]: http(sepoliaRpc, { batch: true }),
  [anvil.id]: http('http://127.0.0.1:8545', { batch: true }),
};

/**
 * E2E mode (VITE_E2E=1, used by Playwright only): a wagmi `mock` connector that is already
 * connected as Anvil dev account #4. The mock answers eth_accounts/eth_chainId itself and forwards
 * everything else (eth_sendTransaction, eth_signTypedData_v4) to Anvil, which signs for its
 * unlocked dev accounts. No browser extension needed, and it can never touch a real network.
 */
export const E2E_ACCOUNT = '0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65' as const;
const E2E = import.meta.env.VITE_E2E === '1';

async function buildConfig(): Promise<Config> {
  if (E2E) {
    return createConfig({
      chains: [anvil],
      connectors: [mock({ accounts: [E2E_ACCOUNT], features: { defaultConnected: true, reconnect: true } })],
      transports: { [anvil.id]: transports[anvil.id] },
    });
  }
  if (!projectId) {
    return createConfig({ chains, connectors: [injected()], transports });
  }

  const [{ createAppKit }, { WagmiAdapter }] = await Promise.all([
    import('@reown/appkit/react'),
    import('@reown/appkit-adapter-wagmi'),
  ]);
  const networks = [...chains] as [AppKitNetwork, ...AppKitNetwork[]];
  const adapter = new WagmiAdapter({ networks, projectId, transports });

  appKit = createAppKit({
    adapters: [adapter],
    networks,
    projectId,
    metadata: {
      name: 'UNIDEX',
      description: 'Constant-product DEX built from scratch',
      url: window.location.origin,
      icons: [`${window.location.origin}/favicon.svg`],
    },
    // Keep the modal focused on connecting a wallet
    features: { analytics: false, email: false, socials: false, swaps: false, onramp: false },
    themeMode: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
    themeVariables: {
      '--w3m-accent': '#2563EB',
      '--w3m-color-mix': '#0F172A',
      '--w3m-color-mix-strength': 6,
      '--w3m-border-radius-master': '2px',
      '--w3m-font-family': '"Plus Jakarta Sans", system-ui, sans-serif',
    },
  });

  return adapter.wagmiConfig;
}

export const wagmiConfig = await buildConfig();
