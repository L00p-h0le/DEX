import type { CandleRow } from './indexer';
import { toFloat } from './routing';

/** How to value one pool's token0 volume: its decimals and the price of one whole token0. */
export interface VolumePricing {
  decimals: number;
  price?: number;
}

/**
 * Sums hourly candles into `count` buckets of `size` seconds starting at `since`, valuing each
 * candle's token0 volume at the pool's token0 price. Candles from unpriced or unknown pools, or
 * outside the window, are skipped; empty buckets stay 0.
 */
export function volumeBuckets(
  candles: readonly CandleRow[],
  pricing: ReadonlyMap<string, VolumePricing>,
  since: number,
  count: number,
  size: number,
): number[] {
  const out = Array.from({ length: count }, () => 0);
  for (const c of candles) {
    const p = pricing.get(c.pair.toLowerCase());
    if (!p || p.price === undefined) continue;
    const i = Math.floor((Number(c.bucket) - since) / size);
    if (i < 0 || i >= count) continue;
    out[i] += toFloat(BigInt(c.volume0), p.decimals) * p.price;
  }
  return out;
}
