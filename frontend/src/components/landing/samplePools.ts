/**
 * Illustrative numbers for the landing page when the connected network has no pools yet (or can't
 * be reached), so the pools table, the fee-yield modeler and the indexer card still show what they
 * do. Always labelled as samples on screen; live pools replace them as soon as any exist.
 * The pairs use the deployment's own token symbols, so "Add liquidity" still opens a real pair.
 */
export interface SamplePool {
  a: string;
  b: string;
  /** USD */
  tvl: number;
  volume24h: number;
}

export const SAMPLE_POOLS: readonly SamplePool[] = [
  { a: 'USDC', b: 'WETH', tvl: 4_820_000, volume24h: 1_240_000 },
  { a: 'WBTC', b: 'WETH', tvl: 3_150_000, volume24h: 610_000 },
  { a: 'USDC', b: 'WBTC', tvl: 2_040_000, volume24h: 455_000 },
];

/** The samples' last 24h of volume in 2-hour buckets, oldest first; sums to their 24h volume. */
export const SAMPLE_VOLUME_BUCKETS: readonly number[] = [
  118_000, 96_000, 84_000, 132_000, 176_000, 210_000, 188_000, 242_000, 226_000, 268_000, 254_000, 311_000,
];
