import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { ChartBar, Clock, Function as FunctionIcon, Lightning, Path, ShieldCheck, Signature } from '@phosphor-icons/react';
import MagicBento, { type MagicBentoItem } from './MagicBento';
import { useBentoSettings, type CardId, type CardSetting } from './bentoSettings';
import { useShaderSettings } from './settings';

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
      visual: <VolumeArt />,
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
@keyframes fb-travel { from { offset-distance: 0%; } to { offset-distance: 100%; } }
@keyframes fb-pulse { 0%, 100% { opacity: .35; } 50% { opacity: 1; } }
@keyframes fb-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes fb-slide { from { left: 0%; } to { left: calc(100% - 6px); } }
.fb-slide { animation: fb-slide 2.6s cubic-bezier(.65,0,.35,1) infinite alternate; }
.fb-travel { offset-rotate: 0deg; animation: fb-travel 2.6s cubic-bezier(.65,0,.35,1) infinite; }
.fb-pulse { animation: fb-pulse 2.4s ease-in-out infinite; }
.fb-draw { stroke-dasharray: 1; animation: fb-draw 1.4s cubic-bezier(.65,0,.35,1) both; }
@media (prefers-reduced-motion: reduce) { .fb-travel, .fb-pulse, .fb-draw, .fb-slide { animation: none; } .fb-travel { offset-distance: 50%; } .fb-slide { left: 50%; } }
`;

const mono = 'font-mono tabular-nums';

/** x·y = k: the curve, faint axes, and a trade's slide along it highlighted. */
function CurveArt() {
  // the hyperbola y = k/x in a 200×120 box
  const pts = Array.from({ length: 48 }, (_, i) => {
    const x = 18 + i * 3.8;
    return [x, Math.min(118, 1500 / x)] as const;
  });
  const d = `M${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L')}`;
  const trade = pts.slice(9, 19);
  const td = `M${trade.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L')}`;
  const [ax, ay] = trade[0];
  const [bx, by] = trade[trade.length - 1];
  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex items-baseline gap-2 whitespace-nowrap">
        <span className={`${mono} text-[15px] font-semibold text-[color:var(--mb-ink)]`}>Δy = 1,994</span>
        <span className={`${mono} text-[11.5px] text-[color:var(--mb-muted)]`}>for 1 WETH · 0.30% fee</span>
      </div>
      <svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid meet" className="mt-2 flex-1 min-h-0 w-full overflow-visible">
        <path d="M14 4 V116 H198" fill="none" stroke="var(--mb-line)" strokeWidth="1" />
        <path d={d} fill="none" stroke={accent(0.35)} strokeWidth="2" strokeLinecap="round" className="fb-draw" pathLength={1} />
        <path d={td} fill="none" stroke={ACCENT} strokeWidth="3.5" strokeLinecap="round" />
        <path d={`M${ax},${ay} V116 M${bx},${by} V116`} stroke={accent(0.3)} strokeDasharray="2 3" />
        <circle cx={ax} cy={ay} r="3.5" fill="var(--mb-ring, #fff)" stroke={ACCENT} strokeWidth="2" />
        <circle r="4" fill={ACCENT} className="fb-travel" style={{ offsetPath: `path('${td}')` }} />
      </svg>
    </div>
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
        <span className="fb-pulse rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: accent(0.14), color: ACCENT }}>
          Signed · 0 gas
        </span>
      </div>
    </div>
  );
}

/** Borrow → use → repay, all in one transaction. */
function FlashArt() {
  const steps = ['Borrow', 'Trade', 'Repay'];
  return (
    <div className="flex flex-col gap-2 w-full max-w-[280px] mx-auto">
      <div className="flex items-center gap-1.5">
        {steps.map((step, i) => (
          <span key={step} className="contents">
            <span className={`${pill} whitespace-nowrap`} style={i === 2 ? { color: ACCENT } : undefined}>{step}</span>
            {i < steps.length - 1 && <span className="flex-1 h-px min-w-2 [background:var(--mb-line)]" />}
          </span>
        ))}
      </div>
      <span className={`${mono} text-[11px] text-[color:var(--mb-muted)] text-center`}>one transaction · +0.3% fee</span>
    </div>
  );
}

/** Hourly volume bars, the latest hour highlighted. */
function VolumeArt() {
  const bars = [18, 30, 24, 42, 36, 54, 40, 62, 48, 70, 58, 84, 66, 76, 52, 90];
  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex items-baseline gap-2 whitespace-nowrap">
        <span className={`${mono} text-[15px] font-semibold text-[color:var(--mb-ink)]`}>Volume</span>
        <span className={`${mono} text-[11.5px] text-[color:var(--mb-muted)]`}>hourly · from the indexer</span>
      </div>
      <div className="mt-2 flex flex-1 min-h-0 items-end gap-[4px]">
        {bars.map((h, i) => (
          <span key={i} className="flex-1 rounded-[3px_3px_2px_2px] min-h-[3px]" style={vars({ height: `${h}%`, background: i === bars.length - 1 ? ACCENT : accent(0.2) })} />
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
