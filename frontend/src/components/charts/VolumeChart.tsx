import { useRef, useState, type PointerEvent } from 'react';
import { compact, formatTime, timeTicks } from './chartUtils';

export interface VolumeBar {
  /** bucket start, unix seconds */
  t: number;
  value: number;
  trades: number;
}

interface Props {
  bars: readonly VolumeBar[];
  from: number;
  to: number;
  /** bucket width in seconds */
  bucket: number;
  formatValue: (n: number) => string;
}

const W = 640;
const H = 150;
const M = { top: 10, right: 64, bottom: 28, left: 64 };
const PW = W - M.left - M.right;
const PH = H - M.top - M.bottom;

/** Hourly traded value. One series, so no legend; per-bar hover tooltip. */
export function VolumeChart({ bars, from, to, bucket, formatValue }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number>();

  const max = Math.max(...bars.map((b) => b.value), 0);
  if (!bars.length || max === 0) return <p className="m-0 py-6 text-center text-sm font-medium text-muted">No volume in this range.</p>;

  const sx = (t: number) => M.left + ((t - from) / (to - from)) * PW;
  const sy = (v: number) => M.top + PH - (v / max) * PH;
  const slot = (bucket / (to - from)) * PW;
  const gap = Math.min(2, slot * 0.25); // 2px surface gap between neighbouring bars
  const barW = Math.max(1, slot - gap);
  const r = Math.min(4, barW / 2);

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const t = from + ((px - M.left) / PW) * (to - from);
    const i = bars.findIndex((b) => t >= b.t && t < b.t + bucket);
    setHover(i >= 0 ? i : undefined);
  };
  const hb = hover !== undefined ? bars[hover] : undefined;

  return (
    <figure className="m-0 relative">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Hourly volume, peak ${formatValue(max)}.`}
        className="w-full h-auto touch-none select-none"
        onPointerMove={onMove}
        onPointerLeave={() => setHover(undefined)}
      >
        {[0, max / 2, max].map((v) => (
          <g key={v}>
            <line x1={M.left} x2={M.left + PW} y1={sy(v)} y2={sy(v)} stroke="var(--grid)" />
            <text x={M.left - 8} y={sy(v)} dy="0.32em" textAnchor="end" fontSize={11} className="fill-muted font-mono">
              {compact.format(v)}
            </text>
          </g>
        ))}
        {timeTicks(from, to, 4).map(({ t, label }) => (
          <text key={t} x={sx(t)} y={H - 8} textAnchor="middle" fontSize={11} className="fill-muted font-mono">
            {label}
          </text>
        ))}
        {bars.map((b, i) => {
          const x = sx(b.t) + gap / 2;
          const y = sy(b.value);
          const h = M.top + PH - y;
          if (h <= 0) return null;
          // rounded data-end, square at the baseline
          const rr = Math.min(r, h);
          const d = `M${x},${M.top + PH}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + barW - rr}Q${x + barW},${y} ${x + barW},${y + rr}V${M.top + PH}Z`;
          return <path key={b.t} d={d} fill="var(--series-1)" opacity={hover === undefined || hover === i ? 1 : 0.45} />;
        })}
      </svg>
      {hb && (
        <div
          aria-hidden
          className="absolute top-0 rounded-lg border border-line bg-surface/95 backdrop-blur-md text-ink px-2.5 py-1.5 font-mono text-xs shadow-card pointer-events-none whitespace-nowrap"
          style={sx(hb.t) > W * 0.6 ? { right: `${100 - (sx(hb.t) / W) * 100}%` } : { left: `${(sx(hb.t) / W) * 100}%` }}
        >
          <div className="font-sans font-semibold text-muted">{formatTime(hb.t)}</div>
          <div>
            {formatValue(hb.value)} · {hb.trades} trade{hb.trades === 1 ? '' : 's'}
          </div>
        </div>
      )}
    </figure>
  );
}
