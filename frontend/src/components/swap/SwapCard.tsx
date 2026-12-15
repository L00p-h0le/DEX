import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { formatUnits, type Address } from 'viem';
import { useConnection } from 'wagmi';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowsDownUp, X } from '@phosphor-icons/react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { TokenAmountInput } from '../token/TokenAmountInput';
import { SettingsPopover } from '../SettingsPopover';
import { QuoteBreakdown, QuotePlaceholder, QuoteRow, ViaBadge } from '../SwapDetails';
import { WalletButton } from '../wallet/WalletButton';
import { ROUTER_ABI } from '../../constants/abi';
import { useDeployment } from '../../hooks/useDeployment';
import { useToken } from '../../hooks/useToken';
import { useTokenList } from '../../hooks/useTokenList';
import { usePools } from '../../hooks/usePools';
import { useTokenMap } from '../../hooks/useTokenMap';
import { useAmountsOut } from '../../hooks/useRouter';
import { useAllowance, useApprove, useTokenBalance } from '../../hooks/useERC20';
import { useTx } from '../../hooks/useTx';
import { useDebounced } from '../../hooks/useDebounced';
import { useDeadline, useSettings } from '../../hooks/useSettings';
import { applySlippage } from '../../utils/amm';
import { bestRoute, findPaths, routeImpactBps, routeMidPrice } from '../../utils/routing';
import type { Token } from '../../config/deployments';
import { parseAmount, trimDecimals } from '../../utils/format';

interface SwapCardProps {
  /**
   * Pair shown while the URL names none (token symbols or addresses). The pair lives in the URL
   * (/swap?in=USDC&out=WETH): shareable, survives reload.
   */
  defaultPair?: { in?: string; out?: string };
}

/**
 * The swap form: token inputs, routing, quote and the approve/swap action. Its height never
 * changes: the quote is one fixed row, the approve → swap steps are a badge on the button, and the
 * full breakdown opens as a panel over the card.
 */
export function SwapCard({ defaultPair }: SwapCardProps) {
  const { address: account } = useConnection();
  const { deployment, isWrongNetwork } = useDeployment();
  const { slippageBps } = useSettings();
  const newDeadline = useDeadline();
  const { resolve, toParam } = useTokenList();

  const [params, setParams] = useSearchParams();
  // the default applies only while the URL has no pair at all
  const urlHasPair = params.has('in') || params.has('out');
  const tokenInAddr = resolve(urlHasPair ? params.get('in') : defaultPair?.in ?? null);
  const tokenOutAddr = resolve(urlHasPair ? params.get('out') : defaultPair?.out ?? null);
  const setPair = (inAddr?: string, outAddr?: string) => {
    const next = new URLSearchParams();
    const i = toParam(inAddr);
    const o = toParam(outAddr);
    if (i) next.set('in', i);
    if (o) next.set('out', o);
    setParams(next, { replace: true });
  };

  const [amountIn, setAmountIn] = useState('');
  const [flips, setFlips] = useState(0);
  const [approvedToken, setApprovedToken] = useState<string>();
  const [detailsOpen, setDetailsOpen] = useState(false);

  const { token: inToken } = useToken(tokenInAddr);
  const { token: outToken } = useToken(tokenOutAddr);

  // Quote only once typing settles; the swap must use exactly the amount that was quoted.
  const debouncedAmountIn = useDebounced(amountIn);
  const isTyping = debouncedAmountIn !== amountIn;
  const parsedIn = inToken ? parseAmount(debouncedAmountIn, inToken.decimals) : undefined;

  // Routing: every path through the pool graph (≤3 hops), best output wins. Picked locally from
  // live reserves, then the exact output is confirmed on-chain with router.getAmountsOut(path).
  const { pools, isLoading: poolsLoading } = usePools();
  const tokenMap = useTokenMap(useMemo(() => pools.flatMap((p) => [p.token0, p.token1]), [pools]));
  const candidates = useMemo(
    () => (inToken && outToken ? findPaths(pools, inToken.address, outToken.address) : []),
    [pools, inToken, outToken],
  );
  const route = useMemo(
    () => (inToken && outToken && parsedIn ? bestRoute(pools, inToken.address, outToken.address, parsedIn) : undefined),
    [pools, inToken, outToken, parsedIn],
  );
  const noRoute = !!inToken && !!outToken && !poolsLoading && pools.length > 0 && candidates.length === 0;
  const path = route?.path as Address[] | undefined;
  const { data: amounts, isError: quoteFailed, isFetching: isQuoting } = useAmountsOut(parsedIn, path);
  const amountOut = amounts?.[amounts.length - 1];
  const routeTokens = (route?.path.map((a) => tokenMap.get(a)) ?? []).filter((t): t is Token => !!t);
  const { data: balanceIn } = useTokenBalance(inToken?.address, account);
  const { data: balanceOut } = useTokenBalance(outToken?.address, account);
  const { data: allowance } = useAllowance(inToken?.address, account, deployment?.router);

  const { approve, isBusy: isApproving } = useApprove();
  const swapTx = useTx();

  const impactBps = route ? routeImpactBps(route) : undefined;
  const minOut = amountOut !== undefined ? applySlippage(amountOut, slippageBps) : undefined;
  const midPrice = route ? routeMidPrice(route, tokenMap.decimalsOf) : undefined;

  const selectIn = (addr: Address) => (addr === tokenOutAddr ? setPair(addr, tokenInAddr) : setPair(addr, tokenOutAddr));
  const selectOut = (addr: Address) => (addr === tokenInAddr ? setPair(tokenOutAddr, addr) : setPair(tokenInAddr, addr));
  const flip = () => {
    setPair(tokenOutAddr, tokenInAddr);
    if (amountOut !== undefined && outToken) setAmountIn(formatUnits(amountOut, outToken.decimals));
    setFlips((f) => f + 1);
  };

  const handleApprove = async () => {
    if (!inToken || !deployment || !parsedIn) return;
    const receipt = await approve(inToken.address, deployment.router, parsedIn, inToken.symbol);
    if (receipt) setApprovedToken(inToken.address);
  };

  const handleSwap = async () => {
    if (!deployment || !account || !path || !parsedIn || minOut === undefined || !inToken || !outToken) return;
    const receipt = await swapTx.run(`Swap ${inToken.symbol} for ${outToken.symbol}`, () =>
      swapTx.writeContractAsync({
        address: deployment.router,
        abi: ROUTER_ABI,
        functionName: 'swapExactTokensForTokens',
        args: [parsedIn, minOut, path as Address[], account, newDeadline()],
      }),
    );
    if (receipt) {
      setAmountIn('');
      setApprovedToken(undefined);
    }
  };

  const needsApproval = allowance !== undefined && parsedIn !== undefined && allowance < parsedIn;
  // approve → swap: the step shows as a badge on the button (CSS content, so the label stays clean)
  const step = needsApproval ? '1/2' : inToken && approvedToken === inToken.address ? '2/2' : undefined;
  const stepBadge =
    'after:ml-1 after:rounded-full after:bg-black/15 after:px-2 after:py-0.5 after:font-mono after:text-[11px] after:leading-none after:content-[attr(data-step)]';

  const highImpact = impactBps !== undefined && impactBps >= 500n;
  const quoteReady = !!inToken && !!outToken && amountOut !== undefined && amountOut > 0n && parsedIn !== undefined && !isTyping;

  const action = (() => {
    if (!account) return <WalletButton fullWidth size="lg" />;
    const disabled = (label: string) => (
      <Button fullWidth size="lg" variant="secondary" disabled>
        {label}
      </Button>
    );
    if (isWrongNetwork || !deployment) return disabled('Unsupported network');
    if (!inToken || !outToken) return disabled('Select a token');
    if (noRoute) return disabled('No route between these tokens');
    if (!amountIn || parsedIn === 0n) return disabled('Enter an amount');
    if (isTyping || (isQuoting && !amounts)) return disabled('Fetching best price…');
    if (quoteFailed || amountOut === undefined || amountOut === 0n) return disabled('Insufficient liquidity');
    if (balanceIn !== undefined && parsedIn !== undefined && parsedIn > balanceIn) return disabled(`Insufficient ${inToken.symbol}`);
    if (needsApproval)
      return (
        <Button fullWidth size="lg" loading={isApproving} onClick={handleApprove} data-step={step} className={stepBadge}>
          Approve {inToken.symbol}
        </Button>
      );
    return (
      <Button
        fullWidth
        size="lg"
        variant={highImpact ? 'danger' : 'primary'}
        loading={swapTx.isBusy}
        onClick={handleSwap}
        data-step={step}
        className={step ? stepBadge : undefined}
      >
        {highImpact ? 'Swap anyway: high price impact' : 'Swap'}
      </Button>
    );
  })();

  const routeComplete = !!route && routeTokens.length === route.path.length;
  const quoteLoading = !!parsedIn && !!path && (isTyping || (isQuoting && !amounts));

  return (
    <Card variant="bezel" padded={false} innerClassName="relative p-4">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-muted">Slippage {slippageBps / 100}%</span>
        <SettingsPopover />
      </div>

      <div className="relative flex flex-col gap-1.5">
        <TokenAmountInput
          compact
          label="You pay"
          amount={amountIn}
          onAmountChange={setAmountIn}
          token={inToken}
          onTokenChange={selectIn}
          otherToken={tokenOutAddr}
          balance={balanceIn}
        />

        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
          <motion.button
            type="button"
            aria-label="Switch tokens"
            onClick={flip}
            animate={{ rotate: flips * 180 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
            className="size-9 rounded-xl grid place-items-center bg-surface text-ink border border-line shadow-card hover:border-primary/50 hover:text-primary transition-colors cursor-pointer"
          >
            <ArrowsDownUp size={16} weight="bold" aria-hidden />
          </motion.button>
        </div>

        <TokenAmountInput
          compact
          label="You receive"
          labelExtra={quoteReady && routeComplete ? <ViaBadge route={routeTokens} /> : undefined}
          amount={quoteReady ? trimDecimals(formatUnits(amountOut, outToken.decimals)) : ''}
          readOnly
          loading={quoteLoading}
          token={outToken}
          onTokenChange={selectOut}
          otherToken={tokenInAddr}
          balance={balanceOut}
        />
      </div>

      <div className="mt-2.5">
        {quoteReady ? (
          <QuoteRow
            tokenIn={inToken}
            tokenOut={outToken}
            midPrice={midPrice}
            impactBps={impactBps}
            highImpact={highImpact}
            detailsOpen={detailsOpen}
            onToggleDetails={() => setDetailsOpen((v) => !v)}
          />
        ) : (
          <QuotePlaceholder loading={quoteLoading} />
        )}
      </div>

      <div className="mt-3">{action}</div>

      <AnimatePresence>
        {detailsOpen && quoteReady && minOut !== undefined && (
          <motion.section
            aria-label="Trade details"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18, ease: [0.32, 0.72, 0, 1] }}
            onKeyDown={(e) => e.key === 'Escape' && setDetailsOpen(false)}
            className="absolute inset-0 z-20 flex flex-col rounded-[16px] bg-surface"
          >
            <div className="flex items-center justify-between px-4 pt-3.5 pb-1">
              <h2 className="m-0 text-sm font-semibold text-ink">Trade details</h2>
              <button
                type="button"
                autoFocus
                aria-label="Close details"
                onClick={() => setDetailsOpen(false)}
                className="size-8 rounded-lg grid place-items-center text-muted hover:text-ink hover:bg-surface-2 transition-colors cursor-pointer"
              >
                <X size={16} weight="bold" aria-hidden />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
              <QuoteBreakdown
                tokenIn={inToken}
                tokenOut={outToken}
                amountIn={parsedIn}
                amountOut={amountOut}
                minOut={minOut}
                impactBps={impactBps}
                route={routeComplete ? routeTokens : [inToken, outToken]}
                routesCompared={candidates.length}
                slippageBps={slippageBps}
              />
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </Card>
  );
}
