import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight } from '@phosphor-icons/react';
import { cx } from '../../utils/cx';

const pill =
  'inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 font-display font-semibold text-base tracking-tight no-underline whitespace-nowrap transition-all duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.98]';

/**
 * The footer's call to action: a dark rounded card with a full-bleed background, an eyebrow,
 * a large headline, a line of copy and two buttons. The card is dark in both themes.
 *
 * `background` fills the card behind everything (a shader canvas, an image, a video). A scrim
 * sits between it and the text so the copy stays readable whatever it shows; without one, a
 * wine gradient stands in. `data-part` marks what the scroll story animates.
 */
export function FooterCta({ titleId, onOpenSwap, background }: { titleId: string; onOpenSwap: () => void; background?: ReactNode }) {
  return (
    <div data-part="card" className="relative isolate overflow-hidden rounded-[1.75rem] md:rounded-[2.25rem] bg-[#3a1427] text-white shadow-elevated">
      {/* background: the shader goes here */}
      <div data-footer-bg aria-hidden className="absolute inset-0 -z-20">
        {background ?? (
          <div className="h-full w-full bg-[radial-gradient(ellipse_at_80%_10%,#bd1f6e_0%,transparent_55%),radial-gradient(ellipse_at_95%_95%,#eb4798_0%,transparent_50%),linear-gradient(120deg,#2a0c1b_0%,#5e1638_55%,#8a2457_100%)]" />
        )}
      </div>
      {/* scrim: deepest behind the copy, letting the background show on the right */}
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-[#2a0c1b]/90 via-[#2a0c1b]/60 to-[#2a0c1b]/10" />

      <div className="px-6 py-10 sm:px-10 md:px-16 md:py-16 [@media(max-height:760px)]:md:py-10 max-w-3xl">
        <p data-part="index" className="m-0 mb-5 font-mono text-xs sm:text-sm tracking-[0.04em] text-[#faa9d2]">
          Open Protocol · Sepolia Testnet
        </p>
        <h2
          id={titleId}
          data-part="title"
          className="m-0 mb-6 font-display font-bold text-[clamp(2.2rem,min(4.6vw,8dvh),4.25rem)] leading-[0.95] tracking-[-0.05em] text-white"
        >
          Ready to swap on open curve math?
        </h2>
        <p data-part="desc" className="m-0 mb-8 md:mb-10 [@media(max-height:760px)]:md:mb-7 max-w-[36rem] font-sans text-base md:text-xl [@media(max-height:760px)]:md:text-lg leading-relaxed text-white/80">
          Claim free test tokens from the faucet, route multi-hop trades across live pools, or read the full contract suite on GitHub.
        </p>
        <div data-part="cta" className="flex flex-wrap gap-3">
          <button type="button" onClick={onOpenSwap} className={cx(pill, 'cursor-pointer border border-transparent bg-white text-[#2a0c1b] hover:bg-white/90 shadow-soft')}>
            Open Swap App
            <ArrowUpRight size={17} weight="bold" aria-hidden />
          </button>
          <Link to="/faucet" className={cx(pill, 'border border-white/25 bg-white/10 text-white backdrop-blur-md hover:bg-white/20 hover:border-white/40')}>
            Get Test Tokens
          </Link>
        </div>
      </div>
    </div>
  );
}
