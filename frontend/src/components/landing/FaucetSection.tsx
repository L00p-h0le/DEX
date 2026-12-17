import { Link } from 'react-router';
import { ArrowRight, ArrowUpRight } from '@phosphor-icons/react';
import { FaucetClaims } from '../faucet/FaucetClaims';
import { SectionHeading } from './SectionHeading';
import { scrollPageTo } from './scene';

const STEPS = [
  { n: '1', title: 'Claim tokens', body: 'Grab test USDC, WBTC and WETH. Each token can be claimed once an hour.' },
  { n: '2', title: 'Swap', body: 'Trade them on the swap card at the top of this page, single or multi-hop.' },
  { n: '3', title: 'Provide liquidity', body: 'Deposit a pair, earn the 0.30% fee, withdraw with a permit signature.' },
] as const;

/**
 * "Testnet Faucet" on the swap page: the live claim list (FaucetClaims, shared with the Faucet page)
 * beside the three steps from tokens to trading. Sits between the pools and the call to action.
 */
export function FaucetSection() {
  return (
    <section id="faucet" aria-labelledby="faucet-title" className="max-w-6xl mx-auto px-4 py-20 md:py-28">
      <SectionHeading id="faucet-title" eyebrow="Testnet Faucet" title="Claim test tokens and start trading." />

      <div className="grid gap-5 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 rounded-3xl border border-line bg-surface shadow-card p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 mb-5">
            <p className="m-0 font-mono text-xs tracking-[0.04em] text-primary">Free test tokens</p>
            <p className="m-0 text-[13px] text-muted">No monetary value · one claim per token per hour</p>
          </div>
          <FaucetClaims />
        </div>

        <div className="lg:col-span-5 flex flex-col gap-3">
          <ol className="m-0 p-0 list-none flex flex-col gap-3">
            {STEPS.map((s) => (
              <li key={s.n} className="flex gap-4 rounded-2xl border border-line bg-surface shadow-card p-5">
                <span className="inline-grid size-8 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary font-mono text-xs font-bold">{s.n}</span>
                <div className="min-w-0">
                  <p className="m-0 mb-1 font-display font-semibold text-ink">{s.title}</p>
                  <p className="m-0 text-sm leading-relaxed text-muted">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-1 pt-2 text-[13px]">
            <button type="button" onClick={() => scrollPageTo(0)} className="inline-flex items-center gap-1.5 p-0 bg-transparent border-0 cursor-pointer font-semibold text-primary hover:underline">
              Swap now
              <ArrowRight size={14} weight="bold" aria-hidden />
            </button>
            <Link to="/faucet" className="inline-flex items-center gap-1.5 font-semibold text-primary no-underline hover:underline">
              Open the faucet page
              <ArrowUpRight size={14} weight="bold" aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
