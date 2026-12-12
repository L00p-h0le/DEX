import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router';
import { Plus } from '@phosphor-icons/react';
import { ChainUnavailable } from '../components/ChainUnavailable';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { ButtonLink } from '../components/ui/ButtonLink';
import { Badge, Skeleton, Stat } from '../components/ui/misc';
import { TokenLogo } from '../components/token/TokenLogo';
import { usePoolStats, type PoolRow } from '../hooks/usePoolStats';
import { useTokenList } from '../hooks/useTokenList';
import { formatBps } from '../utils/amm';
import { formatUsd } from '../utils/format';
import { toFloat } from '../utils/routing';
import { indexerEnabled, useCandles, useChainNow } from '../hooks/useIndexer';

/** 24h traded value per pool (numeraire units) from the indexer's hourly candles. */
function useVolume24h(rows: PoolRow[]) {
  const now = useChainNow();
  const since = now !== undefined ? Math.floor((now - 86_400) / 3600) * 3600 : undefined;
  const { data } = useCandles(useMemo(() => rows.map((r) => r.pool.address), [rows]), since);
  return useMemo(() => {
    if (!data) return undefined;
    const out = new Map<string, number>();
    for (const r of rows) {
      const v0 = data
        .filter((c) => c.pair === r.pool.address.toLowerCase())
        .reduce((s, c) => s + toFloat(BigInt(c.volume0), r.token0.decimals), 0);
      out.set(r.pool.address, r.price0 !== undefined ? v0 * r.price0 : NaN);
    }
    return out;
  }, [data, rows]);
}

const amt = (n: number) => n.toLocaleString('en', { maximumSignificantDigits: 6 });

export function PoolsPage() {
  const { rows, numeraire, isLoading, isEmpty, error, retry } = usePoolStats();
  const volumes = useVolume24h(rows);
  const totalVolume = volumes ? [...volumes.values()].reduce((s, v) => s + (Number.isFinite(v) ? v : 0), 0) : undefined;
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
            <Plus size={15} weight="bold" aria-hidden />
            New position
          </ButtonLink>
        }
      />

      {error ? (
        <ChainUnavailable onRetry={retry} />
      ) : (
      <>
      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        <Stat label="Pools" value={isLoading ? undefined : String(rows.length)} />
        <Stat label={`Total value locked${numeraire ? '' : ' (unpriced)'}`} value={isLoading ? undefined : formatUsd(totalTvl)} />
        {indexerEnabled ? (
          <Stat label="Volume (24h)" value={isLoading || !volumes ? undefined : formatUsd(totalVolume)} hint="0.30% of it is paid to LPs" />
        ) : (
          <Stat label="Swap fee" value="0.30%" hint="Paid to LPs on every trade" />
        )}
      </div>

      <Card variant="default" padded={false} className="overflow-hidden">
        {isLoading ? (
          <div className="p-6 flex flex-col gap-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : isEmpty || rows.length === 0 ? (
          <div className="p-10 text-center">
            <p className="m-0 mb-4 font-semibold text-ink">No pools yet.</p>
            <ButtonLink to="/liquidity" variant="primary">
              Create the first pool
            </ButtonLink>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <caption className="sr-only">Liquidity pools</caption>
              <thead>
                <tr className="text-left text-xs font-medium text-muted border-b border-line bg-surface-2/40">
                  <th scope="col" className="px-4 sm:px-6 py-3.5 font-medium">Pool</th>
                  <th scope="col" className="px-4 py-3.5 text-right font-medium hidden sm:table-cell">Reserves</th>
                  <th scope="col" className="px-4 py-3.5 text-right font-medium">TVL</th>
                  {indexerEnabled && <th scope="col" className="px-4 py-3.5 text-right font-medium hidden lg:table-cell">Volume 24h</th>}
                  {indexerEnabled && (
                    <th scope="col" className="px-4 py-3.5 text-right font-medium hidden lg:table-cell" title="24h fees annualised over TVL">
                      Fee APR
                    </th>
                  )}
                  <th scope="col" className="px-4 py-3.5 text-right font-medium hidden md:table-cell">Your share</th>
                  <th scope="col" className="px-4 sm:px-6 py-3.5 hidden sm:table-cell"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((row) => (
                  <PoolTableRow key={row.pool.address} row={row} volume24h={volumes?.get(row.pool.address)} />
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
      </>
      )}
    </div>
  );
}

function PoolTableRow({ row, volume24h }: { row: PoolRow; volume24h?: number }) {
  const apr = volume24h !== undefined && row.tvl ? (volume24h * 0.003 * 365) / row.tvl : undefined;
  const navigate = useNavigate();
  const { toParam } = useTokenList();
  const { pool, token0, token1 } = row;
  const href = `/pools/${pool.address}`;
  const a = toParam(token0.address);
  const b = toParam(token1.address);

  return (
    <tr
      onClick={() => navigate(href)}
      className="border-b border-line/60 last:border-b-0 hover:bg-surface-2/60 transition-colors cursor-pointer"
    >
      <th scope="row" className="px-4 sm:px-6 py-3.5 text-left font-normal">
        <Link to={href} onClick={(e) => e.stopPropagation()} className="flex items-center gap-2.5 no-underline text-ink">
          <span className="flex -space-x-2">
            <TokenLogo symbol={token0.symbol} address={token0.address} />
            <TokenLogo symbol={token1.symbol} address={token1.address} />
          </span>
          <span className="font-display font-semibold whitespace-nowrap">
            {token0.symbol}/{token1.symbol}
          </span>
          {row.pool.lpBalance > 0n && <Badge tone="accent">LP</Badge>}
        </Link>
      </th>
      <td className="px-4 py-3.5 text-right font-mono tabular text-xs text-muted whitespace-nowrap hidden sm:table-cell">
        {amt(row.amount0)} {token0.symbol}
        <br />
        {amt(row.amount1)} {token1.symbol}
      </td>
      <td className="px-4 py-3.5 text-right font-mono tabular font-semibold text-ink">{formatUsd(row.tvl)}</td>
      {indexerEnabled && <td className="px-4 py-3 text-right font-mono tabular hidden lg:table-cell">{formatUsd(volume24h)}</td>}
      {indexerEnabled && (
        <td className="px-4 py-3 text-right font-mono tabular hidden lg:table-cell">
          {apr !== undefined && Number.isFinite(apr) ? `${(apr * 100).toFixed(1)}%` : '—'}
        </td>
      )}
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
