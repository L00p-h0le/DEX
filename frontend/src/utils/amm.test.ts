import { describe, expect, it } from 'vitest';
import {
  applySlippage,
  estimateLiquidityMinted,
  formatBps,
  getAmountOut,
  impactTone,
  MINIMUM_LIQUIDITY,
  orderReserves,
  poolShareBps,
  priceImpactBps,
  quote,
  routePriceImpactBps,
  sqrt,
} from './amm.ts';

const e18 = 10n ** 18n;

describe('getAmountOut', () => {
  it('matches the DexLibrary formula (0.3% fee on input)', () => {
    // 1 in, 100/100 reserves: 997*100 / (100*1000 + 997) = 0.98715...
    expect(getAmountOut(e18, 100n * e18, 100n * e18)).toBe((997n * e18 * 100n * e18) / (100n * e18 * 1000n + 997n * e18));
  });

  it('never breaks the invariant: k after the trade >= k before', () => {
    const rIn = 1_234_567n * e18;
    const rOut = 987_654n * e18;
    for (const amountIn of [1n, 10n ** 6n, e18, 50_000n * e18, 10n ** 30n]) {
      const out = getAmountOut(amountIn, rIn, rOut);
      expect(out).toBeLessThan(rOut);
      // the pair checks k on fee-adjusted balances
      const adjIn = (rIn + amountIn) * 1000n - amountIn * 3n;
      expect(adjIn * (rOut - out) * 1000n).toBeGreaterThanOrEqual(rIn * rOut * 1000n * 1000n);
    }
  });

  it('returns 0 for empty inputs or reserves', () => {
    expect(getAmountOut(0n, 1n, 1n)).toBe(0n);
    expect(getAmountOut(1n, 0n, 1n)).toBe(0n);
    expect(getAmountOut(1n, 1n, 0n)).toBe(0n);
  });
});

describe('quote', () => {
  it('is proportional and fee-free', () => {
    expect(quote(2n * e18, 10n * e18, 30n * e18)).toBe(6n * e18);
    expect(quote(0n, 10n, 10n)).toBe(0n);
  });
});

describe('price impact', () => {
  it('is tiny for small trades and ~50% when trading the whole reserve', () => {
    expect(priceImpactBps(1n, 10n ** 24n)).toBe(0n);
    const half = priceImpactBps(1000n * e18, 1000n * e18);
    expect(half).toBeGreaterThanOrEqual(4990n);
    expect(half).toBeLessThanOrEqual(5000n);
  });

  it('compounds across hops: 1 − (1−a)(1−b)', () => {
    // two hops of ~10% each ≈ 19%
    const hop: readonly [bigint, bigint] = [1_114n * e18, 10_000n * e18];
    const single = priceImpactBps(...hop);
    const both = routePriceImpactBps([hop, hop]);
    expect(both).toBe(10_000n - ((10_000n - single) * (10_000n - single)) / 10_000n);
    expect(routePriceImpactBps([])).toBe(0n);
  });

  it('maps to tones at 1% and 5%', () => {
    expect(impactTone(undefined)).toBe('');
    expect(impactTone(99n)).toBe('text-success');
    expect(impactTone(100n)).toBe('text-warning');
    expect(impactTone(500n)).toBe('text-danger');
    expect(formatBps(37n)).toBe('0.37%');
  });
});

describe('applySlippage', () => {
  it('rounds down and clamps', () => {
    expect(applySlippage(1000n, 50)).toBe(995n);
    expect(applySlippage(999n, 50)).toBe(994n); // 994.005 → 994
    expect(applySlippage(1000n, 0)).toBe(1000n);
    expect(applySlippage(1000n, 10_000)).toBe(0n);
  });
});

describe('liquidity math', () => {
  it('sqrt is the floor square root', () => {
    for (const n of [0n, 1n, 2n, 3n, 4n, 15n, 16n, 17n, 10n ** 36n, 10n ** 36n - 1n]) {
      const r = sqrt(n);
      expect(r * r <= n && (r + 1n) * (r + 1n) > n).toBe(true);
    }
    expect(() => sqrt(-1n)).toThrow();
  });

  it('first deposit burns MINIMUM_LIQUIDITY', () => {
    expect(estimateLiquidityMinted(4n * e18, e18, 0n, 0n, 0n)).toBe(2n * e18 - MINIMUM_LIQUIDITY);
    expect(estimateLiquidityMinted(10n, 10n, 0n, 0n, 0n)).toBe(0n);
  });

  it('later deposits get the smaller of the two ratios', () => {
    expect(estimateLiquidityMinted(10n * e18, 50n * e18, 100n * e18, 400n * e18, 200n * e18)).toBe(20n * e18);
    expect(poolShareBps(20n, 200n)).toBe(1000n);
    expect(poolShareBps(1n, 0n)).toBe(0n);
  });

  it('orders reserves case-insensitively', () => {
    expect(orderReserves('0xAB', '0xab', 1n, 2n)).toEqual([1n, 2n]);
    expect(orderReserves('0xCD', '0xab', 1n, 2n)).toEqual([2n, 1n]);
  });
});
