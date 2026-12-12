import { Link, useParams } from 'react-router';
import { isAddress } from 'viem';
import { useConnection } from 'wagmi';
import { ArrowLeft, ArrowUpRight } from '@phosphor-icons/react';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { ButtonLink } from '../components/ui/ButtonLink';
import { Badge, Row, Skeleton, Stat } from '../components/ui/misc';
import { TokenLogo } from '../components/token/TokenLogo';
import { TradeSimulator } from '../components/TradeSimulator';
import { PoolMarket } from '../components/market/PoolMarket';
import { indexerEnabled } from '../hooks/useIndexer';
import { usePoolStats } from '../hooks/usePoolStats';
import { useTokenList } from '../hooks/useTokenList';
import { useDeployment } from '../hooks/useDeployment';
import { formatBps } from '../utils/amm';
import { formatAmount, formatUsd, shortAddress } from '../utils/format';
import { formatPrice } from '../components/charts/chartUtils';

const LP_DECIMALS = 18;

export function PoolDetailPage() {
  const { address: param } = useParams();
  const { address: account } = useConnection();
  const { deployment } = useDeployment();
  const { rows, isLoading } = usePoolStats();
  const { toParam } = useTokenList();

  const row = param && isAddress(param) ? rows.find((r) => r.pool.address.toLowerCase() === param.toLowerCase()) : undefined;

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-14 w-72" />
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }
  if (!row) {
    return (
      <Card variant="bezel" className="max-w-lg mx-auto" innerClassName="text-center">
        <p className="m-0 mb-4 font-semibold text-ink">No pool found at {param && isAddress(param) ? shortAddress(param) : 'that address'} on this network.</p>
        <ButtonLink to="/pools">All pools</ButtonLink>
      </Card>
    );
  }

  const { pool, token0, token1, amount0, amount1 } = row;
  const a = toParam(token0.address);
  const b = toParam(token1.address);
  // same orientation as the market chart: the volatile token priced in the numeraire
  const invert = token0.symbol === 'USDC' || (row.price0 !== undefined && row.price1 !== undefined && row.price0 < row.price1);
  const [base, quote] = invert ? [token1, token0] : [token0, token1];
  const price = invert ? amount0 / amount1 : amount1 / amount0;
  const explorer = deployment?.explorer;

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-3 text-sm font-medium">
        <Link to="/pools" className="inline-flex items-center gap-1.5 text-muted hover:text-ink no-underline transition-colors">
          <ArrowLeft size={15} aria-hidden />
          All pools
        </Link>
      </nav>

      <PageHeader
        eyebrow="Pool"
        title={`${token0.symbol}/${token1.symbol}`}
        description={
          <span className="inline-flex flex-wrap items-center gap-2 font-mono text-sm">
            <span className="flex -space-x-2">
              <TokenLogo symbol={token0.symbol} address={token0.address} />
              <TokenLogo symbol={token1.symbol} address={token1.address} />
            </span>
            {explorer ? (
              <a
                href={`${explorer}/address/${pool.address}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-primary hover:underline"
              >
                {shortAddress(pool.address)}
                <ArrowUpRight size={13} aria-hidden />
              </a>
            ) : (
              <span title={pool.address}>{shortAddress(pool.address)}</span>
            )}
            <Badge>0.3% fee</Badge>
          </span>
        }
        actions={
          <>
            <ButtonLink to={`/swap?in=${a}&out=${b}`} variant="outline">
              Swap
            </ButtonLink>
            <ButtonLink to={`/liquidity?a=${a}&b=${b}`} variant="primary">
              Add liquidity
            </ButtonLink>
          </>
        }
      />

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4 mb-6">
        <Stat label="TVL" value={formatUsd(row.tvl)} />
        <Stat label={`${token0.symbol} pooled`} value={amount0.toLocaleString('en', { maximumSignificantDigits: 6 })} />
        <Stat label={`${token1.symbol} pooled`} value={amount1.toLocaleString('en', { maximumSignificantDigits: 6 })} />
        <Stat label={`${base.symbol} price`} value={formatPrice(price)} hint={`${quote.symbol} per ${base.symbol}`} />
      </div>

      {indexerEnabled && (
        <div className="mb-6">
          <PoolMarket row={row} />
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem] items-start">
        <Card variant="bezel">
          <h2 className="m-0 mb-1 text-lg font-semibold">The curve</h2>
          <p className="m-0 mb-4 text-sm text-muted">
            Every trade moves the pool along x·y = k. Drag the trade size to see how the price you get drifts from the spot price.
          </p>
          <TradeSimulator reserve0={amount0} reserve1={amount1} symbol0={token0.symbol} symbol1={token1.symbol} />
        </Card>

        <Card variant="default" className="flex flex-col gap-3">
          <h2 className="m-0 text-lg font-semibold">Your position</h2>
          {!account ? (
            <p className="m-0 text-sm text-muted">Connect a wallet to see your position.</p>
          ) : pool.lpBalance === 0n ? (
            <>
              <p className="m-0 text-sm text-muted">You have no liquidity in this pool.</p>
              <ButtonLink to={`/liquidity?a=${a}&b=${b}`} variant="primary" fullWidth>
                Provide liquidity
              </ButtonLink>
            </>
          ) : (
            <>
              <dl className="m-0">
                <Row label="Value">{formatUsd(row.positionValue)}</Row>
                <Row label="Pool share">{formatBps(row.shareBps)}</Row>
                <Row label={token0.symbol}>{formatAmount(row.owned0, token0.decimals)}</Row>
                <Row label={token1.symbol}>{formatAmount(row.owned1, token1.decimals)}</Row>
                <Row label="LP tokens">{formatAmount(pool.lpBalance, LP_DECIMALS, 6)}</Row>
              </dl>
              <div className="grid grid-cols-2 gap-2">
                <ButtonLink to={`/liquidity?a=${a}&b=${b}`} size="sm" variant="primary">
                  Add
                </ButtonLink>
                <ButtonLink to={`/liquidity?a=${a}&b=${b}&tab=remove`} size="sm" variant="outline">
                  Remove
                </ButtonLink>
              </div>
            </>
          )}
          <hr className="w-full border-0 border-t border-line my-1" />
          <dl className="m-0">
            <Row label="LP supply">{formatAmount(pool.totalSupply, LP_DECIMALS, 6)}</Row>
            <Row label="token0">{token0.symbol}</Row>
            <Row label="token1">{token1.symbol}</Row>
          </dl>
          {!indexerEnabled && <p className="m-0 text-xs text-muted">Set VITE_INDEXER_URL to see volume, fees and price history.</p>}
        </Card>
      </div>
    </div>
  );
}
