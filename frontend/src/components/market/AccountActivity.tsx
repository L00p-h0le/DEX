import { Link } from 'react-router';
import { ArrowUpRight } from '@phosphor-icons/react';
import type { PoolRow } from '../../hooks/usePoolStats';
import { useAccountActivity, useChainNow, useIndexerStatus } from '../../hooks/useIndexer';
import { formatAmount } from '../../utils/format';
import { ago } from '../charts/chartUtils';
import { Badge, Skeleton } from '../ui/misc';

/** The connected account's swaps and liquidity changes, newest first (from the indexer). */
export function AccountActivity({ account, rows, explorer }: { account: string; rows: readonly PoolRow[]; explorer?: string }) {
  const status = useIndexerStatus();
  const now = useChainNow();
  const { data, isLoading } = useAccountActivity(account);
  const byPair = new Map(rows.map((r) => [r.pool.address.toLowerCase(), r]));

  if (status.isError || status.data === false) return <p className="m-0 text-sm text-muted">Indexer offline: history unavailable.</p>;
  if (isLoading || now === undefined) return <Skeleton className="h-32 w-full" />;
  if (!data?.length) return <p className="m-0 text-sm text-muted">No activity yet. Your swaps and liquidity changes will show up here.</p>;

  return (
    <ol className="m-0 p-0 list-none divide-y divide-line/60">
      {data.map((a) => {
        const r = byPair.get(a.pair.toLowerCase());
        if (!r) return null;
        const { token0: t0, token1: t1 } = r;
        let badge: { tone: 'accent' | 'success' | 'warning'; text: string };
        let text: string;
        if (a.type === 'swap') {
          const sell0 = BigInt(a.amount0In) > 0n;
          const [tin, tout] = sell0 ? [t0, t1] : [t1, t0];
          const ain = sell0 ? BigInt(a.amount0In) : BigInt(a.amount1In);
          const aout = sell0 ? BigInt(a.amount1Out) : BigInt(a.amount0Out);
          badge = { tone: 'accent', text: 'Swap' };
          text = `${formatAmount(ain, tin.decimals)} ${tin.symbol} → ${formatAmount(aout, tout.decimals)} ${tout.symbol}`;
        } else {
          badge = a.kind === 'add' ? { tone: 'success', text: 'Add' } : { tone: 'warning', text: 'Remove' };
          text = `${formatAmount(BigInt(a.amount0), t0.decimals)} ${t0.symbol} + ${formatAmount(BigInt(a.amount1), t1.decimals)} ${t1.symbol}`;
        }
        return (
          <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm">
            <Badge tone={badge.tone} className="w-16 justify-center">
              {badge.text}
            </Badge>
            <span className="font-mono tabular text-ink">{text}</span>
            <Link to={`/pools/${r.pool.address}`} className="text-xs font-semibold text-muted hover:text-primary no-underline transition-colors">
              {t0.symbol}/{t1.symbol}
            </Link>
            <span className="ml-auto flex items-center gap-3 font-mono text-xs text-muted">
              {ago(Number(a.timestamp), now)}
              {explorer && (
                <a
                  href={`${explorer}/tx/${a.txHash}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-0.5 text-primary hover:underline"
                >
                  tx
                  <ArrowUpRight size={12} aria-hidden />
                </a>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
