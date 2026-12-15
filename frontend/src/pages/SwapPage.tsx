import { lazy, Suspense, useCallback, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { useReducedMotion } from 'motion/react';
import { ArrowRight, ArrowUp, ArrowUpRight } from '@phosphor-icons/react';
import { SwapCard, type SwapActivity } from '../components/swap/SwapCard';
import { Button } from '../components/ui/Button';
import { ButtonLink } from '../components/ui/ButtonLink';
import { Stat } from '../components/ui/misc';
import { cx } from '../utils/cx';
import { scene, type SectionId } from '../components/landing/scene';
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

const toTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

/**
 * The swap page, and the site's front page. The swap card sits in front of a fixed dot field
 * (the hands reach for each other around it); below it, each section is marked with
 * `data-dot-section` and the dots morph into that section's shape as it scrolls in (see
 * components/landing/scene.ts). Feature sections are tall with a sticky inner panel, so the
 * text holds still while the shape forms and animates.
 */
export function SwapPage() {
  const reducedMotion = !!useReducedMotion();
  const [, setParams] = useSearchParams();
  const onActivity = useCallback((a: SwapActivity) => {
    scene.flowTarget = a === 'quoted' ? 1 : a === 'quoting' ? 0.4 : 0;
  }, []);
  const tryMultiHop = () => {
    setParams({ in: 'USDC', out: 'WBTC' }, { replace: true });
    toTop();
  };

  return (
    <div className="relative">
      <Suspense fallback={null}>
        <DotBackdrop reducedMotion={reducedMotion} />
        {tunerEnabled && <ShaderTuner />}
      </Suspense>

      {/* 1 · Hero: the swap card sits in the gap between the hands */}
      <section data-dot-section="hands" aria-labelledby="hero-title" className="min-h-[calc(100dvh-4rem)] flex flex-col items-center justify-center px-4 py-10">
        {/* on narrow screens the hands can't flank the card: they get this slot above the title */}
        <div data-hero-hands aria-hidden className="md:hidden h-[38vw] w-full shrink-0" />
        <h1 id="hero-title" className="m-0 mb-6 text-center font-display font-bold text-4xl sm:text-5xl tracking-tight text-ink">
          Swap
        </h1>
        <div data-hero-card className="w-full max-w-md">
          <SwapCard defaultPair={{ in: 'USDC', out: 'WETH' }} onActivity={onActivity} />
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <ButtonLink to="/pools" variant="outline">
            Explore pools
          </ButtonLink>
          <ButtonLink to="/faucet" variant="outline">
            Get test tokens
          </ButtonLink>
        </div>
      </section>

      <Feature
        id="curve"
        eyebrow="x · y = k"
        title="Prices come from a curve, not an order book"
        body="Each pool holds two tokens and keeps the product of its reserves constant. A trade moves you along the curve: the bigger the trade relative to the pool, the further you slide and the more the price moves. 0.3% of every trade goes to liquidity providers."
        cta={{ to: '/learn-amm', label: 'Play with the curve' }}
      />

      <Feature
        id="routing"
        eyebrow="Smart routing"
        title="The best of every path, up to three hops"
        body="The app searches the whole pool graph for every route between your tokens, quotes each one from live reserves, and confirms the winner on-chain before you sign. When USDC → WETH → WBTC pays more than the direct pool, that's the route you get."
        cta={{ onClick: tryMultiHop, label: 'Try a multi-hop swap' }}
      />

      <Feature
        id="pool"
        eyebrow="Liquidity"
        title="Deposit both sides, earn on every trade"
        body="Liquidity providers add both tokens and receive LP tokens for their share. Withdraw with a single signature: an EIP-2612 permit replaces the approval transaction."
        cta={{ to: '/pools', label: 'Browse pools' }}
      >
        <PoolStats />
      </Feature>

      <Feature
        id="oracle"
        eyebrow="TWAP oracle"
        title="A price that's expensive to fake"
        body="Every pool accumulates price × time. The 24-hour time-weighted average smooths out one-block spikes, so moving it means holding a skewed price for a large part of the day. The pool page charts spot against TWAP live."
        cta={{ to: '/pools', label: 'See it on a pool' }}
      />

      <Feature
        id="shield"
        eyebrow="Built to be trusted"
        title="Tested like it holds real money"
        body="It doesn't: this is a testnet. But every change still runs the full suite in CI."
        cta={{ href: `${REPO}/blob/main/SECURITY.md`, label: 'Read the security notes' }}
      >
        <ul className="m-0 mt-6 p-0 list-none grid grid-cols-2 gap-3 max-w-md">
          {[
            ['90', 'Foundry tests'],
            ['128k', 'invariant calls per run'],
            ['Slither', 'static analysis'],
            ['E2E', 'browser tests on a real chain'],
          ].map(([big, small]) => (
            <li key={small} className="rounded-xl border border-line bg-surface/70 backdrop-blur px-4 py-3">
              <span className="block font-display font-bold text-xl text-ink">{big}</span>
              <span className="text-xs text-muted">{small}</span>
            </li>
          ))}
        </ul>
      </Feature>

      {/* 7 · Footer: the dots settle into the mark */}
      <section data-dot-section="logo" aria-labelledby="footer-title" className="min-h-[100dvh] flex flex-col items-center justify-end px-4 pb-10">
        <h2 id="footer-title" className="m-0 mb-4 text-center font-display font-bold text-3xl sm:text-4xl tracking-tight text-ink">
          Start trading
        </h2>
        <div className="flex flex-wrap justify-center gap-3 mb-12">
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
        <footer className="w-full max-w-6xl border-t border-line pt-5 flex flex-wrap gap-x-6 gap-y-2 justify-between items-center text-xs text-muted">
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
      </section>
    </div>
  );
}

type Cta = { to: string; label: string } | { href: string; label: string } | { onClick: () => void; label: string };

/** A feature section: tall, with a sticky panel. Text on the left, the dot shape on the right (above on mobile). */
function Feature({ id, eyebrow, title, body, cta, children }: { id: SectionId; eyebrow: string; title: string; body: string; cta: Cta; children?: ReactNode }) {
  // the text takes the half the dot shape doesn't (shape side is a shader setting)
  const { shapeSide } = useShaderSettings();
  return (
    <section data-dot-section={id} aria-labelledby={`${id}-title`} className="h-[180dvh]">
      <div className="sticky top-0 h-dvh max-w-6xl mx-auto px-4 flex items-end md:items-center pb-10 md:pb-0">
        <div className={cx('md:w-1/2 max-w-xl', shapeSide === 'left' && 'md:ml-auto')}>
          <p className="m-0 mb-2 text-xs font-semibold tracking-[0.18em] uppercase text-primary">{eyebrow}</p>
          <h2 id={`${id}-title`} className="m-0 mb-4 font-display font-bold text-3xl sm:text-4xl tracking-tight text-ink">
            {title}
          </h2>
          <p className="m-0 mb-6 text-muted leading-relaxed">{body}</p>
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
    <div className="mt-6 grid grid-cols-3 gap-3 max-w-md">
      <Stat label="TVL" value={isLoading ? undefined : formatUsd(tvl)} />
      <Stat label="Volume 24h" value={indexerEnabled ? (volume === undefined ? undefined : formatUsd(volume)) : '—'} />
      <Stat label="Fee APR" value={indexerEnabled ? apr : '—'} />
    </div>
  );
}
