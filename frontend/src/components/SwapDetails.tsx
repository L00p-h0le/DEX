import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Token } from '../config/deployments';
import { Badge, Row } from './ui/misc';
import { TokenLogo } from './token/TokenLogo';
import { formatAmount } from '../utils/format';
import { formatBps, impactTone } from '../utils/amm';
import { cx } from '../utils/cx';

interface Props {
  tokenIn: Token;
  tokenOut: Token;
  amountIn: bigint;
  amountOut: bigint;
  minOut: bigint;
  /** mid price: tokenOut per 1 tokenIn */
  midPrice?: number;
  impactBps?: bigint;
  route: readonly Token[];
  slippageBps: number;
  /** how many candidate paths were compared to pick this one */
  routesCompared?: number;
}

/** Collapsible quote breakdown under the swap button. */
export function SwapDetails({ tokenIn, tokenOut, amountIn, amountOut, minOut, midPrice, impactBps, route, slippageBps, routesCompared }: Props) {
  const [open, setOpen] = useState(false);
  const [inverted, setInverted] = useState(false);

  const rate = midPrice === undefined ? undefined : inverted ? 1 / midPrice : midPrice;
  const [base, quote] = inverted ? [tokenOut, tokenIn] : [tokenIn, tokenOut];
  const feeIn = (amountIn * 3n) / 1000n;

  return (
    <div className="neo-border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2.5">
        <button
          type="button"
          onClick={() => setInverted((v) => !v)}
          className="font-mono text-sm tabular hover:underline text-left whitespace-nowrap"
          title="Flip rate"
        >
          1 {base.symbol} = {rate !== undefined ? rate.toPrecision(6) : '—'} {quote.symbol} ⇄
        </button>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="ml-auto flex items-center gap-2 text-xs font-bold uppercase whitespace-nowrap"
        >
          {route.length > 2 && <Badge tone="accent">via {route.slice(1, -1).map((t) => t.symbol).join(', ')}</Badge>}
          <span className={impactTone(impactBps)}>{impactBps !== undefined ? `${formatBps(impactBps)} impact` : ''}</span>
          <motion.span aria-hidden animate={{ rotate: open ? 180 : 0 }} className="inline-block">
            ▾
          </motion.span>
          <span className="sr-only">{open ? 'Hide' : 'Show'} details</span>
        </button>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.dl
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden m-0 px-4 border-t-2 border-line/20"
          >
            <div className="py-2">
              <Row label="Expected output">
                {formatAmount(amountOut, tokenOut.decimals, 6)} {tokenOut.symbol}
              </Row>
              <Row label="Minimum received" hint={`Reverts if you would receive less (slippage ${slippageBps / 100}%).`}>
                {formatAmount(minOut, tokenOut.decimals, 6)} {tokenOut.symbol}
              </Row>
              <Row label="Price impact" hint="How much your own trade moves the pool price (excludes the fee).">
                <span className={cx('font-bold', impactTone(impactBps))}>{impactBps !== undefined ? formatBps(impactBps) : '—'}</span>
              </Row>
              <Row label="LP fee" hint="0.3% of the input per hop, paid to liquidity providers.">
                {formatAmount(feeIn, tokenIn.decimals, 6)} {tokenIn.symbol}
                {route.length > 2 ? ` (+0.3% per extra hop)` : ''}
              </Row>
              <div className="pt-2 pb-1">
                <dt className="flex justify-between text-sm font-bold uppercase text-muted">
                  Route
                  {routesCompared !== undefined && routesCompared > 1 && (
                    <span className="text-xs font-normal normal-case">best of {routesCompared} routes</span>
                  )}
                </dt>
                <dd className="m-0">
                  <RouteStrip route={route} />
                </dd>
              </div>
            </div>
          </motion.dl>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Token → token chain; each arrow is one pool (one 0.3% fee). */
function RouteStrip({ route }: { route: readonly Token[] }) {
  return (
    <ol aria-label="Swap route" className="m-0 mt-2 p-0 list-none flex flex-wrap items-center gap-1">
      {route.map((t, i) => (
        <li key={t.address} className="flex items-center gap-1">
          {i > 0 && (
            <span aria-hidden className="flex flex-col items-center px-1 text-muted leading-none">
              <span className="text-[10px] font-mono">0.3%</span>
              <span className="font-black">→</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 border-2 border-line bg-surface-2 px-2 py-1 text-sm font-bold">
            <TokenLogo symbol={t.symbol} address={t.address} size="sm" />
            {t.symbol}
          </span>
        </li>
      ))}
    </ol>
  );
}
