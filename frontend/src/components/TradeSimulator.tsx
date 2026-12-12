import { useState } from 'react';
import { CurveChart } from './CurveChart';
import { SegmentedControl, Row } from './ui/misc';
import { cx } from '../utils/cx';

interface Props {
  reserve0: number;
  reserve1: number;
  symbol0: string;
  symbol1: string;
  /** initial trade size as % of the input reserve */
  initialPct?: number;
}

const fmt = (n: number) =>
  !Number.isFinite(n) ? '—' : Math.abs(n) >= 1000 ? n.toLocaleString('en', { maximumFractionDigits: 2 }) : n.toPrecision(5);

/**
 * "What happens if I trade this much?" on a live pool, without sending anything.
 * Float math, for teaching and visualising; the swap page uses exact bigint math.
 */
export function TradeSimulator({ reserve0, reserve1, symbol0, symbol1, initialPct = 10 }: Props) {
  const [dir, setDir] = useState<'0to1' | '1to0'>('0to1');
  const [pct, setPct] = useState(initialPct);

  const [x, y, sIn, sOut] = dir === '0to1' ? [reserve0, reserve1, symbol0, symbol1] : [reserve1, reserve0, symbol1, symbol0];
  const dx = (x * pct) / 100;
  const dxFee = dx * 0.997;
  const dy = (y * dxFee) / (x + dxFee);
  const spot = y / x;
  const exec = dx > 0 ? dy / dx : spot;
  const impact = dx > 0 ? dxFee / (x + dxFee) : 0;
  const tone = impact >= 0.05 ? 'text-danger' : impact >= 0.01 ? 'text-warning' : 'text-success';

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] items-start">
      <CurveChart reserveIn={x} reserveOut={y} amountIn={dx} amountOut={dy} symbolIn={sIn} symbolOut={sOut} />

      <div className="flex flex-col gap-4">
        <SegmentedControl
          label="Trade direction"
          value={dir}
          onChange={setDir}
          segments={[
            { value: '0to1', label: `${symbol0} → ${symbol1}` },
            { value: '1to0', label: `${symbol1} → ${symbol0}` },
          ]}
        />

        <label className="flex flex-col gap-2">
          <span className="flex justify-between text-xs font-medium text-muted">
            <span>Trade size</span>
            <span className="font-mono text-ink font-medium">
              {fmt(dx)} {sIn} · {pct}% of pool
            </span>
          </span>
          <input
            type="range"
            min={0}
            max={60}
            step={0.5}
            value={pct}
            onChange={(e) => setPct(Number(e.target.value))}
            className="w-full accent-[var(--primary)] cursor-pointer"
          />
        </label>

        <dl className="m-0 rounded-xl border border-line bg-surface-2/40 px-4 py-2">
          <Row label="You'd receive">
            {fmt(dy)} {sOut}
          </Row>
          <Row label="Spot price" hint="Tangent of the curve at the current reserves: y / x">
            {fmt(spot)}
          </Row>
          <Row label="Execution price" hint="What you actually get per unit: Δy / Δx">
            {fmt(exec)}
          </Row>
          <Row label="Price impact" hint="Δx·0.997 / (x + Δx·0.997), excluding the fee">
            <span className={cx('font-semibold', tone)}>{(impact * 100).toFixed(2)}%</span>
          </Row>
          <Row label="LP fee">
            {fmt(dx * 0.003)} {sIn}
          </Row>
        </dl>

        <p className="m-0 font-mono text-xs leading-relaxed text-muted">
          Δy = y·Δx·0.997 / (x + Δx·0.997)
          <br />= {fmt(y)}·{fmt(dx)}·0.997 / ({fmt(x)} + {fmt(dxFee)})
          <br />= <span className="text-ink font-semibold">{fmt(dy)}</span>
        </p>
      </div>
    </div>
  );
}
