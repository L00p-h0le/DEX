import { useState, type ReactNode } from 'react';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { ButtonLink } from '../components/ui/ButtonLink';
import { SegmentedControl, Skeleton } from '../components/ui/misc';
import { TradeSimulator } from '../components/TradeSimulator';
import { usePoolStats } from '../hooks/usePoolStats';
import { sanitizeAmountInput } from '../utils/format';

const SANDBOX = 'sandbox';

export function LearnAmmPage() {
  const { rows, isLoading } = usePoolStats();
  const [selected, setSelected] = useState<string>();
  const [sx, setSx] = useState('1000');
  const [sy, setSy] = useState('1000');

  // default to the deepest live pool; fall back to the sandbox when there are none
  const fallback = rows.length ? [...rows].sort((a, b) => (b.tvl ?? 0) - (a.tvl ?? 0))[0].pool.address : SANDBOX;
  const choice = selected ?? fallback;
  const row = rows.find((r) => r.pool.address === choice);

  const sandboxX = Number(sx) || 0;
  const sandboxY = Number(sy) || 0;

  return (
    <div>
      <PageHeader
        eyebrow="Learn"
        title="x · y = k"
        description="How a constant-product AMM prices a trade, on real pools. Nothing here sends a transaction."
      />

      <div className="grid gap-4 md:grid-cols-3 mb-6">
        <Explainer n="1" title="The invariant">
          A pool holds x of one token and y of the other. Trades must keep x·y at least k, so the pool always sits on the curve.
        </Explainer>
        <Explainer n="2" title="Price = slope">
          The spot price is the curve&apos;s slope, y/x. Buying pushes you along the curve, so each unit costs more than the last.
        </Explainer>
        <Explainer n="3" title="Depth matters">
          Price impact depends on your trade <em>relative to the pool</em>: 1% of a pool moves the price about 1%, whatever its size.
        </Explainer>
      </div>

      <Card accent="violet" elevation="lifted">
        <div className="flex flex-wrap items-end gap-4 mb-5 min-w-0">
          {isLoading ? (
            <Skeleton className="h-10 w-80" />
          ) : (
            <div className="max-w-full overflow-x-auto">
            <SegmentedControl
              label="Pool to simulate"
              value={choice}
              onChange={setSelected}
              segments={[
                ...rows.map((r) => ({ value: r.pool.address as string, label: `${r.token0.symbol}/${r.token1.symbol}` })),
                { value: SANDBOX, label: 'Sandbox' },
              ]}
            />
            </div>
          )}
          {choice === SANDBOX && (
            <div className="flex gap-3">
              <ReserveInput label="x reserve" value={sx} onChange={setSx} />
              <ReserveInput label="y reserve" value={sy} onChange={setSy} />
            </div>
          )}
        </div>

        {row ? (
          <TradeSimulator key={row.pool.address} reserve0={row.amount0} reserve1={row.amount1} symbol0={row.token0.symbol} symbol1={row.token1.symbol} />
        ) : choice === SANDBOX && sandboxX > 0 && sandboxY > 0 ? (
          <TradeSimulator reserve0={sandboxX} reserve1={sandboxY} symbol0="X" symbol1="Y" />
        ) : (
          <p className="m-0 font-bold">Enter positive reserves.</p>
        )}
      </Card>

      <Card elevation="flat" className="mt-6 bg-surface-2">
        <h2 className="m-0 mb-2 text-lg uppercase">What the curve doesn&apos;t show</h2>
        <ul className="m-0 pl-5 flex flex-col gap-1 text-sm">
          <li>
            <strong>Fees grow k.</strong> 0.3% of every input stays in the pool, so after a trade the pool sits slightly <em>above</em> the old curve.
            That growth is the LPs&apos; income.
          </li>
          <li>
            <strong>Arbitrage pulls the price back.</strong> After a big trade the pool is cheaper than other markets, and arbitrageurs trade it back,
            which is why LPs face impermanent loss.
          </li>
          <li>
            <strong>Multi-hop compounds impact.</strong> USDC → WETH → WBTC pays the fee twice but can still beat a shallow direct pool. The swap page
            compares every route.
          </li>
        </ul>
        <div className="mt-4 flex gap-2">
          <ButtonLink to="/swap" variant="primary" size="sm">
            Try a swap
          </ButtonLink>
          <ButtonLink to="/pools" variant="outline" size="sm">
            Browse pools
          </ButtonLink>
        </div>
      </Card>
    </div>
  );
}

function Explainer({ n, title, children }: { n: string; title: string; children: ReactNode }) {
  return (
    <div className="neo-border bg-surface p-4">
      <p className="m-0 font-display font-black text-2xl">{n}</p>
      <h2 className="m-0 mb-1 text-base uppercase">{title}</h2>
      <p className="m-0 text-sm text-muted">{children}</p>
    </div>
  );
}

function ReserveInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex flex-col text-xs font-bold uppercase text-muted">
      {label}
      <input
        inputMode="decimal"
        value={value}
        onChange={(e) => {
          const v = sanitizeAmountInput(e.target.value);
          if (v !== null) onChange(v);
        }}
        className="mt-1 w-28 neo-border bg-surface px-2 py-1.5 font-mono text-sm text-ink focus:outline-none"
      />
    </label>
  );
}
