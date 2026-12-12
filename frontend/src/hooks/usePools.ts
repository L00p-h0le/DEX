import { useMemo } from 'react';
import { type Address } from 'viem';
import { useConnection, useReadContract, useReadContracts } from 'wagmi';
import { FACTORY_ABI, PAIR_ABI } from '../constants/abi';
import type { PoolEdge } from '../utils/routing';
import { useDeployment } from './useDeployment';

export interface Pool extends PoolEdge {
  address: Address;
  token0: Address;
  token1: Address;
  totalSupply: bigint;
  /** connected account's LP balance (0n when disconnected) */
  lpBalance: bigint;
}

/** Upper bound on pairs read; beyond this a real app needs an indexer (Week 4). */
const MAX_PAIRS = 100;

/**
 * Every pair from the factory, with reserves, LP supply and the user's LP balance.
 * Three dependent reads: allPairsLength → allPairs(i) → per-pair state, each one multicall.
 */
export function usePools() {
  const { deployment } = useDeployment();
  const { address: account } = useConnection();

  const { data: length, isLoading: l1, error: e1, refetch: r1 } = useReadContract({
    address: deployment?.factory,
    abi: FACTORY_ABI,
    functionName: 'allPairsLength',
    query: { enabled: !!deployment },
  });
  const count = length === undefined ? 0 : Math.min(Number(length), MAX_PAIRS);

  const { data: addresses, isLoading: l2, error: e2, refetch: r2 } = useReadContracts({
    allowFailure: false,
    contracts: Array.from({ length: count }, (_, i) => ({
      address: deployment?.factory,
      abi: FACTORY_ABI,
      functionName: 'allPairs',
      args: [BigInt(i)],
    }) as const),
    query: { enabled: count > 0, staleTime: Infinity }, // pair addresses never change
  });

  const pairs = useMemo(() => (addresses ?? []) as Address[], [addresses]);
  const PER = 5;
  const { data: state, isLoading: l3, error: e3, refetch: r3 } = useReadContracts({
    allowFailure: false,
    contracts: pairs.flatMap((pair) => [
      { address: pair, abi: PAIR_ABI, functionName: 'token0' } as const,
      { address: pair, abi: PAIR_ABI, functionName: 'token1' } as const,
      { address: pair, abi: PAIR_ABI, functionName: 'getReserve' } as const,
      { address: pair, abi: PAIR_ABI, functionName: 'totalSupply' } as const,
      // address(0) when disconnected keeps the call shape stable; its balance is 0
      { address: pair, abi: PAIR_ABI, functionName: 'balanceOf', args: [account ?? '0x0000000000000000000000000000000000000000'] } as const,
    ]),
    query: { enabled: pairs.length > 0 },
  });

  const pools = useMemo<Pool[]>(() => {
    if (!state || state.length !== pairs.length * PER) return [];
    return pairs.map((address, i) => {
      const [token0, token1, reserves, totalSupply, lpBalance] = state.slice(i * PER, i * PER + PER) as [
        Address,
        Address,
        readonly [bigint, bigint, number],
        bigint,
        bigint,
      ];
      return { address, token0, token1, reserve0: reserves[0], reserve1: reserves[1], totalSupply, lpBalance: account ? lpBalance : 0n };
    });
  }, [state, pairs, account]);

  // An unreachable RPC (e.g. Anvil not running) must surface as an error, not an endless skeleton
  const error = e1 ?? e2 ?? e3 ?? null;
  const retry = () => {
    void r1();
    if (count > 0) void r2();
    if (pairs.length > 0) void r3();
  };

  return {
    pools,
    isLoading: !error && !!deployment && (l1 || (count > 0 && (l2 || l3))),
    isEmpty: length === 0n,
    error,
    retry,
  };
}
