import { useSyncExternalStore } from 'react';
import { isAddress, type Address } from 'viem';
import type { Token } from '../config/deployments';
import { useDeployment } from './useDeployment';

/** User-imported tokens, per chain, persisted in localStorage. */
const KEY = 'unidex.importedTokens.v1';
type Store = Record<number, Token[]>;

function load(): Store {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Store;
  } catch {
    return {};
  }
}

let imported: Store = load();
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function importToken(chainId: number, token: Token) {
  const list = imported[chainId] ?? [];
  if (list.some((t) => t.address.toLowerCase() === token.address.toLowerCase())) return;
  imported = { ...imported, [chainId]: [...list, token] };
  localStorage.setItem(KEY, JSON.stringify(imported));
  listeners.forEach((l) => l());
}

export interface ListedToken extends Token {
  /** true for tokens the user imported by address (not part of the curated list) */
  imported?: boolean;
}

/** Curated deployment tokens followed by user-imported tokens for the current chain. */
export function useTokenList() {
  const { chainId, deployment } = useDeployment();
  const store = useSyncExternalStore(subscribe, () => imported);
  const curated: ListedToken[] = [...(deployment?.tokens ?? [])];
  const extra: ListedToken[] = (store[chainId] ?? []).map((t) => ({ ...t, imported: true }));
  const tokens = [...curated, ...extra.filter((t) => !curated.some((c) => c.address.toLowerCase() === t.address.toLowerCase()))];

  /** Resolve a URL param that may be a symbol ("USDC") or an address. */
  const resolve = (symbolOrAddress: string | null | undefined): Address | undefined => {
    if (!symbolOrAddress) return undefined;
    if (isAddress(symbolOrAddress)) return symbolOrAddress;
    return tokens.find((t) => t.symbol.toLowerCase() === symbolOrAddress.toLowerCase())?.address;
  };

  /** Shortest stable URL form of a token: its symbol if curated, else its address. */
  const toParam = (address: string | undefined): string | undefined => {
    if (!address) return undefined;
    return curated.find((t) => t.address.toLowerCase() === address.toLowerCase())?.symbol ?? address;
  };

  return { chainId, tokens, resolve, toParam };
}
