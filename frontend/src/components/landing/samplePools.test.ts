import { describe, expect, it } from 'vitest';
import { SAMPLE_POOLS, SAMPLE_VOLUME_BUCKETS } from './samplePools';

describe('sample pools', () => {
  it("the indexer card's bars add up to the table's 24h volume", () => {
    const total = SAMPLE_POOLS.reduce((a, p) => a + p.volume24h, 0);
    expect(SAMPLE_VOLUME_BUCKETS.reduce((a, b) => a + b, 0)).toBe(total);
    expect(SAMPLE_VOLUME_BUCKETS).toHaveLength(12);
  });
});
