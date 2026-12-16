/** The swap fee, in basis points: 0.30% of every trade's input stays in the pool for its LPs. */
export const SWAP_FEE_BPS = 30;

export interface FeeEstimate {
  /** the deposit's share of the pool once it's in, 0..1 */
  share: number;
  /** fees earned per day / year, in the same units as `volume24h` */
  perDay: number;
  perYear: number;
  /** perYear over the deposit, as a fraction (0.12 = 12%) */
  apr: number;
}

/**
 * What a deposit would earn from swap fees if the pool kept trading at `volume24h` a day.
 * All amounts are in one unit (USD here). It assumes the volume and the pool's size stay put and
 * that the whole fee goes to LPs (no protocol fee switched on); impermanent loss isn't counted.
 * Undefined when there's nothing to model.
 */
export function modelFees({ tvl, volume24h, deposit, feeBps = SWAP_FEE_BPS }: { tvl: number; volume24h: number; deposit: number; feeBps?: number }): FeeEstimate | undefined {
  if (!(deposit > 0) || !(tvl >= 0) || !(volume24h >= 0) || !Number.isFinite(deposit + tvl + volume24h)) return undefined;
  const share = deposit / (tvl + deposit);
  const perDay = ((volume24h * feeBps) / 10_000) * share;
  const perYear = perDay * 365;
  return { share, perDay, perYear, apr: perYear / deposit };
}

/** A pool's fee APR from its own volume: fees a year over its value. Undefined without both. */
export function poolApr(volume24h: number | undefined, tvl: number | undefined, feeBps = SWAP_FEE_BPS): number | undefined {
  if (volume24h === undefined || tvl === undefined || !Number.isFinite(volume24h) || !(tvl > 0)) return undefined;
  return (volume24h * feeBps * 365) / 10_000 / tvl;
}
