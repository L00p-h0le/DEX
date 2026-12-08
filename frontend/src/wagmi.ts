import { http, createConfig } from 'wagmi';
import { anvil, sepolia } from 'wagmi/chains';
import { injected } from 'wagmi/connectors';

// Public Sepolia RPCs are heavily rate-limited; set VITE_SEPOLIA_RPC_URL (Alchemy/Infura) for real use.
const sepoliaRpc = import.meta.env.VITE_SEPOLIA_RPC_URL as string | undefined;

// The first chain is the default read chain before a wallet connects.
// Set VITE_DEFAULT_CHAIN_ID=31337 in .env.local for local Anvil development.
const preferAnvil = import.meta.env.VITE_DEFAULT_CHAIN_ID === String(anvil.id);

export const config = createConfig({
  chains: preferAnvil ? [anvil, sepolia] : [sepolia, anvil],
  connectors: [injected()],
  transports: {
    // batch: coalesce concurrent eth_calls into one JSON-RPC batch request
    [sepolia.id]: http(sepoliaRpc, { batch: true }),
    [anvil.id]: http('http://127.0.0.1:8545', { batch: true }),
  },
});

declare module 'wagmi' {
  interface Register {
    config: typeof config;
  }
}
