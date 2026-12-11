/**
 * Time-weighted average price from a price history, the same quantity DexPair's
 * price0CumulativeLast accumulator encodes on-chain:
 *
 *   TWAP(t0, t1) = ∫ p(t) dt / (t1 − t0)   where p is a step function that only changes on Sync
 *
 * On-chain: (cumulative(t1) − cumulative(t0)) / (t1 − t0). Here: sum price × time-held.
 * Pure and unit-tested; timestamps are unix seconds.
 */
export interface PricePoint {
  t: number;
  p: number;
}

/**
 * TWAP over [from, to]. `points` must be sorted by time. The price in force at `from` is the
 * last point at or before `from` (pass it in `points`, even if it's older than the window).
 * Returns undefined when there's no price at or before `from`.
 */
export function twap(points: readonly PricePoint[], from: number, to: number): number | undefined {
  if (to <= from) return undefined;
  let i = lastIndexAtOrBefore(points, from);
  if (i < 0) return undefined;
  let acc = 0;
  let cursor = from;
  let price = points[i].p;
  for (i = i + 1; i < points.length && points[i].t < to; i++) {
    acc += price * (points[i].t - cursor);
    cursor = points[i].t;
    price = points[i].p;
  }
  acc += price * (to - cursor);
  return acc / (to - from);
}

/** Rolling TWAP with a trailing window, sampled at `times` (sorted). */
export function rollingTwap(points: readonly PricePoint[], window: number, times: readonly number[]): (PricePoint | undefined)[] {
  return times.map((t) => {
    const v = twap(points, t - window, t);
    return v === undefined ? undefined : { t, p: v };
  });
}

/** Spot price in force at time t (step function), or undefined before the first point. */
export function priceAt(points: readonly PricePoint[], t: number): number | undefined {
  const i = lastIndexAtOrBefore(points, t);
  return i < 0 ? undefined : points[i].p;
}

function lastIndexAtOrBefore(points: readonly PricePoint[], t: number): number {
  let lo = 0;
  let hi = points.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid].t <= t) {
      ans = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return ans;
}
