import { useState } from 'react';
import { formatUnits, type Address } from 'viem';
import { useConnection } from 'wagmi';
import { TokenInput } from '../components/TokenInput';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { ConnectButton } from '../components/ConnectButton';
import { SettingsBar } from '../components/SettingsBar';
import { ROUTER_ABI } from '../constants/abi';
import { useDeployment } from '../hooks/useDeployment';
import { useToken } from '../hooks/useToken';
import { usePair } from '../hooks/usePair';
import { useAmountsOut } from '../hooks/useRouter';
import { useAllowance, useApprove, useTokenBalance } from '../hooks/useERC20';
import { useTx } from '../hooks/useTx';
import { useDebounced } from '../hooks/useDebounced';
import { deadlineFromNow, useSettings } from '../hooks/useSettings';
import { applySlippage, formatBps, priceImpactBps } from '../utils/amm';
import { formatAmount, parseAmount } from '../utils/format';

export function SwapView() {
  const { address: account } = useConnection();
  const { deployment, isWrongNetwork } = useDeployment();
  const { slippageBps, deadlineMinutes } = useSettings();

  const [tokenIn, setTokenIn] = useState('');
  const [tokenOut, setTokenOut] = useState('');
  const [amountIn, setAmountIn] = useState('');

  const { token: inToken } = useToken(tokenIn);
  const { token: outToken } = useToken(tokenOut);

  // Quote only once typing settles; the swap must use exactly the amount that was quoted.
  const debouncedAmountIn = useDebounced(amountIn);
  const isTyping = debouncedAmountIn !== amountIn;
  const parsedIn = inToken ? parseAmount(debouncedAmountIn, inToken.decimals) : undefined;

  const path = inToken && outToken && inToken.address !== outToken.address ? [inToken.address, outToken.address] : undefined;
  const { data: amounts, isError: quoteFailed, isFetching: isQuoting } = useAmountsOut(parsedIn, path);
  const amountOut = amounts?.[amounts.length - 1];

  const pair = usePair(inToken?.address, outToken?.address);
  const { data: balanceIn } = useTokenBalance(inToken?.address, account);
  const { data: balanceOut } = useTokenBalance(outToken?.address, account);
  const { data: allowance } = useAllowance(inToken?.address, account, deployment?.router);

  const { approve, isBusy: isApproving } = useApprove();
  const swapTx = useTx();

  const impactBps = parsedIn && pair.reserveA ? priceImpactBps(parsedIn, pair.reserveA) : undefined;
  const minOut = amountOut !== undefined ? applySlippage(amountOut, slippageBps) : undefined;
  const midPrice =
    inToken && outToken && pair.reserveA && pair.reserveB
      ? Number(formatUnits(pair.reserveB, outToken.decimals)) / Number(formatUnits(pair.reserveA, inToken.decimals))
      : undefined;

  const handleSwap = async () => {
    if (!deployment || !account || !path || !parsedIn || minOut === undefined || !inToken || !outToken) return;
    const receipt = await swapTx.run(`Swap ${inToken.symbol} → ${outToken.symbol}`, () =>
      swapTx.writeContractAsync({
        address: deployment.router,
        abi: ROUTER_ABI,
        functionName: 'swapExactTokensForTokens',
        args: [parsedIn, minOut, path as Address[], account, deadlineFromNow(deadlineMinutes)],
      }),
    );
    if (receipt) setAmountIn('');
  };

  const handleFlip = () => {
    setTokenIn(tokenOut);
    setTokenOut(tokenIn);
    setAmountIn('');
  };

  const needsApproval = allowance !== undefined && parsedIn !== undefined && allowance < parsedIn;

  const renderAction = () => {
    if (!account) return <ConnectButton fullWidth />;
    if (isWrongNetwork || !deployment) return <Button fullWidth disabled variant="secondary">Unsupported network</Button>;
    if (!inToken || !outToken) return <Button fullWidth disabled variant="secondary">Select tokens</Button>;
    if (inToken.address === outToken.address) return <Button fullWidth disabled variant="secondary">Select two different tokens</Button>;
    if (pair.notCreated) return <Button fullWidth disabled variant="secondary">No pool for this pair</Button>;
    if (!amountIn || parsedIn === 0n) return <Button fullWidth disabled variant="secondary">Enter an amount</Button>;
    if (isTyping || (isQuoting && !amounts)) return <Button fullWidth disabled variant="secondary">Calculating…</Button>;
    if (quoteFailed || amountOut === undefined || amountOut === 0n)
      return <Button fullWidth disabled variant="secondary">Insufficient liquidity</Button>;
    if (balanceIn !== undefined && parsedIn !== undefined && parsedIn > balanceIn)
      return <Button fullWidth disabled variant="secondary">Insufficient {inToken.symbol} balance</Button>;
    if (needsApproval)
      return (
        <Button fullWidth disabled={isApproving} onClick={() => approve(inToken.address, deployment.router, parsedIn!, inToken.symbol)}>
          {isApproving ? `Approving ${inToken.symbol}…` : `Approve ${inToken.symbol}`}
        </Button>
      );
    const highImpact = impactBps !== undefined && impactBps >= 500n;
    return (
      <Button fullWidth onClick={handleSwap} disabled={swapTx.isBusy} variant={highImpact ? 'secondary' : 'primary'}>
        {swapTx.isBusy ? 'Swapping…' : highImpact ? 'Swap anyway (high price impact)' : 'Swap'}
      </Button>
    );
  };

  return (
    <div className="max-w-xl mx-auto w-full mt-10">
      <Card heavyShadow className="bg-[#FFF4E0]">
        <div className="flex flex-wrap gap-3 justify-between items-center mb-6">
          <h2 className="text-3xl font-black uppercase tracking-tight">Swap</h2>
          <SettingsBar />
        </div>

        <div className="flex flex-col relative">
          <TokenInput
            label="You pay"
            amount={amountIn}
            onAmountChange={setAmountIn}
            address={tokenIn}
            onAddressChange={setTokenIn}
            balance={balanceIn}
            decimals={inToken?.decimals}
            symbol={inToken?.symbol}
            onMax={() => inToken && balanceIn !== undefined && setAmountIn(formatUnits(balanceIn, inToken.decimals))}
          />

          <div className="absolute left-1/2 top-[calc(50%-8px)] -translate-x-1/2 -translate-y-1/2 z-10">
            <button
              type="button"
              aria-label="Flip tokens"
              onClick={handleFlip}
              className="w-12 h-12 flex items-center justify-center bg-[#CCFF00] border-[3px] border-black hover:bg-[#b8e600] active:translate-y-1 active:translate-x-1 shadow-[4px_4px_0px_rgba(0,0,0,1)] active:shadow-none transition-all cursor-pointer"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="black" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="m3 16 4 4 4-4" />
                <path d="M7 20V4" />
                <path d="m21 8-4-4-4 4" />
                <path d="M17 4v16" />
              </svg>
            </button>
          </div>

          <TokenInput
            label="You receive"
            amount={amountOut !== undefined && outToken && !isTyping ? formatUnits(amountOut, outToken.decimals) : ''}
            readOnly
            address={tokenOut}
            onAddressChange={setTokenOut}
            balance={balanceOut}
            decimals={outToken?.decimals}
            symbol={outToken?.symbol}
          />
        </div>

        {inToken && outToken && amountOut !== undefined && parsedIn !== undefined && !isTyping && (
          <dl className="bg-white border-[3px] border-black p-3 mb-6 grid grid-cols-2 gap-y-1 text-sm">
            <dt className="font-bold uppercase">Rate</dt>
            <dd className="text-right font-mono">
              1 {inToken.symbol} = {midPrice !== undefined ? midPrice.toPrecision(6) : '—'} {outToken.symbol}
            </dd>
            <dt className="font-bold uppercase">Price impact</dt>
            <dd
              className={`text-right font-mono font-bold ${
                impactBps === undefined ? '' : impactBps >= 500n ? 'text-red-600' : impactBps >= 100n ? 'text-orange-500' : 'text-green-700'
              }`}
            >
              {impactBps !== undefined ? formatBps(impactBps) : '—'}
            </dd>
            <dt className="font-bold uppercase">Minimum received</dt>
            <dd className="text-right font-mono">
              {formatAmount(minOut, outToken.decimals, 6)} {outToken.symbol}
            </dd>
            <dt className="font-bold uppercase">LP fee (0.3%)</dt>
            <dd className="text-right font-mono">
              {formatAmount((parsedIn * 3n) / 1000n, inToken.decimals, 6)} {inToken.symbol}
            </dd>
          </dl>
        )}

        {renderAction()}
      </Card>
    </div>
  );
}
