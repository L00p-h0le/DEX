import { motion } from 'motion/react';
import { ArrowRight, ArrowsLeftRight, CaretDown, Warning } from '@phosphor-icons/react';
import { useState } from 'react';
import type { Token } from '../config/deployments';
import { Badge, Row, Skeleton } from './ui/misc';

/** The middle tokens of a multi-hop route, e.g. "via WBTC". Nothing for a direct swap. */
export function ViaBadge({ route }: { route: readonly Token[] }) {
  if (route.length <= 2) return null;
  return <Badge tone="accent">via {route.slice(1, -1).map((t) => t.symbol).join(', ')}</Badge>;
}
import { TokenLogo } from './token/TokenLogo';
import { formatAmount } from '../utils/format';
import { formatBps, impactTone } from '../utils/amm';
import { cx } from '../utils/cx';

const ROW = 'flex h-10 items-center justify-between gap-3 rounded-xl border px-3.5';

interface QuoteRowProps {
  tokenIn: Token;
  tokenOut: Token;
  /** mid price: tokenOut per 1 tokenIn */
  midPrice?: number;
  impactBps?: bigint;
  highImpact: boolean;
  detailsOpen: boolean;
  onToggleDetails: () => void;
}

/**
 * The quote in one fixed-height line: rate (click to flip), price impact and the details toggle. A high-impact trade tints the row instead of adding a warning below it, so the
 * swap card keeps its size.
 */
export function QuoteRow({ tokenIn, tokenOut, midPrice, impactBps, highImpact, detailsOpen, onToggleDetails }: QuoteRowProps) {
  const [inverted, setInverted] = useState(false);
  const rate = midPrice === undefined ? undefined : inverted ? 1 / midPrice : midPrice;
  const [base, quote] = inverted ? [tokenOut, tokenIn] : [tokenIn, tokenOut];

  return (
    <div className={cx(ROW, highImpact ? 'border-danger/40 bg-danger/10' : 'border-line bg-surface-2/40')}>
      <button
        type="button"
        onClick={() => setInverted((v) => !v)}
        className="inline-flex min-w-0 items-center gap-1.5 font-mono text-xs tabular text-ink hover:text-primary transition-colors text-left whitespace-nowrap cursor-pointer"
        title="Flip rate"
      >
        <span className="truncate">
          1 {base.symbol} = {rate !== undefined ? rate.toPrecision(6) : '—'} {quote.symbol}
        </span>
        <ArrowsLeftRight size={13} aria-hidden className="shrink-0 text-muted" />
      </button>
      <button
        type="button"
        aria-expanded={detailsOpen}
        onClick={onToggleDetails}
        className="flex shrink-0 items-center gap-2 text-xs font-medium whitespace-nowrap cursor-pointer text-muted hover:text-ink transition-colors"
      >
        {highImpact && <Warning size={14} weight="fill" aria-hidden className="text-danger" />}
        <span className={cx('font-medium', impactTone(impactBps))}>{impactBps !== undefined ? `${formatBps(impactBps)} impact` : ''}</span>
        <motion.span aria-hidden animate={{ rotate: detailsOpen ? 180 : 0 }} transition={{ duration: 0.2 }} className="inline-flex">
          <CaretDown size={14} weight="bold" />
        </motion.span>
        <span className="sr-only">{detailsOpen ? 'Hide' : 'Show'} details</span>
      </button>
      {highImpact && (
        <span role="alert" className="sr-only">
          This trade moves the price by more than 5%. You will get noticeably less than the current rate.
        </span>
      )}
    </div>
  );
}

/** Stands in for the quote row before there is a quote, at the same height. */
export function QuotePlaceholder({ loading }: { loading: boolean }) {
  return (
    <div className={cx(ROW, 'border-line/70 bg-surface-2/25')}>
      {loading ? (
        <Skeleton className="h-3.5 w-40" />
      ) : (
        <span className="text-xs font-medium text-muted">Enter an amount to see the rate</span>
      )}
    </div>
  );
}

interface BreakdownProps {
  tokenIn: Token;
  tokenOut: Token;
  amountIn: bigint;
  amountOut: bigint;
  minOut: bigint;
  impactBps?: bigint;
  route: readonly Token[];
  slippageBps: number;
  /** how many candidate paths were compared to pick this one */
  routesCompared?: number;
}

/** The full quote: expected and minimum output, impact, fee and the route. */
export function QuoteBreakdown({ tokenIn, tokenOut, amountIn, amountOut, minOut, impactBps, route, slippageBps, routesCompared }: BreakdownProps) {
  const feeIn = (amountIn * 3n) / 1000n;
  return (
    <dl className="m-0">
      <Row label="Expected output">
        {formatAmount(amountOut, tokenOut.decimals, 6)} {tokenOut.symbol}
      </Row>
      <Row label="Minimum received" hint={`Reverts if you would receive less (slippage ${slippageBps / 100}%).`}>
        {formatAmount(minOut, tokenOut.decimals, 6)} {tokenOut.symbol}
      </Row>
      <Row label="Price impact" hint="How much your own trade moves the pool price (excludes the fee).">
        <span className={cx('font-semibold', impactTone(impactBps))}>{impactBps !== undefined ? formatBps(impactBps) : '—'}</span>
      </Row>
      <Row label="LP fee" hint="0.3% of the input per hop, paid to liquidity providers.">
        {formatAmount(feeIn, tokenIn.decimals, 6)} {tokenIn.symbol}
        {route.length > 2 ? ` (+0.3% per extra hop)` : ''}
      </Row>
      <div className="pt-2 pb-1">
        <dt className="flex justify-between text-xs font-medium text-muted">
          Route
          {routesCompared !== undefined && routesCompared > 1 && <span className="text-xs font-normal">best of {routesCompared} routes</span>}
        </dt>
        <dd className="m-0">
          <RouteStrip route={route} />
        </dd>
      </div>
    </dl>
  );
}

/** Token → token chain; each arrow is one pool (one 0.3% fee). */
function RouteStrip({ route }: { route: readonly Token[] }) {
  return (
    <ol aria-label="Swap route" className="m-0 mt-2 p-0 list-none flex flex-wrap items-center gap-1.5">
      {route.map((t, i) => (
        <li key={t.address} className="flex items-center gap-1.5">
          {i > 0 && (
            <span aria-hidden className="flex flex-col items-center px-0.5 text-muted leading-none">
              <span className="text-[10px] font-mono">0.3%</span>
              <ArrowRight size={12} weight="bold" />
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-ink">
            <TokenLogo symbol={t.symbol} address={t.address} size="sm" />
            {t.symbol}
          </span>
        </li>
      ))}
    </ol>
  );
}
