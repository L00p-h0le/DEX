import { lazy, Suspense, useEffect, useRef, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { useReducedMotion } from 'motion/react';
import { ArrowRight, ArrowUp, ArrowUpRight } from '@phosphor-icons/react';
import { SwapCard } from '../components/swap/SwapCard';
import { Button } from '../components/ui/Button';
import { ButtonLink } from '../components/ui/ButtonLink';
import { Stat } from '../components/ui/misc';
import { cx } from '../utils/cx';
import { scrollPageTo, type SectionId } from '../components/landing/scene';
import { tunerEnabled, useShaderSettings } from '../components/landing/settings';
import { usePoolStats } from '../hooks/usePoolStats';
import { useVolume24h } from '../hooks/useVolume24h';
import { indexerEnabled } from '../hooks/useIndexer';
import { formatUsd } from '../utils/format';

const REPO = 'https://github.com/L00p-h0le/DEX';

// the dot field (WebGL engine, artwork sampling) loads after the page, so the hero card is usable first
const DotBackdrop = lazy(() => import('../components/landing/DotBackdrop'));
// the settings panel is for the site owner only (dev, or ?tune): never in visitors' bundles' critical path
const ShaderTuner = lazy(() => import('../components/landing/ShaderTuner'));

/** Starts the GSAP story (its own lazy chunk) on `ref`'s element; undoes it on unmount. */
function useStory(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    let cleanup: (() => void) | undefined;
    let cancelled = false;
    const release = () => ref.current?.querySelectorAll('[data-reveal-pending]').forEach((el) => el.removeAttribute('data-reveal-pending'));
    import('../components/landing/story')
      .then(({ startStory }) => {
        if (!cancelled && ref.current) cleanup = startStory(ref.current);
      })
      .catch(release);
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [ref]);
}

const toTop = () => scrollPageTo(0);

/**
 * The swap page, and the site's front page. The swap card sits in front of a fixed dot field
 * (the hands reach for each other around it). Below it is the stage: the features and the
 * footer, one panel each. With motion, components/landing/story.ts pins the stage and plays it
 * as one scroll-scrubbed timeline: the dots travel along a ribbon into each shape, the panel's
 * text rises in, holds, and leaves. Without motion (or before the story loads) the panels are
 * plain stacked sections and the dots follow their positions (scene.ts `readScroll`).
 */
export function SwapPage() {
  const reducedMotion = !!useReducedMotion();
  const [, setParams] = useSearchParams();
  const rootRef = useRef<HTMLDivElement>(null);
  useStory(rootRef);
  const tryMultiHop = () => {
    setParams({ in: 'USDC', out: 'WBTC' }, { replace: true });
    toTop();
  };

  return (
    <div ref={rootRef} className="relative">
      <Suspense fallback={null}>
        <DotBackdrop reducedMotion={reducedMotion} />
        {tunerEnabled && <ShaderTuner />}
      </Suspense>

      {/* Hero: the swap card sits in the gap between the hands. The title, card and buttons stay
          hidden until the story reveals them (a CSS failsafe shows them if it never does). */}
      <section data-dot-section="hands" aria-labelledby="hero-title" className="min-h-[calc(100dvh-4rem)] flex flex-col items-center justify-center px-4 py-10">
        {/* on narrow screens the hands can't flank the card: they get this slot above the title */}
        <div data-hero-hands aria-hidden className="md:hidden h-[38vw] w-full shrink-0" />
        <h1
          id="hero-title"
          data-reveal="hero-title"
          data-reveal-pending
          className="m-0 mb-5 text-center font-display font-bold text-[clamp(4rem,min(12vw,18dvh),10rem)] leading-[0.85] tracking-[-0.06em] text-ink"
        >
          Swap
        </h1>
        <div data-hero-card data-reveal="hero-card" data-reveal-pending className="w-full max-w-[25rem]">
          <SwapCard defaultPair={{ in: 'USDC', out: 'WETH' }} />
        </div>
        <div data-reveal="hero-cta" data-reveal-pending className="mt-6 flex flex-wrap justify-center gap-3">
          <ButtonLink to="/pools" variant="outline">
            Explore pools
          </ButtonLink>
          <ButtonLink to="/faucet" variant="outline">
            Get test tokens
          </ButtonLink>
        </div>
      </section>

      <div data-stage>
        <Feature id="curve" index={1} title="x · y = k" description="Prices come from a curve, not an order book" cta={{ to: '/learn-amm', label: 'Play with the curve' }} />
        <Feature
          id="routing"
          index={2}
          title="Smart routing"
          description="The best of every path, up to three hops"
          cta={{ onClick: tryMultiHop, label: 'Try a multi-hop swap' }}
        />
        <Feature id="pool" index={3} title="Liquidity" description="Deposit both sides, earn on every trade" cta={{ to: '/pools', label: 'Browse pools' }}>
          <PoolStats />
        </Feature>
        <Feature id="oracle" index={4} title="TWAP oracle" description="A price that's expensive to fake" cta={{ to: '/pools', label: 'See it on a pool' }} />
        <Feature
          id="shield"
          index={5}
          title="Built to be trusted"
          description="Tested like it holds real money"
          cta={{ href: `${REPO}/blob/main/SECURITY.md`, label: 'Read the security notes' }}
        >
          <ul data-part="extra" className="m-0 mt-8 p-0 list-none grid grid-cols-2 gap-3 max-w-md">
            {[
              ['90', 'Foundry tests'],
              ['128k', 'invariant calls per run'],
              ['Slither', 'static analysis'],
              ['E2E', 'browser tests on a real chain'],
            ].map(([big, small]) => (
              <li key={small} className="rounded-xl border border-line bg-surface/70 backdrop-blur px-4 py-3">
                <span className="block font-display font-bold text-3xl tracking-[-0.04em] text-ink">{big}</span>
                <span className="text-xs text-muted">{small}</span>
              </li>
            ))}
          </ul>
        </Feature>

        {/* Footer: the dots settle into the mark */}
        <section data-dot-section="logo" data-stage-panel aria-labelledby="footer-title" className="min-h-dvh flex flex-col items-center justify-end px-4 pb-10">
          <div data-panel-inner className="w-full flex flex-col items-center">
            <h2
              id="footer-title"
              data-part="title"
              className="m-0 mb-8 text-center font-display font-bold text-[clamp(3.5rem,10vw,9rem)] leading-[0.88] tracking-[-0.055em] text-ink"
            >
              Start trading
            </h2>
            <div data-part="cta" className="flex flex-wrap justify-center gap-3 mb-12">
              <Button variant="primary" onClick={toTop}>
                Back to the swap
                <ArrowUp size={16} weight="bold" aria-hidden />
              </Button>
              <ButtonLink to="/pools" variant="outline">
                Explore pools
              </ButtonLink>
              <ButtonLink to="/faucet" variant="outline">
                Get test tokens
              </ButtonLink>
            </div>
            <footer
              data-part="extra"
              className="w-full max-w-6xl border-t border-line pt-5 flex flex-wrap gap-x-6 gap-y-2 justify-between items-center text-xs text-muted"
            >
              <span>UNIDEX · Testnet deployment, tokens hold no value</span>
              <nav aria-label="Footer" className="flex gap-5">
                {[
                  ['Source', REPO],
                  ['Security', `${REPO}/blob/main/SECURITY.md`],
                  ['Contracts', `${REPO}/tree/main/contracts`],
                ].map(([label, href]) => (
                  <a key={label} href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-muted hover:text-ink no-underline">
                    {label}
                    <ArrowUpRight size={13} aria-hidden />
                  </a>
                ))}
              </nav>
            </footer>
          </div>
        </section>
      </div>
    </div>
  );
}

type Cta = { to: string; label: string } | { href: string; label: string } | { onClick: () => void; label: string };

/**
 * One feature panel, set Swiss-style: a small index, the feature's name as a huge flush-left
 * headline, a one-line description, then the CTA and any extras. The text takes the half the dot
 * shape doesn't (above it on mobile). `data-part` marks what the story animates.
 */
function Feature({
  id,
  index,
  title,
  description,
  cta,
  children,
}: {
  id: SectionId;
  index: number;
  title: string;
  description: string;
  cta: Cta;
  children?: ReactNode;
}) {
  // the shape's side is a shader setting; the text takes the other half
  const { shapeSide } = useShaderSettings();
  return (
    <section data-dot-section={id} data-stage-panel aria-labelledby={`${id}-title`} className="min-h-dvh">
      <div className="h-full min-h-dvh max-w-6xl mx-auto px-4 flex items-end md:items-center pb-12 md:pb-0">
        <div data-panel-inner className={cx('w-full md:w-1/2 max-w-xl', shapeSide === 'left' && 'md:ml-auto')}>
          <p data-part="index" className="m-0 mb-4 font-mono text-xs font-semibold tracking-[0.2em] text-primary tabular">
            {String(index).padStart(2, '0')}
          </p>
          <h2
            id={`${id}-title`}
            data-part="title"
            className="m-0 mb-5 font-display font-bold text-[clamp(2.75rem,6.5vw,7rem)] leading-[0.88] tracking-[-0.05em] text-ink"
          >
            {title}
          </h2>
          <p data-part="desc" className="m-0 mb-8 max-w-[24ch] font-display font-medium text-xl md:text-2xl leading-tight tracking-[-0.02em] text-ink/75">
            {description}
          </p>
          <div data-part="cta">
            {'to' in cta ? (
              <ButtonLink to={cta.to} variant="outline">
                {cta.label}
                <ArrowRight size={15} aria-hidden />
              </ButtonLink>
            ) : 'onClick' in cta ? (
              <Button variant="outline" onClick={cta.onClick}>
                {cta.label}
                <ArrowUp size={15} aria-hidden />
              </Button>
            ) : (
              <a href={cta.href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
                {cta.label}
                <ArrowUpRight size={15} aria-hidden />
              </a>
            )}
          </div>
          {children}
        </div>
      </div>
    </section>
  );
}

/** Live pool numbers: TVL from chain reads, volume and fee APR from the indexer when configured. */
function PoolStats() {
  const { rows, isLoading, error } = usePoolStats();
  const volumes = useVolume24h(rows);
  if (error) return null;
  const tvl = rows.reduce((s, r) => s + (r.tvl ?? 0), 0);
  const volume = volumes ? [...volumes.values()].reduce((s, v) => s + (Number.isFinite(v) ? v : 0), 0) : undefined;
  const apr = volume !== undefined && tvl > 0 ? `${((volume * 0.003 * 365 * 100) / tvl).toFixed(1)}%` : undefined;
  return (
    <div data-part="extra" className="mt-8 grid grid-cols-3 gap-3 max-w-md">
      <Stat label="TVL" value={isLoading ? undefined : formatUsd(tvl)} />
      <Stat label="Volume 24h" value={indexerEnabled ? (volume === undefined ? undefined : formatUsd(volume)) : '—'} />
      <Stat label="Fee APR" value={indexerEnabled ? apr : '—'} />
    </div>
  );
}
