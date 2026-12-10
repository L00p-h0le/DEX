import { useState } from 'react';
import type { Token } from '../config/deployments';
import type { Route } from '../utils/routing';
import { orient, toFloat } from '../utils/routing';
import { CurveChart } from './CurveChart';
import { SegmentedControl } from './ui/misc';

/** The swap's effect on each pool it passes through, one curve per hop. */
export function RouteCurve({ route, tokens }: { route: Route; tokens: readonly Token[] }) {
  const [hop, setHop] = useState(0);
  const i = Math.min(hop, route.pools.length - 1);
  const tin = tokens[i];
  const tout = tokens[i + 1];
  if (!tin || !tout) return null;
  const [rIn, rOut] = orient(route.pools[i], route.path[i]);

  return (
    <div className="flex flex-col gap-3">
      {route.pools.length > 1 && (
        <SegmentedControl
          label="Hop"
          value={String(i)}
          onChange={(v) => setHop(Number(v))}
          segments={route.pools.map((_, h) => ({ value: String(h), label: `${tokens[h]?.symbol} → ${tokens[h + 1]?.symbol}` }))}
        />
      )}
      <CurveChart
        reserveIn={toFloat(rIn, tin.decimals)}
        reserveOut={toFloat(rOut, tout.decimals)}
        amountIn={toFloat(route.amounts[i], tin.decimals)}
        amountOut={toFloat(route.amounts[i + 1], tout.decimals)}
        symbolIn={tin.symbol}
        symbolOut={tout.symbol}
      />
    </div>
  );
}
