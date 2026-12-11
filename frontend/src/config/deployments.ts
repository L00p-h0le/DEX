import type { Address } from 'viem';
import { anvil, sepolia } from 'wagmi/chains';

export interface Token {
  address: Address;
  symbol: string;
  name: string;
  decimals: number;
}

export interface Deployment {
  factory: Address;
  router: Address;
  tokens: readonly Token[];
  explorer?: string;
  /** 24h TWAP oracle (DexOracle) and the pair tokens it observes */
  oracle?: { address: Address; tokenA: Address; tokenB: Address };
}

/**
 * Contract addresses per chain.
 * Anvil: deterministic addresses from `forge script script/DeployAll.s.sol` on a fresh `anvil`.
 * Sepolia: fill in from contracts/deployments/11155111.json after running DeployAll on Sepolia.
 */
export const DEPLOYMENTS: Partial<Record<number, Deployment>> = {
  [anvil.id]: {
    factory: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
    router: '0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512',
    tokens: [
      { address: '0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0', symbol: 'USDC', name: 'USD Coin (test)', decimals: 6 },
      { address: '0xCf7Ed3AccA5a467e9e704C703E8D87F634fB0Fc9', symbol: 'WBTC', name: 'Wrapped Bitcoin (test)', decimals: 8 },
      { address: '0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9', symbol: 'WETH', name: 'Wrapped Ether (test)', decimals: 18 },
    ],
    oracle: {
      address: '0x9A676e781A523b5d0C0e43731313A708CB607508',
      tokenA: '0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0', // USDC
      tokenB: '0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9', // WETH
    },
  },
  // [sepolia.id]: { factory: '0x…', router: '0x…', tokens: [...], explorer: 'https://sepolia.etherscan.io' },
};

/** Chains the app can talk to (wallet may be on any chain) */
export const SUPPORTED_CHAINS = [sepolia, anvil] as const;

export const DEFAULT_CHAIN = sepolia;

export function getDeployment(chainId: number | undefined): Deployment | undefined {
  return chainId === undefined ? undefined : DEPLOYMENTS[chainId];
}
