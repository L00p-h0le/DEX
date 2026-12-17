import { describe, expect, it } from 'vitest';
import type { CandleRow } from './indexer';
import { volumeBuckets } from './volume';

const candle = (pair: string, bucket: number, volume0: bigint): CandleRow => ({
  pair,
  bucket: String(bucket),
  open: 0,
  high: 0,
  low: 0,
  close: 0,
  volume0: volume0.toString(),
  volume1: '0',
  swapCount: 1,
});

describe('volumeBuckets', () => {
  const pricing = new Map([
    ['0xaa', { decimals: 6, price: 1 }],
    ['0xbb', { decimals: 18, price: 2000 }],
    ['0xcc', { decimals: 18 }],
  ]);

  it('sums priced volume into fixed-size buckets from the start', () => {
    const since = 7200;
    const out = volumeBuckets(
      [
        candle('0xAA', 7200, 5_000_000n), // $5 in bucket 0
        candle('0xaa', 10800, 1_000_000n), // $1, still bucket 0 (2h buckets)
        candle('0xbb', 14400, 10n ** 18n), // 1 token at $2000, bucket 1
      ],
      pricing,
      since,
      3,
      7200,
    );
    expect(out).toEqual([6, 2000, 0]);
  });

  it('skips unpriced pools, unknown pools and candles outside the window', () => {
    const out = volumeBuckets(
      [candle('0xcc', 0, 10n ** 18n), candle('0xdd', 0, 10n ** 18n), candle('0xaa', -3600, 1_000_000n), candle('0xaa', 7200, 1_000_000n)],
      pricing,
      0,
      1,
      7200,
    );
    expect(out).toEqual([0]);
  });
});
