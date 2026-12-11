import { describe, expect, it } from 'vitest';
import { bestRoute, findPaths, orient, priceIn, quotePath, routeImpactBps, routeMidPrice, toFloat, type PoolEdge } from './routing.ts';
import { getAmountOut } from './amm.ts';

const USDC = '0x00000000000000000000000000000000000000A1';
const WETH = '0x00000000000000000000000000000000000000B2';
const WBTC = '0x00000000000000000000000000000000000000C3';
const DAI = '0x00000000000000000000000000000000000000D4';
const e6 = 10n ** 6n;
const e8 = 10n ** 8n;
const e18 = 10n ** 18n;
const dec: Record<string, number> = { [USDC]: 6, [WETH]: 18, [WBTC]: 8, [DAI]: 18 };
const decimalsOf = (t: string) => dec[t];

// ETH = 2,000 USDC, BTC = 60,000 USDC = 30 ETH
const usdcWeth: PoolEdge = { address: '0x1', token0: USDC, token1: WETH, reserve0: 2_000_000n * e6, reserve1: 1_000n * e18 };
const wethWbtc: PoolEdge = { address: '0x2', token0: WETH, token1: WBTC, reserve0: 3_000n * e18, reserve1: 100n * e8 };
const usdcWbtcThin: PoolEdge = { address: '0x3', token0: WBTC, token1: USDC, reserve0: 1n * e8, reserve1: 60_000n * e6 };
const pools = [usdcWeth, wethWbtc, usdcWbtcThin];

describe('findPaths', () => {
  it('returns every simple path, shortest first', () => {
    const paths = findPaths(pools, USDC, WBTC).map((p) => p.path);
    expect(paths).toEqual([
      [USDC, WBTC],
      [USDC, WETH, WBTC],
    ]);
  });

  it('respects maxHops, skips empty pools and same-token requests', () => {
    expect(findPaths(pools, USDC, WBTC, 1).map((p) => p.path)).toEqual([[USDC, WBTC]]);
    const drained = { ...usdcWbtcThin, reserve0: 0n };
    expect(findPaths([usdcWeth, wethWbtc, drained], USDC, WBTC).map((p) => p.path)).toEqual([[USDC, WETH, WBTC]]);
    expect(findPaths(pools, USDC, USDC)).toEqual([]);
    expect(findPaths(pools, USDC, DAI)).toEqual([]);
  });

  it('is case-insensitive about addresses', () => {
    expect(findPaths(pools, USDC.toLowerCase(), WBTC.toLowerCase())).toHaveLength(2);
  });
});

describe('quotePath / bestRoute', () => {
  it('chains getAmountOut hop by hop like router.getAmountsOut', () => {
    const amounts = quotePath([USDC, WETH, WBTC], [usdcWeth, wethWbtc], 10_000n * e6);
    const hop1 = getAmountOut(10_000n * e6, usdcWeth.reserve0, usdcWeth.reserve1);
    expect(amounts).toEqual([10_000n * e6, hop1, getAmountOut(hop1, wethWbtc.reserve0, wethWbtc.reserve1)]);
  });

  it('prefers the direct pool for small trades and the deep 2-hop route for big ones', () => {
    expect(bestRoute(pools, USDC, WBTC, 100n * e6)?.path).toEqual([USDC, WBTC]);
    expect(bestRoute(pools, USDC, WBTC, 50_000n * e6)?.path).toEqual([USDC, WETH, WBTC]);
    expect(bestRoute(pools, USDC, DAI, e6)).toBeUndefined();
  });

  it('reports compounded impact for the chosen route', () => {
    const route = bestRoute(pools, USDC, WBTC, 50_000n * e6)!;
    const impact = routeImpactBps(route);
    expect(impact).toBeGreaterThan(0n);
    expect(impact).toBeLessThan(500n);
  });
});

describe('prices', () => {
  it('orients reserves for the input token', () => {
    expect(orient(usdcWeth, WETH)).toEqual([usdcWeth.reserve1, usdcWeth.reserve0]);
  });

  it('computes mid prices in human units across decimals', () => {
    expect(routeMidPrice({ path: [WETH, USDC], pools: [usdcWeth] }, decimalsOf)).toBeCloseTo(2000);
    expect(routeMidPrice({ path: [USDC, WETH, WBTC], pools: [usdcWeth, wethWbtc] }, decimalsOf)).toBeCloseTo(1 / 60_000);
    expect(priceIn(pools, WETH, USDC, decimalsOf)).toBeCloseTo(2000);
    expect(priceIn(pools, USDC, USDC, decimalsOf)).toBe(1);
    expect(priceIn(pools, DAI, USDC, decimalsOf)).toBeUndefined();
  });

  it('toFloat handles values smaller than one unit', () => {
    expect(toFloat(1_500_000n, 6)).toBe(1.5);
    expect(toFloat(5n, 6)).toBe(0.000005);
    expect(toFloat(0n, 18)).toBe(0);
  });
});
