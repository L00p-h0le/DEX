import { useMemo } from 'react';
import { erc20Abi, type Address } from 'viem';
import { useReadContracts } from 'wagmi';
import type { Token } from '../config/deployments';
import { useTokenList } from './useTokenList';

/**
 * Metadata for many tokens at once (e.g. every token that appears in a pool).
 * Listed tokens resolve locally; the rest are read in one multicall and cached forever.
 * Returns a lookup keyed by lower-cased address.
 */
export function useTokenMap(addresses: readonly string[]) {
  const { tokens } = useTokenList();

  const unknown = useMemo(() => {
    const seen = new Set<string>();
    return addresses.filter((a) => {
      const k = a.toLowerCase();
      if (seen.has(k) || tokens.some((t) => t.address.toLowerCase() === k)) return false;
      seen.add(k);
      return true;
    }) as Address[];
  }, [addresses, tokens]);

  const { data } = useReadContracts({
    contracts: unknown.flatMap((address) => [
      { address, abi: erc20Abi, functionName: 'symbol' } as const,
      { address, abi: erc20Abi, functionName: 'name' } as const,
      { address, abi: erc20Abi, functionName: 'decimals' } as const,
    ]),
    query: { enabled: unknown.length > 0, staleTime: Infinity },
  });

  return useMemo(() => {
    const map = new Map<string, Token>();
    for (const t of tokens) map.set(t.address.toLowerCase(), t);
    unknown.forEach((address, i) => {
      const [symbol, name, decimals] = (data ?? []).slice(i * 3, i * 3 + 3).map((r) => r.result);
      if (typeof symbol === 'string' && typeof decimals === 'number') {
        map.set(address.toLowerCase(), { address, symbol, name: typeof name === 'string' ? name : symbol, decimals });
      }
    });
    const get = (address: string | undefined) => (address ? map.get(address.toLowerCase()) : undefined);
    return { get, decimalsOf: (address: string) => get(address)?.decimals ?? 18 };
  }, [tokens, unknown, data]);
}
