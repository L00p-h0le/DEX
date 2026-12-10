import { Link, useNavigate } from 'react-router';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { ButtonLink } from '../components/ui/ButtonLink';
import { Badge, Skeleton, Stat } from '../components/ui/misc';
import { TokenLogo } from '../components/token/TokenLogo';
import { usePoolStats, type PoolRow } from '../hooks/usePoolStats';
import { useTokenList } from '../hooks/useTokenList';
import { formatBps } from '../utils/amm';
import { formatUsd } from '../utils/format';

const amt = (n: number) => n.toLocaleString('en', { maximumSignificantDigits: 6 });

export function PoolsPage() {
  const { rows, numeraire, isLoading, isEmpty } = usePoolStats();
  const sorted = [...rows].sort((a, b) => (b.tvl ?? 0) - (a.tvl ?? 0));
  const totalTvl = rows.reduce((s, r) => s + (r.tvl ?? 0), 0);

  return (
    <div>
      <PageHeader
        eyebrow="Explore"
        title="Pools"
        description="Every pair the factory has deployed, read live from the chain. Click a pool for its curve and your position."
        actions={
          <ButtonLink to="/liquidity" variant="primary">
            + New position
          </ButtonLink>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        <Stat label="Pools" value={isLoading ? undefined : String(rows.length)} />
        <Stat label={`Total value locked${numeraire ? '' : ' (unpriced)'}`} value={isLoading ? undefined : formatUsd(totalTvl)} />
        <Stat label="Swap fee" value="0.30%" hint="Paid to LPs on every trade" />
      </div>

      <Card accent="orange" elevation="lifted" padded={false} className="overflow-hidden">
        {isLoading ? (
          <div className="p-6 flex flex-col gap-3 pt-8">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : isEmpty || rows.length === 0 ? (
          <div className="p-8 pt-10 text-center">
            <p className="m-0 mb-4 font-bold">No pools yet.</p>
            <ButtonLink to="/liquidity" variant="primary">
              Create the first pool
            </ButtonLink>
          </div>
        ) : (
          <div className="overflow-x-auto pt-3">
            <table className="w-full border-collapse text-sm">
              <caption className="sr-only">Liquidity pools</caption>
              <thead>
                <tr className="text-left text-xs uppercase text-muted border-b-[3px] border-line">
                  <th scope="col" className="px-4 sm:px-6 py-3">Pool</th>
                  <th scope="col" className="px-4 py-3 text-right hidden sm:table-cell">Reserves</th>
                  <th scope="col" className="px-4 py-3 text-right">TVL</th>
                  <th scope="col" className="px-4 py-3 text-right hidden md:table-cell">Your share</th>
                  <th scope="col" className="px-4 sm:px-6 py-3 hidden sm:table-cell"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((row) => (
                  <PoolTableRow key={row.pool.address} row={row} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {numeraire && (
        <p className="mt-3 text-xs text-muted">
          TVL is priced in {numeraire.symbol} from the pools&apos; own mid prices (testnet tokens have no market price).
        </p>
      )}
    </div>
  );
}

function PoolTableRow({ row }: { row: PoolRow }) {
  const navigate = useNavigate();
  const { toParam } = useTokenList();
  const { pool, token0, token1 } = row;
  const href = `/pools/${pool.address}`;
  const a = toParam(token0.address);
  const b = toParam(token1.address);

  return (
    <tr
      onClick={() => navigate(href)}
      className="border-b-2 border-line/15 last:border-b-0 hover:bg-surface-2 cursor-pointer"
    >
      <th scope="row" className="px-4 sm:px-6 py-3 text-left font-normal">
        <Link to={href} onClick={(e) => e.stopPropagation()} className="flex items-center gap-2 no-underline text-ink">
          <span className="flex -space-x-2">
            <TokenLogo symbol={token0.symbol} address={token0.address} />
            <TokenLogo symbol={token1.symbol} address={token1.address} />
          </span>
          <span className="font-display font-bold uppercase whitespace-nowrap">
            {token0.symbol}/{token1.symbol}
          </span>
          {row.pool.lpBalance > 0n && <Badge tone="accent">LP</Badge>}
        </Link>
      </th>
      <td className="px-4 py-3 text-right font-mono tabular whitespace-nowrap hidden sm:table-cell">
        {amt(row.amount0)} {token0.symbol}
        <br />
        {amt(row.amount1)} {token1.symbol}
      </td>
      <td className="px-4 py-3 text-right font-mono tabular font-bold">{formatUsd(row.tvl)}</td>
      <td className="px-4 py-3 text-right font-mono tabular hidden md:table-cell">
        {row.pool.lpBalance > 0n ? formatBps(row.shareBps) : '—'}
      </td>
      <td className="px-4 sm:px-6 py-3 text-right whitespace-nowrap hidden sm:table-cell" onClick={(e) => e.stopPropagation()}>
        <span className="inline-flex gap-2">
          <ButtonLink to={`/swap?in=${a}&out=${b}`} size="sm" variant="ghost">
            Swap
          </ButtonLink>
          <ButtonLink to={`/liquidity?a=${a}&b=${b}`} size="sm" variant="outline">
            Add
          </ButtonLink>
        </span>
      </td>
    </tr>
  );
}
