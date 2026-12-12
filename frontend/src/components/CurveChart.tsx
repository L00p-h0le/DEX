import { useId, useRef, useState, type PointerEvent } from 'react';
import { motion } from 'motion/react';

interface Props {
  /** reserves in whole-token units (floats are fine for drawing) */
  reserveIn: number;
  reserveOut: number;
  /** trade: amount in, amount out (after fee). 0 = no trade */
  amountIn: number;
  amountOut: number;
  symbolIn: string;
  symbolOut: string;
  className?: string;
}

const W = 420;
const H = 280;
const M = { top: 16, right: 16, bottom: 40, left: 56 };
const PW = W - M.left - M.right;
const PH = H - M.top - M.bottom;

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumSignificantDigits: 3 });
const precise = (n: number) => (n >= 1000 ? compact.format(n) : n.toPrecision(4));

/**
 * The constant-product curve of one pool, with the current state and the post-trade state.
 * Tangent at the current point = spot price; the line to the post-trade point = execution
 * price. The angle between them is the price impact.
 */
export function CurveChart({ reserveIn: x, reserveOut: y, amountIn, amountOut, symbolIn, symbolOut, className }: Props) {
  const clipId = useId();
  const svgRef = useRef<SVGSVGElement>(null);
  const [hoverX, setHoverX] = useState<number>();

  if (!(x > 0 && y > 0)) return null;
  const k = x * y;
  const x2 = x + amountIn;
  const y2 = y - amountOut;
  const traded = amountIn > 0 && amountOut > 0;

  // Domain: zoomed around the action so a modest trade visibly moves along the curve,
  // while keeping enough curve on both sides to read its shape.
  const xMin = x * 0.45;
  const yMax = k / xMin;
  const xMax = Math.max(x * 1.8, x + (x2 - x) * 2.2);
  const sx = (v: number) => M.left + ((v - xMin) / (xMax - xMin)) * PW;
  const sy = (v: number) => M.top + PH - (v / yMax) * PH;
  const invX = (px: number) => xMin + ((px - M.left) / PW) * (xMax - xMin);

  const N = 120;
  const curve = Array.from({ length: N + 1 }, (_, i) => {
    const vx = xMin + ((xMax - xMin) * i) / N;
    return `${i ? 'L' : 'M'}${sx(vx).toFixed(1)},${sy(k / vx).toFixed(1)}`;
  }).join('');

  // tangent at (x, y): slope −y/x, drawn across ±60% of x
  const tx0 = x * 0.4;
  const tx1 = x * 1.6;
  const tangent = `M${sx(tx0)},${sy(y + (y / x) * (x - tx0))}L${sx(tx1)},${sy(y - (y / x) * (tx1 - x))}`;

  const xTicks = [xMin, x, xMax].filter((v, i, a) => i === 0 || Math.abs(sx(v) - sx(a[i - 1])) > 40);
  const yTicks = [0, y, yMax];

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const px = ((e.clientX - rect.left) / rect.width) * W;
    if (px < M.left || px > W - M.right) return setHoverX(undefined);
    setHoverX(invX(px));
  };

  const hx = hoverX;
  const hy = hx !== undefined ? k / hx : undefined;
  const tipLeft = hx !== undefined && sx(hx) > W * 0.6;

  return (
    <figure className={['relative w-full max-w-[34rem]', className].filter(Boolean).join(' ')} style={{ margin: 0 }}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Constant product curve for ${symbolIn}/${symbolOut}. Current reserves ${precise(x)} ${symbolIn} and ${precise(y)} ${symbolOut}.`}
        className="w-full h-auto select-none touch-none"
        onPointerMove={onMove}
        onPointerLeave={() => setHoverX(undefined)}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={M.left} y={M.top} width={PW} height={PH} />
          </clipPath>
        </defs>

        {/* recessive axes + grid */}
        {yTicks.map((v) => (
          <g key={`y${v}`}>
            <line x1={M.left} x2={W - M.right} y1={sy(v)} y2={sy(v)} stroke="var(--grid)" strokeWidth={1} />
            <text x={M.left - 8} y={sy(v)} dy="0.32em" textAnchor="end" className="fill-muted font-mono" fontSize={11}>
              {compact.format(v)}
            </text>
          </g>
        ))}
        {xTicks.map((v) => (
          <text key={`x${v}`} x={sx(v)} y={H - M.bottom + 16} textAnchor="middle" className="fill-muted font-mono" fontSize={11}>
            {compact.format(v)}
          </text>
        ))}
        <text x={M.left + PW / 2} y={H - 6} textAnchor="middle" className="fill-muted font-sans" fontSize={11} fontWeight={700}>
          {symbolIn} in pool (x)
        </text>
        <text x={12} y={M.top + PH / 2} textAnchor="middle" transform={`rotate(-90 12 ${M.top + PH / 2})`} className="fill-muted font-sans" fontSize={11} fontWeight={700}>
          {symbolOut} in pool (y)
        </text>

        <g clipPath={`url(#${clipId})`}>
          {/* the invariant */}
          <path d={curve} fill="none" stroke="var(--ink)" strokeWidth={2} />
          {/* spot price */}
          <path d={tangent} fill="none" stroke="var(--muted)" strokeWidth={1.5} strokeDasharray="5 4" />
          {/* trade: execution price + Δx/Δy guides */}
          {traded && (
            <>
              <motion.path
                initial={false}
                animate={{ d: `M${sx(x)},${sy(y)}L${sx(x2)},${sy(y2)}` }}
                fill="none"
                stroke="var(--chart-trade)"
                strokeWidth={3}
              />
              <motion.path
                initial={false}
                animate={{ d: `M${sx(x)},${sy(y)}H${sx(x2)}V${sy(y2)}` }}
                fill="none"
                stroke="var(--ink)"
                strokeWidth={1}
                strokeDasharray="2 3"
              />
            </>
          )}
        </g>

        {/* hover crosshair, snapped to the curve */}
        {hx !== undefined && hy !== undefined && hy <= yMax && (
          <g pointerEvents="none">
            <line x1={sx(hx)} x2={sx(hx)} y1={M.top} y2={M.top + PH} stroke="var(--line-strong)" strokeWidth={1} opacity={0.7} />
            <circle cx={sx(hx)} cy={sy(hy)} r={4} fill="var(--ink)" stroke="var(--surface)" strokeWidth={2} />
          </g>
        )}

        {/* points: surface ring keeps them legible on the line */}
        <circle cx={sx(x)} cy={sy(y)} r={6} fill="var(--ink)" stroke="var(--surface)" strokeWidth={2} />
        {/* "Now" sits up-left of its point, "After trade" down-right, so they never collide */}
        <text x={sx(x) - 10} y={sy(y) - 10} textAnchor="end" className="fill-ink font-sans" fontSize={12} fontWeight={700} stroke="var(--surface)" strokeWidth={4} paintOrder="stroke">
          Now
        </text>
        {traded && (
          <>
            <motion.circle initial={false} animate={{ cx: sx(x2), cy: sy(y2) }} r={6} fill="var(--chart-trade)" stroke="var(--surface)" strokeWidth={2} />
            <motion.text initial={false} animate={{ x: sx(x2) + 10, y: sy(y2) + 20 }} className="fill-ink font-sans" fontSize={12} fontWeight={700} stroke="var(--surface)" strokeWidth={4} paintOrder="stroke">
              After trade
            </motion.text>
          </>
        )}
      </svg>

      {/* tooltip: HTML so it can't be clipped and wears text tokens */}
      <div aria-hidden>
        {hx !== undefined && hy !== undefined && hy <= yMax && (
          <div
            className="absolute top-0 rounded-lg border border-line bg-surface/95 backdrop-blur-md text-ink px-2.5 py-1.5 font-mono text-xs whitespace-nowrap shadow-card pointer-events-none"
            style={tipLeft ? { right: `${100 - (sx(hx) / W) * 100}%` } : { left: `${(sx(hx) / W) * 100}%` }}
          >
            x {precise(hx)} · y {precise(hy)}
            <br />1 {symbolIn} = {precise(hy / hx)} {symbolOut}
          </div>
        )}
      </div>

      <figcaption className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-muted">
        <span className="flex items-center gap-1.5">
          <svg width="18" height="4" aria-hidden><line x1="0" y1="2" x2="18" y2="2" stroke="var(--muted)" strokeWidth="2" strokeDasharray="4 3" /></svg>
          Spot price (tangent)
        </span>
        {traded && (
          <span className="flex items-center gap-1.5">
            <svg width="18" height="4" aria-hidden><line x1="0" y1="2" x2="18" y2="2" stroke="var(--chart-trade)" strokeWidth="3" /></svg>
            Your execution price: the gap is price impact
          </span>
        )}
      </figcaption>
    </figure>
  );
}
