import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { formatUnits, type Address } from 'viem';
import { useConnection } from 'wagmi';
import { motion } from 'motion/react';
import { ArrowsDownUp } from '@phosphor-icons/react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Stepper, type Step } from '../ui/misc';
import { TokenAmountInput } from '../token/TokenAmountInput';
import { SettingsPopover } from '../SettingsPopover';
import { SwapDetails } from '../SwapDetails';
import { RouteCurve } from '../RouteCurve';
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

export type SwapActivity = 'idle' | 'quoting' | 'quoted';

interface SwapCardProps {
  /**
   * Pair shown while the URL names none (token symbols or addresses). The pair lives in the URL
   * (/swap?in=USDC&out=WETH): shareable, survives reload.
   */
  defaultPair?: { in?: string; out?: string };
  /** Reports what the card is doing, e.g. to animate a background. */
  onActivity?: (activity: SwapActivity) => void;
}

/** The swap form: token inputs, routing, quote details and the approve/swap action. */
export function SwapCard({ defaultPair, onActivity }: SwapCardProps) {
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
  const [showCurve, setShowCurve] = useState(false);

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
  const showSteps = !!inToken && (needsApproval || approvedToken === inToken.address);
  const steps: Step[] = inToken
    ? [
        { label: `Approve ${inToken.symbol}`, state: needsApproval ? 'active' : 'done' },
        { label: 'Swap', state: needsApproval ? 'todo' : 'active' },
      ]
    : [];

  const highImpact = impactBps !== undefined && impactBps >= 500n;
  const quoteReady = !!inToken && !!outToken && amountOut !== undefined && amountOut > 0n && parsedIn !== undefined && !isTyping;
  const activity: SwapActivity = quoteReady ? 'quoted' : amountIn && parsedIn !== 0n ? 'quoting' : 'idle';
  useEffect(() => onActivity?.(activity), [activity, onActivity]);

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
        <Button fullWidth size="lg" loading={isApproving} onClick={handleApprove}>
          Approve {inToken.symbol}
        </Button>
      );
    return (
      <Button fullWidth size="lg" variant={highImpact ? 'danger' : 'primary'} loading={swapTx.isBusy} onClick={handleSwap}>
        {highImpact ? 'Swap anyway: high price impact' : 'Swap'}
      </Button>
    );
  })();

  return (
    <Card variant="bezel">
      <div className="flex items-center justify-between mb-4">
        <span className="text-xs font-medium text-muted">Slippage {slippageBps / 100}%</span>
        <SettingsPopover />
      </div>

      <div className="relative flex flex-col gap-2">
        <TokenAmountInput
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
            className="size-10 rounded-xl grid place-items-center bg-surface text-ink border border-line shadow-card hover:border-primary/50 hover:text-primary transition-colors cursor-pointer"
          >
            <ArrowsDownUp size={18} weight="bold" aria-hidden />
          </motion.button>
        </div>

        <TokenAmountInput
          label="You receive"
          amount={quoteReady ? trimDecimals(formatUnits(amountOut, outToken.decimals)) : ''}
          readOnly
          loading={!!parsedIn && !!path && (isTyping || (isQuoting && !amounts))}
          token={outToken}
          onTokenChange={selectOut}
          otherToken={tokenInAddr}
          balance={balanceOut}
        />
      </div>

      {quoteReady && minOut !== undefined && (
        <div className="mt-3">
          <SwapDetails
            tokenIn={inToken}
            tokenOut={outToken}
            amountIn={parsedIn}
            amountOut={amountOut}
            minOut={minOut}
            midPrice={midPrice}
            impactBps={impactBps}
            route={routeTokens.length === route?.path.length ? routeTokens : [inToken, outToken]}
            routesCompared={candidates.length}
            slippageBps={slippageBps}
          />
          {route && routeTokens.length === route.path.length && (
            <div className="mt-2.5">
              <button
                type="button"
                aria-expanded={showCurve}
                onClick={() => setShowCurve((v) => !v)}
                className="text-xs font-medium text-primary hover:underline cursor-pointer"
              >
                {showCurve ? 'Hide' : 'Show'} trade on the curve
              </button>
              {showCurve && (
                <div className="mt-3 rounded-xl border border-line bg-surface-2/30 p-3.5">
                  <RouteCurve route={route} tokens={routeTokens} />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {highImpact && quoteReady && (
        <p role="alert" className="mt-3 mb-0 rounded-xl border border-danger/30 bg-danger/10 text-danger font-medium text-sm p-3.5">
          This trade moves the price by more than 5%. You will get noticeably less than the current rate.
        </p>
      )}

      <div className="mt-4">
        {showSteps && <Stepper steps={steps} />}
        {action}
      </div>
    </Card>
  );
}
