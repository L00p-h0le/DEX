import { describe, expect, it } from 'vitest';
import { priceAt, rollingTwap, twap, type PricePoint } from './twap.ts';

// price 100 from t=0, 200 from t=10, 50 from t=30
const pts: PricePoint[] = [
  { t: 0, p: 100 },
  { t: 10, p: 200 },
  { t: 30, p: 50 },
];

describe('twap', () => {
  it('integrates the step function', () => {
    // [0,40): 100·10 + 200·20 + 50·10 = 5500 → 137.5
    expect(twap(pts, 0, 40)).toBe(137.5);
  });

  it('uses the price in force at the window start, even if set earlier', () => {
    // [5,15): 100·5 + 200·5
    expect(twap(pts, 5, 15)).toBe(150);
    expect(twap(pts, 12, 20)).toBe(200);
  });

  it('equals the spot price when nothing changes', () => {
    expect(twap(pts, 100, 200)).toBe(50);
  });

  it('is undefined before the first point or for an empty window', () => {
    expect(twap(pts, -5, 5)).toBeUndefined();
    expect(twap(pts, 10, 10)).toBeUndefined();
    expect(twap([], 0, 1)).toBeUndefined();
  });

  it('matches the on-chain accumulator difference', () => {
    // cumulative(t) = Σ price·dt, as DexPair._update accrues it
    const cumulative = (t: number) => {
      let acc = 0;
      for (let i = 0; i < pts.length && pts[i].t < t; i++) acc += pts[i].p * (Math.min(t, pts[i + 1]?.t ?? Infinity) - pts[i].t);
      return acc;
    };
    expect(twap(pts, 7, 33)).toBeCloseTo((cumulative(33) - cumulative(7)) / 26);
  });
});

describe('rollingTwap / priceAt', () => {
  it('samples a trailing window', () => {
    expect(rollingTwap(pts, 10, [5, 20, 40])).toEqual([undefined, { t: 20, p: 200 }, { t: 40, p: 50 }]);
  });

  it('returns the step value at t', () => {
    expect(priceAt(pts, -1)).toBeUndefined();
    expect(priceAt(pts, 10)).toBe(200);
    expect(priceAt(pts, 29)).toBe(200);
  });
});
