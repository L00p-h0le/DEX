import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { priceAt, rollingTwap, type PricePoint } from '../../utils/twap';
import { formatPrice, formatTime, niceTicks, timeTicks } from './chartUtils';

interface Props {
  /** raw history (sorted, may include one point before `from`) */
  points: readonly PricePoint[];
  from: number;
  to: number;
  /** trailing TWAP window in seconds */
  twapWindow: number;
  twapLabel: string;
  /** unit shown in tooltips, e.g. "USDC per WETH" */
  unit: string;
}

const W = 640;
const H = 260;
const M = { top: 12, right: 64, bottom: 28, left: 64 };
const PW = W - M.left - M.right;
const PH = H - M.top - M.bottom;
const SAMPLES = 160;

/**
 * Spot price (step line: the pool price only changes on Sync) and its trailing TWAP, on one
 * axis (same unit). Two series: legend above + direct end labels; TWAP also dashed so the
 * pair never relies on colour alone.
 */
export function PriceChart({ points, from, to, twapWindow, twapLabel, unit }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [hoverT, setHoverT] = useState<number>();

  const { spotPath, twapPath, yMin, yMax, last, twapLast, samples } = useMemo(() => {
    const times = Array.from({ length: SAMPLES + 1 }, (_, i) => from + ((to - from) * i) / SAMPLES);
    const tw = rollingTwap(points, twapWindow, times).filter((x): x is PricePoint => !!x);
    // step series clipped to the window
    const start = priceAt(points, from);
    const inWin = points.filter((p) => p.t > from && p.t <= to);
    const step: PricePoint[] = start !== undefined ? [{ t: from, p: start }, ...inWin] : inWin;
    const lastSpot = step.length ? step[step.length - 1].p : undefined;
    if (lastSpot !== undefined) step.push({ t: to, p: lastSpot });

    const values = [...step.map((p) => p.p), ...tw.map((p) => p.p)];
    const lo = Math.min(...values);
    const hi = Math.max(...values);
    const pad = (hi - lo || hi * 0.01 || 1) * 0.12;
    const yMin = lo - pad;
    const yMax = hi + pad;

    const sx = (t: number) => M.left + ((t - from) / (to - from)) * PW;
    const sy = (v: number) => M.top + PH - ((v - yMin) / (yMax - yMin)) * PH;
    let spotPath = '';
    step.forEach((p, i) => {
      spotPath += i === 0 ? `M${sx(p.t)},${sy(p.p)}` : `H${sx(p.t)}V${sy(p.p)}`;
    });
    const twapPath = tw.map((p, i) => `${i ? 'L' : 'M'}${sx(p.t).toFixed(1)},${sy(p.p).toFixed(1)}`).join('');
    return { spotPath, twapPath, yMin, yMax, last: lastSpot, twapLast: tw.at(-1)?.p, samples: tw };
  }, [points, from, to, twapWindow]);

  const sx = (t: number) => M.left + ((t - from) / (to - from)) * PW;
  const sy = (v: number) => M.top + PH - ((v - yMin) / (yMax - yMin)) * PH;
  const yTicks = niceTicks(yMin, yMax, 4).filter((v) => v >= yMin && v <= yMax);
  const xTicks = timeTicks(from, to, 4);

  if (last === undefined) {
    return <p className="m-0 py-10 text-center text-sm font-medium text-muted">No trades in this range yet.</p>;
  }

  // end labels: keep at least 14px apart
  let ySpot = sy(last);
  let yTwap = twapLast !== undefined ? sy(twapLast) : undefined;
  if (yTwap !== undefined && Math.abs(ySpot - yTwap) < 14) {
    const mid = (ySpot + yTwap) / 2;
    [ySpot, yTwap] = ySpot <= yTwap ? [mid - 7, mid + 7] : [mid + 7, mid - 7];
  }

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const px = ((e.clientX - rect.left) / rect.width) * W;
    setHoverT(px < M.left || px > M.left + PW ? undefined : from + ((px - M.left) / PW) * (to - from));
  };
  const hoverSpot = hoverT !== undefined ? priceAt(points, hoverT) : undefined;
  const hoverTwap = hoverT !== undefined ? samples.reduce<PricePoint | undefined>((best, s) => (!best || Math.abs(s.t - hoverT) < Math.abs(best.t - hoverT) ? s : best), undefined)?.p : undefined;
  const tipRight = hoverT !== undefined && sx(hoverT) > W * 0.6;

  return (
    <figure className="m-0 relative">
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 mb-2 text-xs font-medium text-muted">
        <span className="flex items-center gap-1.5">
          <svg width="18" height="6" aria-hidden><line x1="0" y1="3" x2="18" y2="3" stroke="var(--series-1)" strokeWidth="2" /></svg>
          Spot price
        </span>
        <span className="flex items-center gap-1.5">
          <svg width="18" height="6" aria-hidden><line x1="0" y1="3" x2="18" y2="3" stroke="var(--series-2)" strokeWidth="2" strokeDasharray="5 3" /></svg>
          {twapLabel}
        </span>
        <span className="font-normal">{unit}</span>
      </figcaption>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Spot price and ${twapLabel}, ${unit}, from ${formatTime(from)} to ${formatTime(to)}. Latest spot ${formatPrice(last)}.`}
        className="w-full h-auto touch-none select-none"
        onPointerMove={onMove}
        onPointerLeave={() => setHoverT(undefined)}
      >
        {yTicks.map((v) => (
          <g key={v}>
            <line x1={M.left} x2={M.left + PW} y1={sy(v)} y2={sy(v)} stroke="var(--grid)" />
            <text x={M.left - 8} y={sy(v)} dy="0.32em" textAnchor="end" fontSize={11} className="fill-muted font-mono">
              {formatPrice(v)}
            </text>
          </g>
        ))}
        {xTicks.map(({ t, label }) => (
          <text key={t} x={sx(t)} y={H - 8} textAnchor="middle" fontSize={11} className="fill-muted font-mono">
            {label}
          </text>
        ))}

        <path d={twapPath} fill="none" stroke="var(--series-2)" strokeWidth={2} strokeDasharray="6 4" />
        <path d={spotPath} fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" />

        {/* direct end labels (text wears ink; the swatch-colored tick carries identity) */}
        <line x1={M.left + PW + 2} x2={M.left + PW + 8} y1={ySpot} y2={ySpot} stroke="var(--series-1)" strokeWidth={2} />
        <text x={M.left + PW + 11} y={ySpot} dy="0.32em" fontSize={11} fontWeight={700} className="fill-ink font-sans">
          Spot
        </text>
        {yTwap !== undefined && (
          <>
            <line x1={M.left + PW + 2} x2={M.left + PW + 8} y1={yTwap} y2={yTwap} stroke="var(--series-2)" strokeWidth={2} />
            <text x={M.left + PW + 11} y={yTwap} dy="0.32em" fontSize={11} fontWeight={700} className="fill-ink font-sans">
              TWAP
            </text>
          </>
        )}

        {hoverT !== undefined && hoverSpot !== undefined && (
          <g pointerEvents="none">
            <line x1={sx(hoverT)} x2={sx(hoverT)} y1={M.top} y2={M.top + PH} stroke="var(--line-strong)" opacity={0.75} />
            <circle cx={sx(hoverT)} cy={sy(hoverSpot)} r={4} fill="var(--series-1)" stroke="var(--surface)" strokeWidth={2} />
            {hoverTwap !== undefined && <circle cx={sx(hoverT)} cy={sy(hoverTwap)} r={4} fill="var(--series-2)" stroke="var(--surface)" strokeWidth={2} />}
          </g>
        )}
      </svg>

      {hoverT !== undefined && hoverSpot !== undefined && (
        <div
          aria-hidden
          className="absolute top-8 rounded-lg border border-line bg-surface/95 backdrop-blur-md text-ink px-2.5 py-1.5 font-mono text-xs shadow-card pointer-events-none whitespace-nowrap"
          style={tipRight ? { right: `${100 - (sx(hoverT) / W) * 100}%` } : { left: `${(sx(hoverT) / W) * 100}%` }}
        >
          <div className="font-sans font-semibold text-muted">{formatTime(Math.round(hoverT))}</div>
          <div>Spot {formatPrice(hoverSpot)}</div>
          {hoverTwap !== undefined && <div>TWAP {formatPrice(hoverTwap)}</div>}
        </div>
      )}
    </figure>
  );
}
