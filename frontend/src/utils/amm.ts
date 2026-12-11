/**
 * Pure constant-product math mirroring contracts/src/Periphery/libraries/DexLibrary.sol.
 * All amounts are bigint in token base units. Kept dependency-free so it is unit-testable.
 */

export const FEE_NUMERATOR = 997n;
export const FEE_DENOMINATOR = 1000n;
export const MINIMUM_LIQUIDITY = 1000n;
export const BPS = 10_000n;

/** Output for an exact input, 0.3% fee on input. Mirrors DexLibrary.getAmountOut. */
export function getAmountOut(amountIn: bigint, reserveIn: bigint, reserveOut: bigint): bigint {
  if (amountIn <= 0n || reserveIn <= 0n || reserveOut <= 0n) return 0n;
  const amountInWithFee = amountIn * FEE_NUMERATOR;
  return (amountInWithFee * reserveOut) / (reserveIn * FEE_DENOMINATOR + amountInWithFee);
}

/** Proportional amount without fee (used for liquidity). Mirrors DexLibrary.quote. */
export function quote(amountA: bigint, reserveA: bigint, reserveB: bigint): bigint {
  if (amountA <= 0n || reserveA <= 0n) return 0n;
  return (amountA * reserveB) / reserveA;
}

/**
 * Price impact of a single hop in basis points, EXCLUDING the LP fee.
 * impact = Δx_eff / (x + Δx_eff), where Δx_eff = amountIn · 0.997
 */
export function priceImpactBps(amountIn: bigint, reserveIn: bigint): bigint {
  if (amountIn <= 0n || reserveIn <= 0n) return 0n;
  const eff = amountIn * FEE_NUMERATOR;
  return (eff * BPS) / (reserveIn * FEE_DENOMINATOR + eff);
}

/**
 * Compounded price impact across hops: 1 − Π(1 − impact_i).
 * hops: [amountIn_i, reserveIn_i] for each hop along the path.
 */
export function routePriceImpactBps(hops: readonly (readonly [bigint, bigint])[]): bigint {
  let remaining = BPS; // Π(1 − impact) in bps
  for (const [amountIn, reserveIn] of hops) {
    remaining = (remaining * (BPS - priceImpactBps(amountIn, reserveIn))) / BPS;
  }
  return BPS - remaining;
}

/** amount × (1 − slippage). Rounds down, which is the safe direction for minimums. */
export function applySlippage(amount: bigint, slippageBps: number): bigint {
  const bps = BigInt(Math.round(slippageBps));
  if (bps <= 0n) return amount;
  if (bps >= BPS) return 0n;
  return (amount * (BPS - bps)) / BPS;
}

/** Floor integer square root (Babylonian), for first-deposit LP estimates. Mirrors Solady's sqrt. */
export function sqrt(value: bigint): bigint {
  if (value < 0n) throw new Error('sqrt of negative');
  if (value < 4n) return value === 0n ? 0n : 1n; // the iteration below would return 2 for value = 2
  let x0 = value;
  let x1 = (value >> 1n) + 1n;
  while (x1 < x0) {
    x0 = x1;
    x1 = (x1 + value / x1) >> 1n;
  }
  return x0;
}

/** LP tokens minted for a deposit. Mirrors DexPair.mint (ignores protocol-fee dilution). */
export function estimateLiquidityMinted(
  amountA: bigint,
  amountB: bigint,
  reserveA: bigint,
  reserveB: bigint,
  totalSupply: bigint,
): bigint {
  if (amountA <= 0n || amountB <= 0n) return 0n;
  if (totalSupply === 0n) {
    const root = sqrt(amountA * amountB);
    return root > MINIMUM_LIQUIDITY ? root - MINIMUM_LIQUIDITY : 0n;
  }
  const la = (amountA * totalSupply) / reserveA;
  const lb = (amountB * totalSupply) / reserveB;
  return la < lb ? la : lb;
}

/** Share of the pool (bps) a holder of `liquidity` LP tokens owns. */
export function poolShareBps(liquidity: bigint, totalSupply: bigint): bigint {
  if (totalSupply <= 0n) return 0n;
  return (liquidity * BPS) / totalSupply;
}

/** Orders a pair's (reserve0, reserve1) to match (tokenA, tokenB). */
export function orderReserves(
  tokenA: string,
  token0: string,
  reserve0: bigint,
  reserve1: bigint,
): [reserveA: bigint, reserveB: bigint] {
  return tokenA.toLowerCase() === token0.toLowerCase() ? [reserve0, reserve1] : [reserve1, reserve0];
}

/** Text color class for a price impact: green < 1% <= orange < 5% <= red. */
export function impactTone(bps: bigint | undefined): string {
  if (bps === undefined) return '';
  if (bps >= 500n) return 'text-danger';
  if (bps >= 100n) return 'text-warning';
  return 'text-success';
}

/** Formats bps as a percentage string, e.g. 37n -> "0.37%" */
export function formatBps(bps: bigint): string {
  return `${(Number(bps) / 100).toFixed(2)}%`;
}
