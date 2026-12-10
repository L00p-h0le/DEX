/**
 * Multi-hop routing over the pool graph. Pure functions: no RPC, so they're unit-testable
 * and fast enough to re-run on every keystroke. Tokens are nodes, pools are edges.
 *
 * The UI picks a path here from live reserves, then confirms the exact output on-chain with
 * router.getAmountsOut(path) before letting the user sign.
 */
import { getAmountOut, routePriceImpactBps } from './amm.ts';

export interface PoolEdge {
  address: string;
  token0: string;
  token1: string;
  reserve0: bigint;
  reserve1: bigint;
}

export interface Route {
  /** token addresses, from tokenIn to tokenOut */
  path: string[];
  /** pools traversed, one per hop */
  pools: PoolEdge[];
  /** amounts[i] = amount entering hop i; last = output. Same shape as router.getAmountsOut */
  amounts: bigint[];
}

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Reserves of `pool` oriented as (reserveIn, reserveOut) for a trade from `tokenIn`. */
export function orient(pool: PoolEdge, tokenIn: string): [bigint, bigint] {
  return eq(pool.token0, tokenIn) ? [pool.reserve0, pool.reserve1] : [pool.reserve1, pool.reserve0];
}

function other(pool: PoolEdge, token: string): string {
  return eq(pool.token0, token) ? pool.token1 : pool.token0;
}

/**
 * Every simple path (no token repeated) from `from` to `to` with at most `maxHops` pools.
 * Breadth-first, so shorter paths come first. With a handful of tokens the graph is tiny;
 * maxHops caps the search on bigger graphs (the router charges gas per hop anyway).
 */
export function findPaths(pools: readonly PoolEdge[], from: string, to: string, maxHops = 3): { path: string[]; pools: PoolEdge[] }[] {
  if (eq(from, to)) return [];
  const live = pools.filter((p) => p.reserve0 > 0n && p.reserve1 > 0n);
  const out: { path: string[]; pools: PoolEdge[] }[] = [];
  let frontier: { path: string[]; pools: PoolEdge[] }[] = [{ path: [from], pools: [] }];

  for (let hop = 0; hop < maxHops && frontier.length; hop++) {
    const next: typeof frontier = [];
    for (const node of frontier) {
      const tail = node.path[node.path.length - 1];
      for (const pool of live) {
        if (!eq(pool.token0, tail) && !eq(pool.token1, tail)) continue;
        const nextToken = other(pool, tail);
        if (node.path.some((t) => eq(t, nextToken))) continue; // no cycles
        const candidate = { path: [...node.path, nextToken], pools: [...node.pools, pool] };
        if (eq(nextToken, to)) out.push(candidate);
        else next.push(candidate);
      }
    }
    frontier = next;
  }
  return out;
}

/** Simulates router.getAmountsOut locally, from the given reserves. */
export function quotePath(path: readonly string[], pools: readonly PoolEdge[], amountIn: bigint): bigint[] {
  const amounts = [amountIn];
  for (let i = 0; i < pools.length; i++) {
    const [rIn, rOut] = orient(pools[i], path[i]);
    amounts.push(getAmountOut(amounts[i], rIn, rOut));
  }
  return amounts;
}

/**
 * Best exact-input route: the path with the highest output.
 * Ties (e.g. amountIn = 0) go to the shorter path because findPaths returns them first.
 */
export function bestRoute(pools: readonly PoolEdge[], from: string, to: string, amountIn: bigint, maxHops = 3): Route | undefined {
  let best: Route | undefined;
  for (const candidate of findPaths(pools, from, to, maxHops)) {
    const amounts = quotePath(candidate.path, candidate.pools, amountIn);
    const outAmt = amounts[amounts.length - 1];
    if (!best || outAmt > best.amounts[best.amounts.length - 1]) best = { ...candidate, amounts };
  }
  return best;
}

/** Compounded price impact (excluding fees) of a route, in bps. */
export function routeImpactBps(route: Route): bigint {
  return routePriceImpactBps(route.pools.map((pool, i) => [route.amounts[i], orient(pool, route.path[i])[0]] as const));
}

/**
 * Mid price along a route in human units (how many whole tokenOut per whole tokenIn, before
 * fees and impact). `decimalsOf` maps a token address to its decimals.
 */
export function routeMidPrice(route: Pick<Route, 'path' | 'pools'>, decimalsOf: (token: string) => number): number {
  let price = 1;
  for (let i = 0; i < route.pools.length; i++) {
    const tin = route.path[i];
    const tout = route.path[i + 1];
    const [rIn, rOut] = orient(route.pools[i], tin);
    price *= toFloat(rOut, decimalsOf(tout)) / toFloat(rIn, decimalsOf(tin));
  }
  return price;
}

/**
 * Value of one whole `token` in units of `numeraire` (e.g. USDC), via the shortest path of mid
 * prices. Display-only (floats); returns undefined if the token isn't connected.
 */
export function priceIn(pools: readonly PoolEdge[], token: string, numeraire: string, decimalsOf: (token: string) => number): number | undefined {
  if (eq(token, numeraire)) return 1;
  const [shortest] = findPaths(pools, token, numeraire, 3);
  return shortest ? routeMidPrice(shortest, decimalsOf) : undefined;
}

/** bigint base units → float. Precise enough for display and charts, never for tx amounts. */
export function toFloat(value: bigint, decimals: number): number {
  const s = value.toString().padStart(decimals + 1, '0');
  return Number(`${s.slice(0, s.length - decimals)}.${s.slice(s.length - decimals)}`);
}
