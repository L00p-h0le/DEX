import { Link } from 'react-router';
import { ArrowRight } from '@phosphor-icons/react';
import { Card } from '../components/ui/Card';
import { PageHeader } from '../components/layout/PageHeader';
import { FaucetClaims } from '../components/faucet/FaucetClaims';

export function FaucetPage() {
  return (
    <div className="max-w-2xl mx-auto">
      <PageHeader
        title="Faucet"
        description="Free test tokens for trying UNIDEX. Each address can claim each token once per hour."
      />

      <Card variant="bezel">
        <FaucetClaims />
      </Card>

      <ol className="mt-8 grid gap-4 sm:grid-cols-3 list-none p-0">
        {[
          ['1', 'Claim tokens', 'Grab USDC, WBTC and WETH here.'],
          ['2', 'Swap', 'Trade them on the Swap page.'],
          ['3', 'Provide liquidity', 'Deposit a pair and earn fees.'],
        ].map(([n, title, body]) => (
          <li key={n} className="rounded-2xl border border-line bg-surface shadow-card p-5">
            <span className="inline-grid size-7 place-items-center rounded-lg bg-primary-soft text-primary font-mono text-xs font-bold mb-3">{n}</span>
            <p className="m-0 mb-1 font-semibold text-ink">{title}</p>
            <p className="m-0 text-sm text-muted">{body}</p>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-center">
        <Link to="/swap?in=USDC&out=WETH" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline no-underline">
          <span>Ready? Swap USDC to WETH</span>
          <ArrowRight size={14} weight="bold" aria-hidden />
        </Link>
      </p>
    </div>
  );
}
