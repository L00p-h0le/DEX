import { describe, expect, it } from 'vitest';
import { modelFees, poolApr } from './feeModel';

describe('modelFees', () => {
  it('earns the deposit its share of 0.30% of the volume', () => {
    // $1M pool, $10k deposit, $500k a day: fees $1,500/day, the deposit owns 10k/1.01M of them
    const e = modelFees({ tvl: 1_000_000, volume24h: 500_000, deposit: 10_000 })!;
    expect(e.share).toBeCloseTo(10_000 / 1_010_000);
    expect(e.perDay).toBeCloseTo(1_500 * e.share);
    expect(e.perYear).toBeCloseTo(e.perDay * 365);
    expect(e.apr).toBeCloseTo(e.perYear / 10_000);
  });

  it('owns the whole of an empty pool', () => {
    const e = modelFees({ tvl: 0, volume24h: 1_000, deposit: 50 })!;
    expect(e.share).toBe(1);
    expect(e.perDay).toBeCloseTo(3);
  });

  it('has nothing to model without a deposit or with bad input', () => {
    expect(modelFees({ tvl: 1, volume24h: 1, deposit: 0 })).toBeUndefined();
    expect(modelFees({ tvl: 1, volume24h: -1, deposit: 1 })).toBeUndefined();
    expect(modelFees({ tvl: NaN, volume24h: 1, deposit: 1 })).toBeUndefined();
    expect(modelFees({ tvl: 1, volume24h: Infinity, deposit: 1 })).toBeUndefined();
  });
});

describe('poolApr', () => {
  it('annualises a day of fees over the pool', () => {
    expect(poolApr(100_000, 1_000_000)).toBeCloseTo((300 * 365) / 1_000_000);
  });
  it('is undefined without volume or value', () => {
    expect(poolApr(undefined, 1)).toBeUndefined();
    expect(poolApr(1, 0)).toBeUndefined();
    expect(poolApr(NaN, 1)).toBeUndefined();
  });
});
