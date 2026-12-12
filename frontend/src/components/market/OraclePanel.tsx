import { useConnection, useReadContracts } from 'wagmi';
import type { Address } from 'viem';
import { ORACLE_ABI } from '../../constants/abi';
import type { Token } from '../../config/deployments';
import { useTx } from '../../hooks/useTx';
import { Button } from '../ui/Button';
import { Row } from '../ui/misc';
import { ago, formatPrice, formatTime } from '../charts/chartUtils';

const Q112 = 2 ** 112;

/**
 * The deployed DexOracle: a fixed-window (24h) TWAP stored on-chain. It only moves when someone
 * calls update() after a full period, so it deliberately lags the spot price: that lag is what
 * makes it expensive to manipulate.
 */
export function OraclePanel({
  oracle,
  token0,
  token1,
  invert,
  now,
  spot,
  indexerTwap24h,
}: {
  oracle: Address;
  token0: Token;
  token1: Token;
  /** show token0 per token1 (same orientation as the chart) */
  invert: boolean;
  now: number;
  spot?: number;
  indexerTwap24h?: number;
}) {
  const { address: account } = useConnection();
  const tx = useTx();
  const { data } = useReadContracts({
    allowFailure: false,
    contracts: [
      { address: oracle, abi: ORACLE_ABI, functionName: 'token0' },
      { address: oracle, abi: ORACLE_ABI, functionName: 'price0Average' },
      { address: oracle, abi: ORACLE_ABI, functionName: 'price1Average' },
      { address: oracle, abi: ORACLE_ABI, functionName: 'blockTimestampLast' },
      { address: oracle, abi: ORACLE_ABI, functionName: 'PERIOD' },
    ],
  });
  if (!data) return null;
  const [oracleToken0, avg0, avg1, last, period] = data;
  const aligned = oracleToken0.toLowerCase() === token0.address.toLowerCase();

  // UQ112x112 raw ratio → human units: avg/2^112 × 10^(dIn − dOut)
  const human0 = (Number(aligned ? avg0 : avg1) / Q112) * 10 ** (token0.decimals - token1.decimals); // token1 per token0
  const human1 = (Number(aligned ? avg1 : avg0) / Q112) * 10 ** (token1.decimals - token0.decimals); // token0 per token1
  const value = invert ? human1 : human0;
  const [base, quote] = invert ? [token1, token0] : [token0, token1];
  const hasValue = avg0 > 0n;
  const nextAt = last + Number(period);
  const due = now >= nextAt;

  const update = () =>
    tx.run('Update TWAP oracle', () => tx.writeContractAsync({ address: oracle, abi: ORACLE_ABI, functionName: 'update' }));

  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-sm text-muted leading-relaxed">
        <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-surface-2 text-ink">DexOracle</code> stores the average price over each completed {Number(period) / 3600}h window, from the pair&apos;s
        cumulative-price accumulators. Anyone can call <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-surface-2 text-ink">update()</code> once a window has passed.
      </p>
      <dl className="m-0 rounded-xl border border-line bg-surface-2/40 px-4 py-2">
        <Row label="Oracle TWAP">
          {hasValue ? `1 ${base.symbol} = ${formatPrice(value)} ${quote.symbol}` : 'Not updated yet'}
        </Row>
        {indexerTwap24h !== undefined && <Row label="Last 24h TWAP (indexer)">{formatPrice(indexerTwap24h)}</Row>}
        {spot !== undefined && <Row label="Spot now">{formatPrice(spot)}</Row>}
        <Row label="Window ended">{last ? `${formatTime(last)} (${ago(last, now)})` : '—'}</Row>
        <Row label="Next update">{due ? 'Available now' : `in ${ago(now, nextAt).replace(' ago', '')}`}</Row>
      </dl>
      {due && account && (
        <Button variant="outline" size="sm" loading={tx.isBusy} onClick={update}>
          Update oracle
        </Button>
      )}
    </div>
  );
}
