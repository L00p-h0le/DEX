import { Link } from 'react-router';
import { useConnection } from 'wagmi';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { ButtonLink } from '../components/ui/ButtonLink';
import { Row, Skeleton, Stat } from '../components/ui/misc';
import { TokenLogo } from '../components/token/TokenLogo';
import { WalletButton } from '../components/wallet/WalletButton';
import { usePoolStats, type PoolRow } from '../hooks/usePoolStats';
import { useTokenList } from '../hooks/useTokenList';
import { formatBps } from '../utils/amm';
import { formatAmount, formatUsd } from '../utils/format';
import { AccountActivity } from '../components/market/AccountActivity';
import { indexerEnabled } from '../hooks/useIndexer';
import { useDeployment } from '../hooks/useDeployment';

export function PositionsPage() {
  const { address: account } = useConnection();
  const { rows, isLoading } = usePoolStats();
  const { deployment } = useDeployment();
  const positions = rows.filter((r) => r.pool.lpBalance > 0n).sort((a, b) => (b.positionValue ?? 0) - (a.positionValue ?? 0));
  const total = positions.reduce((s, r) => s + (r.positionValue ?? 0), 0);

  return (
    <div>
      <PageHeader
        eyebrow="Portfolio"
        title="Positions"
        description="Your liquidity across every pool: what your LP tokens are worth in the underlying tokens right now."
        actions={
          account && (
            <ButtonLink to="/liquidity" variant="primary">
              + New position
            </ButtonLink>
          )
        }
      />

      {!account ? (
        <Card accent="violet" elevation="lifted" className="max-w-lg">
          <p className="m-0 mb-4 font-bold">Connect a wallet to see your liquidity positions.</p>
          <WalletButton />
        </Card>
      ) : isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : positions.length === 0 ? (
        <Card accent="violet" elevation="lifted" className="max-w-lg">
          <p className="m-0 mb-2 font-bold">No positions yet.</p>
          <p className="m-0 mb-4 text-sm text-muted">
            Deposit both tokens of a pair to earn 0.3% of every trade routed through it.{' '}
            <Link to="/faucet" className="underline font-bold text-ink">
              Need test tokens?
            </Link>
          </p>
          <ButtonLink to="/pools" variant="primary">
            Browse pools
          </ButtonLink>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 mb-6 max-w-xl">
            <Stat label="Total value" value={formatUsd(total)} />
            <Stat label="Positions" value={String(positions.length)} />
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            {positions.map((row) => (
              <PositionCard key={row.pool.address} row={row} />
            ))}
          </div>
        </>
      )}

      {account && indexerEnabled && (
        <Card elevation="raised" className="mt-8">
          <h2 className="m-0 mb-3 text-lg uppercase">Your activity</h2>
          <AccountActivity account={account} rows={rows} explorer={deployment?.explorer} />
        </Card>
      )}
    </div>
  );
}

function PositionCard({ row }: { row: PoolRow }) {
  const { toParam } = useTokenList();
  const { pool, token0, token1 } = row;
  const a = toParam(token0.address);
  const b = toParam(token1.address);
  const shareNum = Number(row.shareBps) / 100;

  return (
    <Card accent="violet" elevation="raised" className="flex flex-col gap-3">
      <Link to={`/pools/${pool.address}`} className="flex items-center gap-2 no-underline text-ink hover:underline">
        <span className="flex -space-x-2">
          <TokenLogo symbol={token0.symbol} address={token0.address} />
          <TokenLogo symbol={token1.symbol} address={token1.address} />
        </span>
        <h2 className="m-0 text-lg uppercase">
          {token0.symbol}/{token1.symbol}
        </h2>
        <span className="ml-auto font-display font-black text-xl tabular">{formatUsd(row.positionValue)}</span>
      </Link>

      {/* share of pool as a single bar: one quantity, so no legend */}
      <div>
        <div className="flex justify-between text-xs font-bold uppercase text-muted mb-1">
          <span>Pool share</span>
          <span className="font-mono text-ink">{formatBps(row.shareBps)}</span>
        </div>
        <div className="h-3 border-2 border-line bg-surface-2" role="presentation">
          <div className="h-full bg-violet" style={{ width: `${Math.min(100, Math.max(shareNum, 0.5))}%` }} />
        </div>
      </div>

      <dl className="m-0">
        <Row label={`Pooled ${token0.symbol}`}>{formatAmount(row.owned0, token0.decimals)}</Row>
        <Row label={`Pooled ${token1.symbol}`}>{formatAmount(row.owned1, token1.decimals)}</Row>
        <Row label="LP tokens">{formatAmount(pool.lpBalance, 18, 6)}</Row>
      </dl>

      <div className="grid grid-cols-2 gap-2">
        <ButtonLink to={`/liquidity?a=${a}&b=${b}`} size="sm" variant="primary">
          Add
        </ButtonLink>
        <ButtonLink to={`/liquidity?a=${a}&b=${b}&tab=remove`} size="sm" variant="outline">
          Remove
        </ButtonLink>
      </div>
    </Card>
  );
}
