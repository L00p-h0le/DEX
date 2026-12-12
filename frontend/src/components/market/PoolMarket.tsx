import { useMemo, useState } from 'react';
import { ArrowsLeftRight } from '@phosphor-icons/react';
import { useDeployment } from '../../hooks/useDeployment';
import { useCandles, useChainNow, useIndexerStatus, usePriceHistory, useRecentSwaps } from '../../hooks/useIndexer';
import type { PoolRow } from '../../hooks/usePoolStats';
import { toFloat } from '../../utils/routing';
import { twap, type PricePoint } from '../../utils/twap';
import { formatUsd } from '../../utils/format';
import { PriceChart } from '../charts/PriceChart';
import { VolumeChart, type VolumeBar } from '../charts/VolumeChart';
import { formatPrice, formatTime } from '../charts/chartUtils';
import { Card } from '../ui/Card';
import { SegmentedControl, Skeleton, Stat } from '../ui/misc';
import { RecentTrades } from './RecentTrades';
import { OraclePanel } from './OraclePanel';

type Range = '24h' | '7d' | '30d';
const RANGES: Record<Range, { seconds: number; twap: number; twapLabel: string }> = {
  '24h': { seconds: 86_400, twap: 3_600, twapLabel: '1h TWAP' },
  '7d': { seconds: 7 * 86_400, twap: 86_400, twapLabel: '24h TWAP' },
  '30d': { seconds: 30 * 86_400, twap: 86_400, twapLabel: '24h TWAP' },
};
const HOUR = 3600;

/** Indexer-backed market data for one pool: price + TWAP, volume, trades, and the on-chain oracle. */
export function PoolMarket({ row }: { row: PoolRow }) {
  const { deployment } = useDeployment();
  const status = useIndexerStatus();
  const now = useChainNow();
  const [range, setRange] = useState<Range>('24h');
  const { pool, token0, token1 } = row;

  // Show the volatile token priced in the numeraire (e.g. WETH in USDC), not 0.00033 WETH per USDC
  const [flip, setFlip] = useState(false);
  const defaultInvert = token0.symbol === 'USDC' || (row.price0 !== undefined && row.price1 !== undefined && row.price0 < row.price1);
  const invert = defaultInvert !== flip;
  const [base, quote] = invert ? [token1, token0] : [token0, token1];

  const cfg = RANGES[range];
  const from = now !== undefined ? now - cfg.seconds : undefined;
  // fetch an extra TWAP window before `from` so the rolling average is defined from the left edge
  const history = usePriceHistory(pool.address, from !== undefined ? from - cfg.twap : undefined);
  const candles = useCandles([pool.address], from !== undefined ? Math.floor(from / HOUR) * HOUR : undefined);
  const swaps = useRecentSwaps(pool.address, 12);
  const since24 = now !== undefined ? now - 86_400 : undefined;
  const history24 = usePriceHistory(pool.address, since24);

  const points = useMemo<PricePoint[]>(
    () => (history.data ?? []).map((p) => ({ t: p.t, p: invert ? 1 / p.p : p.p })).filter((p) => Number.isFinite(p.p)),
    [history.data, invert],
  );
  const twap24 = useMemo(() => {
    if (!history24.data || now === undefined || since24 === undefined) return undefined;
    const pts = history24.data.map((p) => ({ t: p.t, p: invert ? 1 / p.p : p.p }));
    return twap(pts, since24, now);
  }, [history24.data, invert, now, since24]);

  const bars = useMemo<VolumeBar[]>(
    () =>
      (candles.data ?? []).map((c) => {
        const v0 = toFloat(BigInt(c.volume0), token0.decimals);
        return { t: Number(c.bucket), value: row.price0 !== undefined ? v0 * row.price0 : v0, trades: c.swapCount };
      }),
    [candles.data, token0.decimals, row.price0],
  );
  const volume = bars.reduce((s, b) => s + b.value, 0);
  const trades = bars.reduce((s, b) => s + b.trades, 0);
  const fees = volume * 0.003;
  const apr = row.tvl ? (fees / row.tvl) * (365 * 86_400) / cfg.seconds : undefined;
  const fmtValue = row.price0 !== undefined ? formatUsd : (n: number) => `${formatPrice(n)} ${token0.symbol}`;

  const oracle =
    deployment?.oracle &&
    [deployment.oracle.tokenA, deployment.oracle.tokenB].every((t) => [token0.address, token1.address].some((x) => x.toLowerCase() === t.toLowerCase()))
      ? deployment.oracle.address
      : undefined;

  if (status.isError || status.data === false) {
    return (
      <Card variant="subtle">
        <p className="m-0 text-sm font-medium text-muted">Indexer offline: charts and trade history are unavailable. On-chain stats above are live.</p>
      </Card>
    );
  }
  if (now === undefined || from === undefined) return <Skeleton className="h-72 w-full" />;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <Stat label={`Volume (${range})`} value={candles.data ? fmtValue(volume) : undefined} />
        <Stat label={`Fees to LPs (${range})`} value={candles.data ? fmtValue(fees) : undefined} />
        <Stat label="Fee APR" value={candles.data ? (apr !== undefined ? `${(apr * 100).toFixed(1)}%` : '—') : undefined} hint={`annualised from ${range}`} />
        <Stat label={`Trades (${range})`} value={candles.data ? String(trades) : undefined} />
      </div>

      <Card variant="default">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="m-0 text-lg font-semibold flex items-center gap-2">
            <span>{base.symbol} price</span>
            <button
              type="button"
              onClick={() => setFlip((f) => !f)}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline cursor-pointer"
              title="Flip base/quote"
            >
              <span>in {quote.symbol}</span>
              <ArrowsLeftRight size={13} aria-hidden />
            </button>
          </h2>
          <SegmentedControl
            label="Time range"
            value={range}
            onChange={setRange}
            segments={(Object.keys(RANGES) as Range[]).map((r) => ({ value: r, label: r.toUpperCase() }))}
          />
        </div>
        {history.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          <PriceChart points={points} from={from} to={now} twapWindow={cfg.twap} twapLabel={cfg.twapLabel} unit={`${quote.symbol} per ${base.symbol}`} />
        )}

        <h3 className="m-0 mt-6 mb-2 text-xs font-semibold text-muted">Hourly volume</h3>
        {candles.isLoading ? <Skeleton className="h-32 w-full" /> : <VolumeChart bars={bars} from={from} to={now} bucket={HOUR} formatValue={fmtValue} />}

        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-medium text-muted hover:text-ink transition-colors">Data table</summary>
          <div className="overflow-x-auto max-h-64 mt-2">
            <table className="w-full border-collapse font-mono text-xs">
              <thead>
                <tr className="text-left text-muted border-b border-line">
                  <th scope="col" className="py-2 pr-3 font-medium">Hour</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Open</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Close</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Volume</th>
                  <th scope="col" className="py-2 text-right font-medium">Trades</th>
                </tr>
              </thead>
              <tbody>
                {[...(candles.data ?? [])].reverse().map((c) => (
                  <tr key={c.bucket} className="border-b border-line/50 last:border-b-0">
                    <td className="py-1.5 pr-3 whitespace-nowrap">{formatTime(Number(c.bucket))}</td>
                    <td className="py-1.5 pr-3 text-right">{formatPrice(invert ? 1 / c.open : c.open)}</td>
                    <td className="py-1.5 pr-3 text-right">{formatPrice(invert ? 1 / c.close : c.close)}</td>
                    <td className="py-1.5 pr-3 text-right">{fmtValue(bars.find((b) => b.t === Number(c.bucket))?.value ?? 0)}</td>
                    <td className="py-1.5 text-right">{c.swapCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </Card>

      <div className={oracle ? 'grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] items-start' : ''}>
        <Card variant="default">
          <h2 className="m-0 mb-3 text-lg font-semibold">Recent trades</h2>
          {swaps.isLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <RecentTrades swaps={swaps.data ?? []} token0={token0} token1={token1} now={now} explorer={deployment?.explorer} />
          )}
        </Card>
        {oracle && (
          <Card variant="default">
            <h2 className="m-0 mb-3 text-lg font-semibold">TWAP oracle</h2>
            <OraclePanel
              oracle={oracle}
              token0={token0}
              token1={token1}
              invert={invert}
              now={now}
              spot={points.at(-1)?.p}
              indexerTwap24h={twap24}
            />
          </Card>
        )}
      </div>
    </div>
  );
}
