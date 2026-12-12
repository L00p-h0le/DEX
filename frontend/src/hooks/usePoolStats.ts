import { useMemo } from 'react';
import type { Token } from '../config/deployments';
import { poolShareBps } from '../utils/amm';
import { priceIn, toFloat } from '../utils/routing';
import { usePools, type Pool } from './usePools';
import { useTokenMap } from './useTokenMap';
import { useTokenList } from './useTokenList';

export interface PoolRow {
  pool: Pool;
  token0: Token;
  token1: Token;
  /** whole-token reserves (display only) */
  amount0: number;
  amount1: number;
  /** total value locked in numeraire units, if both tokens can be priced */
  tvl?: number;
  /** value of one whole token0 / token1 in numeraire units */
  price0?: number;
  price1?: number;
  /** user's position */
  shareBps: bigint;
  owned0: bigint;
  owned1: bigint;
  positionValue?: number;
}

/**
 * Pools joined with token metadata and a value estimate in a numeraire (USDC when listed).
 * Prices come from on-chain mid prices of the pools themselves, so they're only as good as
 * the pools' liquidity. That's fine for a testnet dashboard; Week 4's indexer adds history.
 */
export function usePoolStats() {
  const { pools, isLoading, isEmpty, error, retry } = usePools();
  const { tokens } = useTokenList();
  const addresses = useMemo(() => pools.flatMap((p) => [p.token0, p.token1]), [pools]);
  const tokenMap = useTokenMap(addresses);
  const numeraire = tokens.find((t) => t.symbol === 'USDC');

  const rows = useMemo<PoolRow[]>(() => {
    const price = (token: string) => (numeraire ? priceIn(pools, token, numeraire.address, tokenMap.decimalsOf) : undefined);
    return pools.flatMap((pool) => {
      const token0 = tokenMap.get(pool.token0);
      const token1 = tokenMap.get(pool.token1);
      if (!token0 || !token1) return [];
      const amount0 = toFloat(pool.reserve0, token0.decimals);
      const amount1 = toFloat(pool.reserve1, token1.decimals);
      const p0 = price(pool.token0);
      const p1 = price(pool.token1);
      const tvl = p0 !== undefined && p1 !== undefined ? amount0 * p0 + amount1 * p1 : undefined;
      const shareBps = poolShareBps(pool.lpBalance, pool.totalSupply);
      const owned0 = pool.totalSupply ? (pool.lpBalance * pool.reserve0) / pool.totalSupply : 0n;
      const owned1 = pool.totalSupply ? (pool.lpBalance * pool.reserve1) / pool.totalSupply : 0n;
      const positionValue = tvl !== undefined && pool.totalSupply ? (tvl * Number(pool.lpBalance)) / Number(pool.totalSupply) : undefined;
      return [{ pool, token0, token1, amount0, amount1, tvl, price0: p0, price1: p1, shareBps, owned0, owned1, positionValue }];
    });
  }, [pools, tokenMap, numeraire]);

  return { rows, pools, tokenMap, numeraire, isLoading, isEmpty, error, retry };
}
