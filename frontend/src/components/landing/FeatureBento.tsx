import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { ChartBar, Clock, Function as FunctionIcon, Lightning, Path, ShieldCheck, Signature } from '@phosphor-icons/react';
import MagicBento, { type MagicBentoItem } from './MagicBento';
import { useBentoSettings, type CardId, type CardSetting } from './bentoSettings';
import { useShaderSettings } from './settings';
import { SAMPLE_POOLS, SAMPLE_VOLUME_BUCKETS } from './samplePools';
import { usePoolStats } from '../../hooks/usePoolStats';
import { useVolumeBuckets } from '../../hooks/useVolume24h';
import { formatUsd } from '../../utils/format';

const REPO = 'https://github.com/L00p-h0le/DEX';

/**
 * The swap page's features as a bento grid: React Bits' MagicBento, configured from the bento
 * settings (bentoSettings.ts, tuned in the owner's panel). Each card has our own artwork (small
 * SVG/CSS drawings coloured through MagicBento's own variables, so they follow its theme and glow
 * colour); the panel can swap any card to one of MagicBento's built-in drawings, or none.
 */
export function FeatureBento({ onTryMultiHop }: { onTryMultiHop: () => void }) {
  const s = useBentoSettings();
  // the palette can change live (shader panel): re-read the site's accent when it does
  const { palette, customStops } = useShaderSettings();
  const navigate = useNavigate();

  const glowColor = useMemo(() => {
    if (s.glow === 'ink') return undefined; // MagicBento's default: the text colour
    if (s.glow === 'custom') return s.glowCustom;
    return getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#bd1f6e';
    // palette/customStops: the accent token changes with them
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.glow, s.glowCustom, palette, customStops]);

  const items = useMemo<MagicBentoItem[]>(() => {
    const catalogue = cardCatalogue({ go: (to) => navigate(to), onTryMultiHop });
    return s.cards.filter((c) => c.show).map((c) => toItem(c, catalogue[c.id]));
  }, [s.cards, navigate, onTryMultiHop]);

  if (!items.length) return null;
  return (
    <>
      <style>{VISUAL_STYLE}</style>
      <MagicBento
        // the intro and the motion switch are read once, when the grid mounts: remount on change
        key={`${s.intro}:${s.disableAnimations}`}
        items={items}
        columns={s.columns}
        rowHeight={s.rowHeight}
        gap={s.gap}
        radius={s.radius}
        theme={s.theme}
        glowColor={glowColor}
        textAutoHide={s.textAutoHide}
        enableBorderGlow={s.enableBorderGlow}
        enableSpotlight={s.enableSpotlight}
        spotlightRadius={s.spotlightRadius}
        enableStars={s.enableStars}
        particleCount={s.particleCount}
        enableTilt={s.enableTilt}
        enableMagnetism={s.enableMagnetism}
        clickEffect={s.clickEffect}
        intro={s.intro}
        disableAnimations={s.disableAnimations}
      />
    </>
  );
}

function toItem(c: CardSetting, card: Card): MagicBentoItem {
  const { visual: art, ...rest } = card;
  return {
    ...rest,
    id: c.id,
    visual: c.visual === 'custom' ? art : c.visual === 'none' ? undefined : c.visual,
    colSpan: c.colSpan,
    rowSpan: c.rowSpan,
  };
}

type Card = Omit<MagicBentoItem, 'id' | 'colSpan' | 'rowSpan'> & { visual: ReactNode };

/** The cards, by id: copy, icon, artwork and where a click goes. */
function cardCatalogue({ go, onTryMultiHop }: { go: (to: string) => void; onTryMultiHop: () => void }): Record<CardId, Card> {
  return {
    curve: {
      label: 'Constant product',
      icon: <FunctionIcon size={15} weight="bold" />,
      title: 'x · y = k',
      description: 'Prices come from a curve, not an order book. Drag a trade along it in the AMM sandbox.',
      visual: <CurveArt />,
      onClick: () => go('/learn-amm'),
    },
    routing: {
      label: 'Routing',
      icon: <Path size={15} weight="bold" />,
      title: 'Smart routing',
      description: 'The best of every path through the pool graph, up to three hops.',
      visual: <RouteArt />,
      onClick: onTryMultiHop,
    },
    twap: {
      label: 'Oracle',
      icon: <Clock size={15} weight="bold" />,
      title: 'TWAP oracle',
      description: 'A 24-hour average price that is expensive to fake.',
      visual: <TwapArt />,
      onClick: () => go('/pools'),
    },
    permit: {
      label: 'EIP-2612',
      icon: <Signature size={15} weight="bold" />,
      title: 'Permit withdrawals',
      description: 'Sign once to remove liquidity, with no approval transaction.',
      visual: <PermitArt />,
      onClick: () => go('/positions'),
    },
    flash: {
      label: 'Flash swaps',
      icon: <Lightning size={15} weight="bold" />,
      title: 'Flash swaps',
      description: 'Borrow from a pool and repay it in the same transaction.',
      visual: <FlashArt />,
      href: `${REPO}/blob/main/contracts/src/Examples/FlashArb.sol`,
      target: '_blank',
      rel: 'noreferrer',
    },
    analytics: {
      label: 'Indexer',
      icon: <ChartBar size={15} weight="bold" />,
      title: 'Live analytics',
      description: 'Spot vs. TWAP charts, hourly volume and fee APR for every pool.',
      visual: <AnalyticsArt />,
      onClick: () => go('/pools'),
    },
    trust: {
      label: 'Security',
      icon: <ShieldCheck size={15} weight="bold" />,
      title: 'Built to be trusted',
      description: 'Fuzz and invariant tests, static analysis, and browser tests against a real chain.',
      visual: <TrustArt />,
      href: `${REPO}/blob/main/SECURITY.md`,
      target: '_blank',
      rel: 'noreferrer',
    },
  };
}

// -------------------------------------------------------------------- artwork
// Coloured through MagicBento's variables: --mb-accent-rgb (the glow colour), --mb-ink, --mb-muted,
// --mb-line, --mb-well, --mb-tile. Motion is CSS, off under reduced motion.

const ACCENT = 'rgb(var(--mb-accent-rgb))';
const accent = (a: number) => `rgba(var(--mb-accent-rgb), ${a})`;
const vars = (v: Record<string, string | number>) => v as CSSProperties;

const VISUAL_STYLE = `
@keyframes fb-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes fb-slide { from { left: 0%; } to { left: calc(100% - 6px); } }
@keyframes fb-step {
  0%, 30% { background: rgb(var(--mb-accent-rgb)); color: #fff; box-shadow: 0 0 0 3px rgba(var(--mb-accent-rgb), .18); }
  34%, 100% { background: var(--mb-tile); color: var(--mb-ink); box-shadow: var(--mb-tile-shadow), inset 0 0 0 1px var(--mb-tile-edge); }
}
@keyframes fb-link { 0%, 22% { transform: scaleX(0); opacity: 1; } 33%, 40% { transform: scaleX(1); opacity: 1; } 52%, 100% { transform: scaleX(1); opacity: 0; } }
.fb-slide { animation: fb-slide 2.6s cubic-bezier(.65,0,.35,1) infinite alternate; }
.fb-draw { stroke-dasharray: 1; animation: fb-draw 1.4s cubic-bezier(.65,0,.35,1) both; }
.fb-step { animation: fb-step 3.6s ease-in-out infinite; }
.fb-link { transform: scaleX(0); transform-origin: left; animation: fb-link 3.6s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .fb-draw, .fb-slide, .fb-step, .fb-link { animation: none; }
  .fb-slide { left: 50%; }
  .fb-step[data-final] { background: rgb(var(--mb-accent-rgb)); color: #fff; }
}
`;

const mono = 'font-mono tabular-nums';

// x·y = k drawn in a 400×260 box: the origin sits at (O_X, O_Y), and y = k/x is plotted in
// box units from there, clipped where the curve leaves the top of the plot
const O_X = 34;
const O_Y = 236;
const TOP = 214; // tallest y plotted (box units above the X axis)
const K = 6600;
const A_X = 48; // the hollow point: the pool before the trade
const B_FROM = 74; // the filled point glides between these x's (the pool after the trade)
const B_TO = 210;
const B_REST = 112; // where it rests under reduced motion

const toBox = (x: number, y: number) => [O_X + x, O_Y - y] as const;
function hyperbola(k: number) {
  const start = k / TOP;
  const pts = Array.from({ length: 72 }, (_, i) => {
    const x = start * Math.pow(356 / start, i / 71); // log-spaced: dense where it bends
    return toBox(x, k / x);
  });
  return `M${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L')}`;
}
const guides = (x: number) => {
  const [bx, by] = toBox(x, K / x);
  return `M${bx.toFixed(1)},${by.toFixed(1)} V${O_Y} M${bx.toFixed(1)},${by.toFixed(1)} H${O_X}`;
};
const FAN = Array.from({ length: 14 }, (_, i) => ({ d: hyperbola(K * (1 - 0.055 * (i + 1))), alpha: 0.3 * (1 - i / 14) + 0.04 }));
const MAIN = hyperbola(K);

/** x·y = k: the constant-product curve over a fan of smaller ones, a trade gliding along it. */
function CurveArt() {
  const dot = useRef<SVGCircleElement>(null);
  const lines = useRef<SVGPathElement>(null);

  useEffect(() => {
    const point = dot.current;
    const guide = lines.current;
    const host = point?.ownerSVGElement;
    if (!point || !guide || !host) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let visible = false;
    let elapsed = 0;
    let last = 0;

    const place = (x: number) => {
      const [bx, by] = toBox(x, K / x);
      point.setAttribute('cx', bx.toFixed(1));
      point.setAttribute('cy', by.toFixed(1));
      guide.setAttribute('d', guides(x));
    };
    const tick = (now: number) => {
      if (last) elapsed += Math.min(80, now - last);
      last = now;
      const t = (elapsed % 5200) / 2600; // there and back, 2.6s each way
      const u = t < 1 ? t : 2 - t;
      const eased = u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
      place(B_FROM + (B_TO - B_FROM) * eased);
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (reduced.matches) return place(B_REST);
      if (visible && !document.hidden) frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(host);
    reduced.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      reduced.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  const [ax, ay] = toBox(A_X, K / A_X);
  const [rx, ry] = toBox(B_REST, K / B_REST);
  return (
    <svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid meet" className="block h-full w-full min-h-0 overflow-visible" aria-hidden>
      <defs>
        <pattern id="fb-grid" width="18" height="18" patternUnits="userSpaceOnUse">
          <circle cx="9" cy="9" r="1" fill={accent(0.16)} />
        </pattern>
      </defs>
      <rect x="0" y="0" width="400" height="260" fill="url(#fb-grid)" />
      <path d={`M${O_X} 14 V${O_Y} H392`} fill="none" stroke="var(--mb-muted)" strokeOpacity="0.5" strokeWidth="1.25" />
      <text x={O_X - 4} y="9" textAnchor="middle" className="font-mono" fontSize="11" fill="var(--mb-muted)">Y</text>
      <text x="394" y={O_Y + 16} textAnchor="end" className="font-mono" fontSize="11" fill="var(--mb-muted)">X</text>
      {FAN.map((f, i) => (
        <path key={i} d={f.d} fill="none" stroke={accent(f.alpha)} strokeWidth="1" />
      ))}
      <path d={MAIN} fill="none" stroke={ACCENT} strokeWidth="3" strokeLinecap="round" className="fb-draw" pathLength={1} />
      <text x="282" y="92" textAnchor="middle" className="font-display" fontSize="46" fontWeight="700" letterSpacing="-1.5" fill={ACCENT}>
        x · y = k
      </text>
      <path d={`M${ax},${ay} V${O_Y} M${ax},${ay} H${O_X}`} fill="none" stroke={accent(0.55)} strokeWidth="1.25" strokeDasharray="3 4" />
      <path ref={lines} d={guides(B_REST)} fill="none" stroke={accent(0.55)} strokeWidth="1.25" strokeDasharray="3 4" />
      <circle cx={ax} cy={ay} r="6" fill="var(--mb-secondary-ink, #fff)" stroke={ACCENT} strokeWidth="2.5" />
      <circle ref={dot} cx={rx} cy={ry} r="7" fill={ACCENT} />
    </svg>
  );
}

const pill = 'relative z-[1] rounded-full px-2.5 py-1 text-[11.5px] font-semibold [background:var(--mb-tile)] [box-shadow:var(--mb-tile-shadow),inset_0_0_0_1px_var(--mb-tile-edge)] text-[color:var(--mb-ink)]';

/** A three-hop route: USDC → WETH → WBTC, a trade running along it. */
function RouteArt() {
  return (
    <div className="relative flex items-center justify-between w-full max-w-[260px] mx-auto">
      <span className="absolute left-4 right-4 top-1/2 h-px [background:var(--mb-line)]" />
      <span className="absolute left-4 right-4 top-1/2 -mt-[3px] h-1.5">
        <span className="fb-slide absolute top-0 h-1.5 w-1.5 rounded-full" style={{ background: ACCENT }} />
      </span>
      {['USDC', 'WETH', 'WBTC'].map((t, i) => (
        <span key={t} className={pill} style={i === 1 ? { boxShadow: `0 0 0 1.5px ${accent(0.6)}` } : undefined}>
          {t}
        </span>
      ))}
    </div>
  );
}

/** Spot price (noisy) against its time-weighted average (smooth). */
function TwapArt() {
  const spot = [52, 40, 58, 30, 64, 22, 50, 44, 70, 34, 56, 48];
  const d = (ys: number[]) => `M${ys.map((y, i) => `${(i * 200) / (ys.length - 1)},${y}`).join(' L')}`;
  const twap = spot.map((_, i) => spot.slice(0, i + 1).reduce((a, b) => a + b, 0) / (i + 1));
  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex gap-3 text-[11px] text-[color:var(--mb-muted)]">
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-3 rounded" style={{ background: accent(0.35) }} />Spot</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-3 rounded" style={{ background: ACCENT }} />TWAP 24h</span>
      </div>
      <svg viewBox="0 0 200 80" preserveAspectRatio="none" className="mt-2 flex-1 min-h-0 w-full overflow-visible">
        <path d={d(spot)} fill="none" stroke={accent(0.35)} strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        <path d={d(twap)} fill="none" stroke={ACCENT} strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinecap="round" className="fb-draw" pathLength={1} />
      </svg>
    </div>
  );
}

const tile = 'rounded-[var(--mb-inner-radius)] [background:var(--mb-well)] [box-shadow:inset_0_0_0_1px_var(--mb-well-edge)]';

/** A permit signature standing in for the approval transaction. */
function PermitArt() {
  return (
    <div className={`${tile} px-3 py-2.5 w-full max-w-[280px] mx-auto flex flex-col gap-1.5`}>
      <span className={`${mono} text-[11px] text-[color:var(--mb-muted)] truncate`}>permit(owner, router, liquidity, deadline)</span>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] text-[color:var(--mb-muted)] line-through">approve() · gas</span>
        <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-white" style={{ background: ACCENT, boxShadow: `0 0 0 3px ${accent(0.16)}` }}>
          Signed · 0 gas
        </span>
      </div>
    </div>
  );
}

/** Borrow → trade → repay, all in one transaction: each step lights in turn. */
function FlashArt() {
  const steps = ['Borrow', 'Trade', 'Repay'];
  // a 3.6s loop, a third per step: negative delays start each step at its place in the loop
  const delay = (i: number) => vars({ animationDelay: `${i === 0 ? 0 : -(3 - i) * 1.2}s` });
  return (
    <div className="flex flex-col gap-2 w-full max-w-[280px] mx-auto">
      <div className="flex items-center gap-1.5">
        {steps.map((step, i) => (
          <span key={step} className="contents">
            <span className={`${pill} fb-step whitespace-nowrap`} data-final={i === steps.length - 1 ? '' : undefined} style={delay(i)}>
              {step}
            </span>
            {i < steps.length - 1 && (
              <span className="relative flex-1 h-px min-w-2 [background:var(--mb-line)]">
                <span className="fb-link absolute inset-0" style={{ ...delay(i), background: ACCENT }} />
              </span>
            )}
          </span>
        ))}
      </div>
      <span className={`${mono} text-[11px] text-[color:var(--mb-muted)] text-center`}>one transaction · +0.3% fee</span>
    </div>
  );
}

/**
 * Live numbers in MagicBento's dashboard layout: the last 24h of volume across every pool, in 2-hour
 * bars, from the indexer. Without one (or before any trades) it shows each pool's TVL from the chain;
 * with no pools on the network at all, labelled sample numbers (samplePools.ts).
 * The bars use MagicBento's own bar classes, so they grow in with the card.
 */
function AnalyticsArt() {
  const { rows, isLoading, error } = usePoolStats();
  const buckets = useVolumeBuckets(rows);
  const volume = buckets?.reduce((a, b) => a + b, 0);
  const sample = !isLoading && (!!error || rows.length === 0);
  const live = !sample && volume !== undefined && volume > 0;
  // live or sample: 12 two-hour bars of volume; otherwise one labelled bar per pool's TVL
  const bars = sample
    ? SAMPLE_VOLUME_BUCKETS.map((v) => ({ v, label: undefined as string | undefined }))
    : live
      ? buckets!.map((v) => ({ v, label: undefined as string | undefined }))
      : rows.map((r) => ({ v: r.tvl ?? 0, label: `${r.token0.symbol}/${r.token1.symbol}` }));
  const value = sample ? SAMPLE_POOLS.reduce((a, p) => a + p.volume24h, 0) : live ? volume : rows.reduce((a, r) => a + (r.tvl ?? 0), 0);
  const note = sample ? '24h volume · sample data' : live ? '24h volume · all pools' : 'TVL · live from chain';
  const peak = Math.max(0, ...bars.map((b) => b.v));
  return (
    <div className="magic-bento__bars flex min-h-0 flex-1 flex-col">
      <div className="flex min-w-0 items-baseline gap-1.5 whitespace-nowrap">
        <span className="text-[15px] leading-[18px] font-semibold tracking-[-0.02em] text-[color:var(--mb-ink)] tabular-nums">
          {sample || rows.length ? formatUsd(value) : '—'}
        </span>
        <span className="min-w-0 overflow-hidden text-ellipsis text-[11.5px] leading-[14px] text-[color:var(--mb-muted)]">
          {note}
        </span>
      </div>
      <div className="mt-2 flex min-h-0 flex-1 gap-[5px]">
        {bars.map(({ v, label }, i) => (
          <div key={i} className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="relative min-h-0 flex-1">
              <span
                className="magic-bento__bar absolute inset-x-0 bottom-0 min-h-[3px] origin-bottom rounded-[3px_3px_2px_2px]"
                style={vars({ height: `${peak ? (v / peak) * 100 : 0}%`, '--i': i, background: v === peak && peak > 0 ? ACCENT : accent(0.18) })}
              />
            </div>
            {label && <span className={`${mono} truncate text-center text-[10.5px] text-[color:var(--mb-muted)]`}>{label}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

/** The test suite, in four numbers. */
function TrustArt() {
  const stats = [
    ['90', 'Foundry tests'],
    ['128k', 'invariant calls'],
    ['Slither', 'static analysis'],
    ['E2E', 'on a real chain'],
  ];
  return (
    <div className="grid grid-cols-4 gap-2 w-full">
      {stats.map(([big, small]) => (
        <div key={small} className={`${tile} px-2.5 py-2 min-w-0`}>
          <span className="block font-display font-bold text-[clamp(1rem,2.2cqw,1.5rem)] tracking-[-0.04em] text-[color:var(--mb-ink)] truncate">{big}</span>
          <span className="block text-[11px] text-[color:var(--mb-muted)] truncate">{small}</span>
        </div>
      ))}
    </div>
  );
}
