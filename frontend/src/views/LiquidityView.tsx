import { useState } from 'react';
import { formatUnits, type Address } from 'viem';
import { useConnection } from 'wagmi';
import { TokenInput } from '../components/TokenInput';
import { AddressInput } from '../components/AddressInput';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { ConnectButton } from '../components/ConnectButton';
import { SettingsBar } from '../components/SettingsBar';
import { ROUTER_ABI } from '../constants/abi';
import { useDeployment } from '../hooks/useDeployment';
import { useToken } from '../hooks/useToken';
import { usePair } from '../hooks/usePair';
import { useAllowance, useApprove, useTokenBalance } from '../hooks/useERC20';
import { useTx } from '../hooks/useTx';
import { deadlineFromNow, useSettings } from '../hooks/useSettings';
import { applySlippage, estimateLiquidityMinted, formatBps, poolShareBps, quote } from '../utils/amm';
import { formatAmount, parseAmount, sanitizeAmountInput } from '../utils/format';

const LP_DECIMALS = 18;

export function LiquidityView() {
  const [tab, setTab] = useState<'add' | 'remove'>('add');

  return (
    <div className="max-w-xl mx-auto w-full mt-10">
      <Card heavyShadow className="bg-[#E0F4FF]">
        <div className="flex flex-wrap gap-3 justify-between items-center mb-4">
          <h2 className="text-3xl font-black uppercase tracking-tight">Liquidity</h2>
          <div role="tablist" className="flex bg-white border-2 border-black overflow-hidden">
            {(['add', 'remove'] as const).map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                type="button"
                className={`px-4 py-1 text-sm font-bold uppercase ${tab === t ? 'bg-[#FF90E8]' : 'bg-white hover:bg-gray-100'}`}
                onClick={() => setTab(t)}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <div className="mb-6">
          <SettingsBar />
        </div>
        {tab === 'add' ? <AddLiquidity /> : <RemoveLiquidity />}
      </Card>
    </div>
  );
}

function AddLiquidity() {
  const { address: account } = useConnection();
  const { deployment, isWrongNetwork } = useDeployment();
  const { slippageBps, deadlineMinutes } = useSettings();

  const [tokenA, setTokenA] = useState('');
  const [tokenB, setTokenB] = useState('');
  // Uniswap-interface pattern: store only what the user typed; derive the other side.
  const [independent, setIndependent] = useState<'A' | 'B'>('A');
  const [typedA, setTypedA] = useState('');
  const [typedB, setTypedB] = useState('');

  const { token: tA } = useToken(tokenA);
  const { token: tB } = useToken(tokenB);
  const pair = usePair(tA?.address, tB?.address);
  const hasLiquidity = !!pair.reserveA && !!pair.reserveB;

  const parsedTypedA = tA ? parseAmount(typedA, tA.decimals) : undefined;
  const parsedTypedB = tB ? parseAmount(typedB, tB.decimals) : undefined;

  // When the pool has liquidity, the non-edited side follows the pool ratio
  let amountA = parsedTypedA;
  let amountB = parsedTypedB;
  if (hasLiquidity) {
    if (independent === 'A') amountB = parsedTypedA ? quote(parsedTypedA, pair.reserveA!, pair.reserveB!) : undefined;
    else amountA = parsedTypedB ? quote(parsedTypedB, pair.reserveB!, pair.reserveA!) : undefined;
  }
  const displayA = hasLiquidity && independent === 'B' ? (amountA !== undefined && tA ? formatUnits(amountA, tA.decimals) : '') : typedA;
  const displayB = hasLiquidity && independent === 'A' ? (amountB !== undefined && tB ? formatUnits(amountB, tB.decimals) : '') : typedB;

  const { data: balanceA } = useTokenBalance(tA?.address, account);
  const { data: balanceB } = useTokenBalance(tB?.address, account);
  const { data: allowanceA } = useAllowance(tA?.address, account, deployment?.router);
  const { data: allowanceB } = useAllowance(tB?.address, account, deployment?.router);
  const { approve, isBusy: isApproving } = useApprove();
  const addTx = useTx();

  const estimatedLP =
    amountA && amountB
      ? estimateLiquidityMinted(amountA, amountB, pair.reserveA ?? 0n, pair.reserveB ?? 0n, pair.totalSupply ?? 0n)
      : 0n;
  const shareBps = poolShareBps(estimatedLP, (pair.totalSupply ?? 0n) + estimatedLP);

  const handleAdd = async () => {
    if (!deployment || !account || !tA || !tB || !amountA || !amountB) return;
    const receipt = await addTx.run(`Add ${tA.symbol}/${tB.symbol} liquidity`, () =>
      addTx.writeContractAsync({
        address: deployment.router,
        abi: ROUTER_ABI,
        functionName: 'addLiquidity',
        args: [
          tA.address,
          tB.address,
          amountA,
          amountB,
          applySlippage(amountA, slippageBps),
          applySlippage(amountB, slippageBps),
          account,
          deadlineFromNow(deadlineMinutes),
        ],
      }),
    );
    if (receipt) {
      setTypedA('');
      setTypedB('');
    }
  };

  const renderAction = () => {
    if (!account) return <ConnectButton fullWidth />;
    if (isWrongNetwork || !deployment) return <Button fullWidth disabled variant="secondary">Unsupported network</Button>;
    if (!tA || !tB) return <Button fullWidth disabled variant="secondary">Select tokens</Button>;
    if (tA.address === tB.address) return <Button fullWidth disabled variant="secondary">Select two different tokens</Button>;
    if (!amountA || !amountB) return <Button fullWidth disabled variant="secondary">Enter amounts</Button>;
    if (balanceA !== undefined && amountA > balanceA) return <Button fullWidth disabled variant="secondary">Insufficient {tA.symbol}</Button>;
    if (balanceB !== undefined && amountB > balanceB) return <Button fullWidth disabled variant="secondary">Insufficient {tB.symbol}</Button>;
    if (allowanceA !== undefined && allowanceA < amountA)
      return (
        <Button fullWidth disabled={isApproving} onClick={() => approve(tA.address, deployment.router, amountA, tA.symbol)}>
          {isApproving ? `Approving ${tA.symbol}…` : `Approve ${tA.symbol}`}
        </Button>
      );
    if (allowanceB !== undefined && allowanceB < amountB)
      return (
        <Button fullWidth disabled={isApproving} onClick={() => approve(tB.address, deployment.router, amountB, tB.symbol)}>
          {isApproving ? `Approving ${tB.symbol}…` : `Approve ${tB.symbol}`}
        </Button>
      );
    if (estimatedLP === 0n) return <Button fullWidth disabled variant="secondary">Deposit too small</Button>;
    return (
      <Button fullWidth onClick={handleAdd} disabled={addTx.isBusy}>
        {addTx.isBusy ? 'Adding…' : pair.notCreated ? 'Create pool & add liquidity' : 'Add liquidity'}
      </Button>
    );
  };

  return (
    <div className="flex flex-col gap-2">
      <TokenInput
        label="Token A"
        amount={displayA}
        onAmountChange={(v) => {
          setTypedA(v);
          setIndependent('A');
        }}
        address={tokenA}
        onAddressChange={setTokenA}
        balance={balanceA}
        decimals={tA?.decimals}
        symbol={tA?.symbol}
      />
      <div className="text-center font-black text-2xl -my-2" aria-hidden>
        +
      </div>
      <TokenInput
        label="Token B"
        amount={displayB}
        onAmountChange={(v) => {
          setTypedB(v);
          setIndependent('B');
        }}
        address={tokenB}
        onAddressChange={setTokenB}
        balance={balanceB}
        decimals={tB?.decimals}
        symbol={tB?.symbol}
      />

      {tA && tB && !hasLiquidity && !pair.isLoading && (
        <p className="border-[3px] border-black bg-neo-primary p-3 text-sm font-bold">
          {pair.notCreated ? 'This pool does not exist yet.' : 'This pool is empty.'} You are the first liquidity provider: the ratio
          you deposit sets the starting price. Arbitrageurs will trade against a mispriced pool.
        </p>
      )}

      {amountA && amountB && estimatedLP > 0n && (
        <dl className="bg-white border-[3px] border-black p-3 mb-2 grid grid-cols-2 gap-y-1 text-sm">
          <dt className="font-bold uppercase">Est. LP tokens</dt>
          <dd className="text-right font-mono">{formatAmount(estimatedLP, LP_DECIMALS, 6)}</dd>
          <dt className="font-bold uppercase">Pool share</dt>
          <dd className="text-right font-mono">{formatBps(shareBps)}</dd>
          <dt className="font-bold uppercase">Min deposited</dt>
          <dd className="text-right font-mono">
            {formatAmount(applySlippage(amountA, slippageBps), tA!.decimals)} {tA!.symbol} /{' '}
            {formatAmount(applySlippage(amountB, slippageBps), tB!.decimals)} {tB!.symbol}
          </dd>
        </dl>
      )}

      {renderAction()}
    </div>
  );
}

function RemoveLiquidity() {
  const { address: account } = useConnection();
  const { deployment, isWrongNetwork } = useDeployment();
  const { slippageBps, deadlineMinutes } = useSettings();

  const [tokenA, setTokenA] = useState('');
  const [tokenB, setTokenB] = useState('');
  const [liquidity, setLiquidity] = useState('');

  const { token: tA } = useToken(tokenA);
  const { token: tB } = useToken(tokenB);
  const pair = usePair(tA?.address, tB?.address);

  const { data: lpBalance } = useTokenBalance(pair.pairAddress, account);
  const { data: lpAllowance } = useAllowance(pair.pairAddress, account, deployment?.router);
  const { approve, isBusy: isApproving } = useApprove();
  const removeTx = useTx();

  const parsedLiquidity = parseAmount(liquidity, LP_DECIMALS);
  const canEstimate = !!parsedLiquidity && !!pair.totalSupply && pair.reserveA !== undefined && pair.reserveB !== undefined;
  const estA = canEstimate ? (parsedLiquidity! * pair.reserveA!) / pair.totalSupply! : 0n;
  const estB = canEstimate ? (parsedLiquidity! * pair.reserveB!) / pair.totalSupply! : 0n;

  const setPercent = (pct: bigint) => {
    if (lpBalance === undefined) return;
    setLiquidity(formatUnits((lpBalance * pct) / 100n, LP_DECIMALS));
  };

  const handleRemove = async () => {
    if (!deployment || !account || !tA || !tB || !parsedLiquidity) return;
    const receipt = await removeTx.run(`Remove ${tA.symbol}/${tB.symbol} liquidity`, () =>
      removeTx.writeContractAsync({
        address: deployment.router,
        abi: ROUTER_ABI,
        functionName: 'removeLiquidity',
        args: [
          tA.address,
          tB.address,
          parsedLiquidity,
          applySlippage(estA, slippageBps),
          applySlippage(estB, slippageBps),
          account,
          deadlineFromNow(deadlineMinutes),
        ],
      }),
    );
    if (receipt) setLiquidity('');
  };

  const renderAction = () => {
    if (!account) return <ConnectButton fullWidth />;
    if (isWrongNetwork || !deployment) return <Button fullWidth disabled variant="secondary">Unsupported network</Button>;
    if (!tA || !tB) return <Button fullWidth disabled variant="secondary">Select tokens</Button>;
    if (pair.notCreated) return <Button fullWidth disabled variant="secondary">Pool not found</Button>;
    if (!parsedLiquidity) return <Button fullWidth disabled variant="secondary">Enter amount</Button>;
    if (lpBalance !== undefined && parsedLiquidity > lpBalance) return <Button fullWidth disabled variant="secondary">Insufficient LP balance</Button>;
    if (lpAllowance !== undefined && lpAllowance < parsedLiquidity && pair.pairAddress)
      return (
        <Button fullWidth disabled={isApproving} onClick={() => approve(pair.pairAddress as Address, deployment.router, parsedLiquidity, 'LP token')}>
          {isApproving ? 'Approving LP token…' : 'Approve LP token'}
        </Button>
      );
    return (
      <Button fullWidth onClick={handleRemove} disabled={removeTx.isBusy}>
        {removeTx.isBusy ? 'Removing…' : 'Remove liquidity'}
      </Button>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-4">
        <div className="flex-1 min-w-0">
          <span className="text-sm font-bold uppercase tracking-widest text-gray-500 mb-1 block">Token A</span>
          <AddressInput value={tokenA} onChange={setTokenA} label="Token A" />
        </div>
        <div className="flex-1 min-w-0">
          <span className="text-sm font-bold uppercase tracking-widest text-gray-500 mb-1 block">Token B</span>
          <AddressInput value={tokenB} onChange={setTokenB} label="Token B" />
        </div>
      </div>

      <div>
        <div className="flex justify-between items-center mb-1">
          <label htmlFor="lp-amount" className="text-sm font-bold uppercase tracking-widest text-gray-500">
            LP tokens to remove
          </label>
          {account && <span className="text-xs font-bold uppercase">Balance: {formatAmount(lpBalance, LP_DECIMALS, 6)}</span>}
        </div>
        <input
          id="lp-amount"
          type="text"
          inputMode="decimal"
          className="neo-input w-full text-2xl font-bold bg-white mb-2"
          placeholder="0.0"
          value={liquidity}
          onChange={(e) => {
            const v = sanitizeAmountInput(e.target.value);
            if (v !== null) setLiquidity(v);
          }}
        />
        <div className="flex gap-2">
          {[25n, 50n, 75n, 100n].map((pct) => (
            <button
              key={pct.toString()}
              type="button"
              onClick={() => setPercent(pct)}
              disabled={!lpBalance}
              className="flex-1 bg-white border-2 border-black text-xs font-bold py-1 hover:bg-gray-100 disabled:opacity-50"
            >
              {pct.toString()}%
            </button>
          ))}
        </div>
      </div>

      {tA && tB && canEstimate && (
        <dl className="bg-white border-[3px] border-black p-3 grid grid-cols-2 gap-y-1 text-sm">
          <dt className="font-bold uppercase">You receive (est.)</dt>
          <dd className="text-right font-mono">
            {formatAmount(estA, tA.decimals)} {tA.symbol} + {formatAmount(estB, tB.decimals)} {tB.symbol}
          </dd>
          <dt className="font-bold uppercase">Minimum</dt>
          <dd className="text-right font-mono">
            {formatAmount(applySlippage(estA, slippageBps), tA.decimals)} {tA.symbol} +{' '}
            {formatAmount(applySlippage(estB, slippageBps), tB.decimals)} {tB.symbol}
          </dd>
        </dl>
      )}

      {renderAction()}
    </div>
  );
}
