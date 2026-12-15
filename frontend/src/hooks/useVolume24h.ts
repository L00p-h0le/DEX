import { useMemo } from 'react';
import { useCandles, useChainNow } from './useIndexer';
import { toFloat } from '../utils/routing';
import type { PoolRow } from './usePoolStats';

/** 24h traded value per pool (numeraire units) from the indexer's hourly candles. */
export function useVolume24h(rows: PoolRow[]) {
  const now = useChainNow();
  const since = now !== undefined ? Math.floor((now - 86_400) / 3600) * 3600 : undefined;
  const { data } = useCandles(useMemo(() => rows.map((r) => r.pool.address), [rows]), since);
  return useMemo(() => {
    if (!data) return undefined;
    const out = new Map<string, number>();
    for (const r of rows) {
      const v0 = data
        .filter((c) => c.pair === r.pool.address.toLowerCase())
        .reduce((s, c) => s + toFloat(BigInt(c.volume0), r.token0.decimals), 0);
      out.set(r.pool.address, r.price0 !== undefined ? v0 * r.price0 : NaN);
    }
    return out;
  }, [data, rows]);
}
