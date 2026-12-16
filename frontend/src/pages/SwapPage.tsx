import { lazy, Suspense, useCallback, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router';
import { useReducedMotion } from 'motion/react';
import { SwapCard } from '../components/swap/SwapCard';
import { ButtonLink } from '../components/ui/ButtonLink';
import { scrollPageTo } from '../components/landing/scene';
import { tunerEnabled } from '../components/landing/settings';
import { FeatureBento } from '../components/landing/FeatureBento';
import { PoolsSection } from '../components/landing/PoolsSection';
import { FooterCta } from '../components/landing/FooterCta';
import { SectionHeading } from '../components/landing/SectionHeading';
import { SiteFooter } from '../components/landing/SiteFooter';

// the dot field (WebGL engine, artwork sampling) loads after the page, so the hero card is usable first
const DotBackdrop = lazy(() => import('../components/landing/DotBackdrop'));
// the settings panels are for the site owner only (dev, or ?tune): never in visitors' bundles' critical path
const Tuners = lazy(() => import('../components/landing/Tuners'));

/** Starts the page's GSAP motion (its own lazy chunk) on `ref`'s element; undoes it on unmount. */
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
 * The swap page, and the site's front page. The swap card sits in front of a fixed dot field (two
 * hands reaching for it), which scrolls away with the hero. Below: the protocol's capabilities as a
 * bento grid, the liquidity markets with a fee-yield modeler, a call to action, and the site footer.
 */
export function SwapPage() {
  const reducedMotion = !!useReducedMotion();
  const [, setParams] = useSearchParams();
  const rootRef = useRef<HTMLDivElement>(null);
  useStory(rootRef);
  const tryMultiHop = useCallback(() => {
    setParams({ in: 'USDC', out: 'WBTC' }, { replace: true });
    toTop();
  }, [setParams]);

  return (
    <div ref={rootRef} className="relative">
      <Suspense fallback={null}>
        <DotBackdrop reducedMotion={reducedMotion} />
        {tunerEnabled && <Tuners />}
      </Suspense>

      {/* Hero: the swap card sits in the gap between the hands. The title, card and buttons stay
          hidden until the story reveals them (a CSS failsafe shows them if it never does). */}
      <section aria-labelledby="hero-title" className="min-h-[calc(100dvh-4rem)] flex flex-col items-center justify-center px-4 py-10">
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

      <section id="features" aria-labelledby="features-title" className="max-w-6xl mx-auto px-4 pt-20 md:pt-28">
        <SectionHeading id="features-title" eyebrow="Protocol Capabilities" title="Built from the curve up." />
        <FeatureBento onTryMultiHop={tryMultiHop} />
      </section>

      <PoolsSection />

      <div className="max-w-[96rem] mx-auto px-4 md:px-8 pb-16 md:pb-24">
        <FooterCta titleId="cta-title" onOpenSwap={toTop} />
      </div>

      <SiteFooter />
    </div>
  );
}
