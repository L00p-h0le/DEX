import { ArrowRight, ArrowUpRight } from '@phosphor-icons/react';
import type { Token } from '../../config/deployments';
import type { SwapRow } from '../../utils/indexer';
import { formatAmount, shortAddress } from '../../utils/format';
import { ago } from '../charts/chartUtils';
import { TokenLogo } from '../token/TokenLogo';

/** Latest swaps in a pool, from the indexer. */
export function RecentTrades({
  swaps,
  token0,
  token1,
  now,
  explorer,
}: {
  swaps: readonly SwapRow[];
  token0: Token;
  token1: Token;
  now: number;
  explorer?: string;
}) {
  if (!swaps.length) return <p className="m-0 text-sm text-muted">No trades yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">Recent trades</caption>
        <thead>
          <tr className="text-left text-xs font-medium text-muted border-b border-line">
            <th scope="col" className="py-2 pr-3 font-medium">Time</th>
            <th scope="col" className="py-2 pr-3 font-medium">Trade</th>
            <th scope="col" className="py-2 pr-3 font-medium hidden sm:table-cell">Account</th>
            <th scope="col" className="py-2 text-right font-medium">Tx</th>
          </tr>
        </thead>
        <tbody>
          {swaps.map((s) => {
            const sell0 = BigInt(s.amount0In) > 0n;
            const [tin, tout] = sell0 ? [token0, token1] : [token1, token0];
            const amountIn = sell0 ? BigInt(s.amount0In) : BigInt(s.amount1In);
            const amountOut = sell0 ? BigInt(s.amount1Out) : BigInt(s.amount0Out);
            return (
              <tr key={s.id} className="border-b border-line/60 last:border-b-0">
                <td className="py-2.5 pr-3 whitespace-nowrap text-muted font-mono text-xs">{ago(Number(s.timestamp), now)}</td>
                <td className="py-2.5 pr-3 whitespace-nowrap font-mono tabular text-xs sm:text-sm">
                  <span className="inline-flex items-center gap-1.5">
                    <TokenLogo symbol={tin.symbol} address={tin.address} size="sm" />
                    {formatAmount(amountIn, tin.decimals)} {tin.symbol}
                    <ArrowRight size={13} aria-label="for" className="text-muted mx-0.5 shrink-0" />
                    <TokenLogo symbol={tout.symbol} address={tout.address} size="sm" />
                    {formatAmount(amountOut, tout.decimals)} {tout.symbol}
                  </span>
                </td>
                <td className="py-2.5 pr-3 font-mono text-xs text-muted hidden sm:table-cell">{shortAddress(s.origin)}</td>
                <td className="py-2.5 text-right font-mono text-xs">
                  {explorer ? (
                    <a
                      href={`${explorer}/tx/${s.txHash}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-0.5 text-primary hover:underline"
                    >
                      {s.txHash.slice(0, 8)}
                      <ArrowUpRight size={12} aria-hidden />
                    </a>
                  ) : (
                    <span title={s.txHash} className="text-muted">
                      {s.txHash.slice(0, 8)}
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
