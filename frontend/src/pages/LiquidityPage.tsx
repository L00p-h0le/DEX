import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { formatUnits, parseSignature, type Address, type Hex } from 'viem';
import { useConnection, useReadContract, useSignTypedData } from 'wagmi';
import { toast } from 'react-hot-toast';
import { Plus, Warning } from '@phosphor-icons/react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge, Row, SegmentedControl, Skeleton } from '../components/ui/misc';
import { DetailsToggle, OverlayPanel, STEP_BADGE, SummaryRow } from '../components/ui/SummaryRow';
import { QuotePlaceholder } from '../components/SwapDetails';
import { PageHeader } from '../components/layout/PageHeader';
import { TokenAmountInput } from '../components/token/TokenAmountInput';
import { TokenPicker } from '../components/token/TokenPicker';
import { TokenLogo } from '../components/token/TokenLogo';
import { SettingsPopover } from '../components/SettingsPopover';
import { WalletButton } from '../components/wallet/WalletButton';
import { PAIR_ABI, ROUTER_ABI } from '../constants/abi';
import type { Token } from '../config/deployments';
import { useDeployment } from '../hooks/useDeployment';
import { useToken } from '../hooks/useToken';
import { useTokenList } from '../hooks/useTokenList';
import { usePair, type PairState } from '../hooks/usePair';
import { useAllowance, useApprove, useTokenBalance } from '../hooks/useERC20';
import { useTx } from '../hooks/useTx';
import { useDeadline, useNowSeconds, useSettings } from '../hooks/useSettings';
import { applySlippage, estimateLiquidityMinted, formatBps, poolShareBps, quote } from '../utils/amm';
import { formatAmount, parseAmount, sanitizeAmountInput, trimDecimals } from '../utils/format';
import { getErrorMessage } from '../utils/errors';
import { lpPermitTypedData } from '../utils/permit';
import { cx } from '../utils/cx';

const LP_DECIMALS = 18;
type Tab = 'add' | 'remove';

export function LiquidityPage() {
  const { address: account } = useConnection();
  const { resolve, toParam } = useTokenList();
  const [params, setParams] = useSearchParams();

  const tab: Tab = params.get('tab') === 'remove' ? 'remove' : 'add';
  const aAddr = resolve(params.get('a'));
  const bAddr = resolve(params.get('b'));

  const update = (patch: { a?: string; b?: string; tab?: Tab }) => {
    const next = new URLSearchParams();
    const a = toParam(patch.a ?? aAddr);
    const b = toParam(patch.b ?? bAddr);
    if (a) next.set('a', a);
    if (b) next.set('b', b);
    const t = patch.tab ?? tab;
    if (t === 'remove') next.set('tab', 'remove');
    setParams(next, { replace: true });
  };
  const selectA = (addr: Address) => (addr === bAddr ? update({ a: addr, b: aAddr }) : update({ a: addr }));
  const selectB = (addr: Address) => (addr === aAddr ? update({ a: bAddr, b: addr }) : update({ b: addr }));

  const { token: tA } = useToken(aAddr);
  const { token: tB } = useToken(bAddr);
  const pair = usePair(tA?.address, tB?.address);
  const { data: lpBalance } = useTokenBalance(pair.pairAddress, account);

  return (
    <div>
      <PageHeader
        eyebrow="Earn"
        title="Liquidity"
        description="Deposit both tokens of a pair to earn 0.3% of every trade through it, paid pro-rata to LP token holders."
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[25rem_22rem] lg:justify-between items-start">
        {/*
          Compact and fixed-size, like the swap card. Both tabs stay mounted in one grid cell (the
          hidden one invisible and inert), so the card is always as tall as the taller tab.
        */}
        <Card variant="bezel" padded={false} innerClassName="relative flex flex-col p-4" className="w-full max-w-[25rem]">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <TokenPicker token={tA} onChange={selectA} otherToken={bAddr} label="Token A" />
              <Plus size={16} weight="bold" aria-hidden className="text-muted" />
              <TokenPicker token={tB} onChange={selectB} otherToken={aAddr} label="Token B" />
            </div>
            <SettingsPopover />
          </div>

          <div className="mb-3">
            <SegmentedControl<Tab>
              label="Liquidity action"
              value={tab}
              onChange={(t) => update({ tab: t })}
              segments={[
                { value: 'add', label: 'Add' },
                { value: 'remove', label: 'Remove' },
              ]}
            />
          </div>

          <div className="grid flex-1 grid-cols-[minmax(0,1fr)]">
            <TabPane active={tab === 'add'}>
              <AddLiquidity tA={tA} tB={tB} pair={pair} selectA={selectA} selectB={selectB} />
            </TabPane>
            <TabPane active={tab === 'remove'}>
              <RemoveLiquidity tA={tA} tB={tB} pair={pair} lpBalance={lpBalance} />
            </TabPane>
          </div>
        </Card>

        <PoolOverview tA={tA} tB={tB} pair={pair} lpBalance={lpBalance} />
      </div>
    </div>
  );
}

/** One tab's content, stacked in the shared grid cell; the inactive one keeps its space, unseen. */
function TabPane({ active, children }: { active: boolean; children: ReactNode }) {
  return (
    <div className={cx('[grid-area:1/1] flex flex-col', !active && 'invisible')} inert={!active} aria-hidden={!active || undefined}>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------- overview

function PoolOverview({ tA, tB, pair, lpBalance }: { tA?: Token; tB?: Token; pair: PairState; lpBalance?: bigint }) {
  if (!tA || !tB) {
    return (
      <Card variant="subtle">
        <p className="m-0 text-sm font-medium text-muted">Pick two tokens to see the pool.</p>
      </Card>
    );
  }

  const has = pair.reserveA !== undefined && pair.reserveB !== undefined && !!pair.totalSupply;
  const price = has && pair.reserveA! > 0n
    ? Number(formatUnits(pair.reserveB!, tB.decimals)) / Number(formatUnits(pair.reserveA!, tA.decimals))
    : undefined;
  const share = has && lpBalance !== undefined ? poolShareBps(lpBalance, pair.totalSupply!) : undefined;
  const ownedA = has && lpBalance ? (lpBalance * pair.reserveA!) / pair.totalSupply! : undefined;
  const ownedB = has && lpBalance ? (lpBalance * pair.reserveB!) / pair.totalSupply! : undefined;

  return (
    <Card variant="default" className="flex flex-col gap-4">
      <div className="flex items-center gap-2.5">
        <span className="flex -space-x-2">
          <TokenLogo symbol={tA.symbol} address={tA.address} />
          <TokenLogo symbol={tB.symbol} address={tB.address} />
        </span>
        <h2 className="m-0 text-lg font-semibold">
          {tA.symbol}/{tB.symbol}
        </h2>
        {pair.notCreated && <Badge tone="warning">New pool</Badge>}
      </div>

      {pair.isLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : pair.notCreated ? (
        <p className="m-0 text-sm text-muted">This pool doesn&apos;t exist yet. Adding liquidity will create it.</p>
      ) : (
        <dl className="m-0">
          <Row label={`${tA.symbol} pooled`}>{formatAmount(pair.reserveA, tA.decimals)}</Row>
          <Row label={`${tB.symbol} pooled`}>{formatAmount(pair.reserveB, tB.decimals)}</Row>
          <Row label="Price">
            1 {tA.symbol} = {price !== undefined ? price.toPrecision(6) : '—'} {tB.symbol}
          </Row>
          <Row label="LP supply">{formatAmount(pair.totalSupply, LP_DECIMALS)}</Row>
        </dl>
      )}

      {!!lpBalance && lpBalance > 0n && (
        <div className="rounded-xl border border-primary/20 bg-primary-soft p-3.5">
          <p className="m-0 mb-1.5 text-xs font-semibold text-primary">Your position</p>
          <dl className="m-0">
            <Row label="LP tokens">{formatAmount(lpBalance, LP_DECIMALS, 6)}</Row>
            <Row label="Pool share">{share !== undefined ? formatBps(share) : '—'}</Row>
            <Row label={tA.symbol}>{formatAmount(ownedA, tA.decimals)}</Row>
            <Row label={tB.symbol}>{formatAmount(ownedB, tB.decimals)}</Row>
          </dl>
        </div>
      )}
    </Card>
  );
}

// --------------------------------------------------------------------- add

function AddLiquidity({
  tA,
  tB,
  pair,
  selectA,
  selectB,
}: {
  tA?: Token;
  tB?: Token;
  pair: PairState;
  selectA: (a: Address) => void;
  selectB: (a: Address) => void;
}) {
  const { address: account } = useConnection();
  const { deployment, isWrongNetwork } = useDeployment();
  const { slippageBps } = useSettings();
  const newDeadline = useDeadline();

  // Uniswap-interface pattern: store only what the user typed; derive the other side.
  const [independent, setIndependent] = useState<'A' | 'B'>('A');
  const [typedA, setTypedA] = useState('');
  const [typedB, setTypedB] = useState('');

  const hasLiquidity = !!pair.reserveA && !!pair.reserveB;
  const parsedTypedA = tA ? parseAmount(typedA, tA.decimals) : undefined;
  const parsedTypedB = tB ? parseAmount(typedB, tB.decimals) : undefined;

  let amountA = parsedTypedA;
  let amountB = parsedTypedB;
  if (hasLiquidity) {
    if (independent === 'A') amountB = parsedTypedA ? quote(parsedTypedA, pair.reserveA!, pair.reserveB!) : undefined;
    else amountA = parsedTypedB ? quote(parsedTypedB, pair.reserveB!, pair.reserveA!) : undefined;
  }
  const displayA = hasLiquidity && independent === 'B' ? (amountA !== undefined && tA ? trimDecimals(formatUnits(amountA, tA.decimals)) : '') : typedA;
  const displayB = hasLiquidity && independent === 'A' ? (amountB !== undefined && tB ? trimDecimals(formatUnits(amountB, tB.decimals)) : '') : typedB;

  const { data: balanceA } = useTokenBalance(tA?.address, account);
  const { data: balanceB } = useTokenBalance(tB?.address, account);
  const { data: allowanceA } = useAllowance(tA?.address, account, deployment?.router);
  const { data: allowanceB } = useAllowance(tB?.address, account, deployment?.router);
  const { approve, isBusy: isApproving } = useApprove();
  const addTx = useTx();

  const estimatedLP =
    amountA && amountB ? estimateLiquidityMinted(amountA, amountB, pair.reserveA ?? 0n, pair.reserveB ?? 0n, pair.totalSupply ?? 0n) : 0n;
  const shareBps = poolShareBps(estimatedLP, (pair.totalSupply ?? 0n) + estimatedLP);

  const needA = allowanceA !== undefined && !!amountA && allowanceA < amountA;
  const needB = allowanceB !== undefined && !!amountB && allowanceB < amountB;

  // approve A → approve B → add, shown as a badge on the button. Approvals made here still count
  // as steps after they're done, so the numbering doesn't shift under the user.
  const [approvedHere, setApprovedHere] = useState<string[]>([]);
  const stepA = !!tA && (needA || approvedHere.includes(tA.address));
  const stepB = !!tB && (needB || approvedHere.includes(tB.address));
  const total = 1 + Number(stepA) + Number(stepB);
  const current = needA ? 1 : needB ? 1 + Number(stepA) : total;
  const step = total > 1 ? `${current}/${total}` : undefined;

  const [detailsOpen, setDetailsOpen] = useState(false);
  const newPool = !!tA && !!tB && !hasLiquidity && !pair.isLoading;
  const estimated = !!tA && !!tB && !!amountA && !!amountB && estimatedLP > 0n;

  const approveToken = async (token: Token, amount: bigint) => {
    if (!deployment) return;
    const receipt = await approve(token.address, deployment.router, amount, token.symbol);
    if (receipt) setApprovedHere((list) => [...list, token.address]);
  };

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
          newDeadline(),
        ],
      }),
    );
    if (receipt) {
      setTypedA('');
      setTypedB('');
      setApprovedHere([]);
    }
  };

  const action = (() => {
    if (!account) return <WalletButton fullWidth size="lg" />;
    const disabled = (label: string) => (
      <Button fullWidth size="lg" variant="secondary" disabled>
        {label}
      </Button>
    );
    if (isWrongNetwork || !deployment) return disabled('Unsupported network');
    if (!tA || !tB) return disabled('Select tokens');
    if (!amountA || !amountB) return disabled('Enter amounts');
    if (balanceA !== undefined && amountA > balanceA) return disabled(`Insufficient ${tA.symbol}`);
    if (balanceB !== undefined && amountB > balanceB) return disabled(`Insufficient ${tB.symbol}`);
    if (needA)
      return (
        <Button fullWidth size="lg" loading={isApproving} onClick={() => approveToken(tA, amountA)} data-step={step} className={STEP_BADGE}>
          Approve {tA.symbol}
        </Button>
      );
    if (needB)
      return (
        <Button fullWidth size="lg" loading={isApproving} onClick={() => approveToken(tB, amountB)} data-step={step} className={STEP_BADGE}>
          Approve {tB.symbol}
        </Button>
      );
    if (estimatedLP === 0n) return disabled('Deposit too small');
    return (
      <Button fullWidth size="lg" loading={addTx.isBusy} onClick={handleAdd} data-step={step} className={step ? STEP_BADGE : undefined}>
        {pair.notCreated ? 'Create pool & add liquidity' : 'Add liquidity'}
      </Button>
    );
  })();

  return (
    <>
      <div className="relative flex flex-col gap-1.5">
        <TokenAmountInput
          compact
          label="Deposit A"
          amount={displayA}
          onAmountChange={(v) => {
            setTypedA(v);
            setIndependent('A');
          }}
          token={tA}
          onTokenChange={selectA}
          otherToken={tB?.address}
          balance={balanceA}
        />
        <div aria-hidden className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 size-9 rounded-xl grid place-items-center bg-surface text-muted border border-line shadow-card">
          <Plus size={16} weight="bold" />
        </div>
        <TokenAmountInput
          compact
          label="Deposit B"
          amount={displayB}
          onAmountChange={(v) => {
            setTypedB(v);
            setIndependent('B');
          }}
          token={tB}
          onTokenChange={selectB}
          otherToken={tA?.address}
          balance={balanceB}
        />
      </div>

      <div className="mt-2.5">
        {newPool ? (
          <SummaryRow tone="warning">
            <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-ink">
              <Warning size={14} weight="fill" aria-hidden className="shrink-0 text-warning" />
              <span className="truncate">New pool: your deposit sets the price</span>
            </span>
            <DetailsToggle open={detailsOpen} onToggle={() => setDetailsOpen((v) => !v)} />
          </SummaryRow>
        ) : estimated ? (
          <SummaryRow>
            <span className="min-w-0 truncate font-mono text-xs tabular text-ink">≈ {formatAmount(estimatedLP, LP_DECIMALS, 6)} LP</span>
            <DetailsToggle open={detailsOpen} onToggle={() => setDetailsOpen((v) => !v)}>
              <span className="text-ink">{formatBps(shareBps)} of pool</span>
            </DetailsToggle>
          </SummaryRow>
        ) : (
          <QuotePlaceholder loading={!!tA && !!tB && pair.isLoading} text="Enter amounts to see your share of the pool" />
        )}
      </div>

      <div className="mt-auto pt-3">{action}</div>

      <OverlayPanel open={detailsOpen && (newPool || estimated)} title="Deposit details" onClose={() => setDetailsOpen(false)}>
        {newPool && (
          <p className="m-0 mb-3 rounded-xl border border-warning/30 bg-warning/10 text-ink p-3.5 text-sm">
            You are the first liquidity provider. The ratio you deposit sets the starting price, and arbitrageurs will trade against a
            mispriced pool at your expense.
          </p>
        )}
        {estimated && tA && tB && amountA && amountB ? (
          <dl className="m-0">
            <Row label="LP tokens (est.)">{formatAmount(estimatedLP, LP_DECIMALS, 6)}</Row>
            <Row label="Share of pool">{formatBps(shareBps)}</Row>
            <Row label={`Min ${tA.symbol} deposited`} hint={`Reverts if the pool ratio moves more than ${slippageBps / 100}% before your transaction lands.`}>
              {formatAmount(applySlippage(amountA, slippageBps), tA.decimals)}
            </Row>
            <Row label={`Min ${tB.symbol} deposited`} hint={`Reverts if the pool ratio moves more than ${slippageBps / 100}% before your transaction lands.`}>
              {formatAmount(applySlippage(amountB, slippageBps), tB.decimals)}
            </Row>
          </dl>
        ) : (
          <p className="m-0 text-sm text-muted">Enter amounts to see the LP tokens you would get.</p>
        )}
      </OverlayPanel>
    </>
  );
}

// ------------------------------------------------------------------ remove

/** EIP-2612 permit signature over the LP token, bound to the amount and deadline it was signed for. */
interface Permit {
  liquidity: bigint;
  deadline: bigint;
  v: number;
  r: Hex;
  s: Hex;
}

function RemoveLiquidity({ tA, tB, pair, lpBalance }: { tA?: Token; tB?: Token; pair: PairState; lpBalance?: bigint }) {
  const { address: account } = useConnection();
  const { chainId, deployment, isWrongNetwork } = useDeployment();
  const { slippageBps } = useSettings();
  const newDeadline = useDeadline();
  const now = useNowSeconds();
  const [liquidity, setLiquidity] = useState('');
  const [permit, setPermit] = useState<Permit>();
  const [useApproveFlow, setUseApproveFlow] = useState(false);
  const [signing, setSigning] = useState(false);
  const [approvedLP, setApprovedLP] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const { data: lpAllowance } = useAllowance(pair.pairAddress, account, deployment?.router);
  const { approve, isBusy: isApproving } = useApprove();
  const removeTx = useTx();
  const { mutateAsync: signTypedData } = useSignTypedData();
  const { data: nonce } = useReadContract({
    address: pair.pairAddress,
    abi: PAIR_ABI,
    functionName: 'nonces',
    args: account ? [account] : undefined,
    query: { enabled: !!pair.pairAddress && !!account },
  });

  const parsed = parseAmount(liquidity, LP_DECIMALS);
  const canEstimate = !!parsed && !!pair.totalSupply && pair.reserveA !== undefined && pair.reserveB !== undefined;
  const estA = canEstimate ? (parsed! * pair.reserveA!) / pair.totalSupply! : 0n;
  const estB = canEstimate ? (parsed! * pair.reserveB!) / pair.totalSupply! : 0n;
  const pct = parsed && lpBalance ? Number((parsed * 100n) / lpBalance) : 0;

  const setPercent = (p: number) => {
    if (lpBalance === undefined) return;
    setLiquidity(formatUnits((lpBalance * BigInt(p)) / 100n, LP_DECIMALS));
  };

  const needsApproval = lpAllowance !== undefined && !!parsed && lpAllowance < parsed;
  // a signature only counts for the exact amount it was signed for (expiry is checked on submit)
  const validPermit = permit && parsed === permit.liquidity ? permit : undefined;

  const handleSign = async () => {
    if (!account || !pair.pairAddress || !deployment || nonce === undefined || !parsed) return;
    setSigning(true);
    try {
      const deadline = newDeadline();
      const signature = await signTypedData(
        lpPermitTypedData({ chainId, pair: pair.pairAddress, owner: account, spender: deployment.router, value: parsed, nonce, deadline }),
      );
      const { r, s: sigS, v, yParity } = parseSignature(signature);
      setPermit({ liquidity: parsed, deadline, r, s: sigS, v: v !== undefined ? Number(v) : yParity + 27 });
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSigning(false);
    }
  };

  const handleRemove = async () => {
    if (!deployment || !account || !tA || !tB || !parsed) return;
    const minA = applySlippage(estA, slippageBps);
    const minB = applySlippage(estB, slippageBps);
    const label = `Remove ${tA.symbol}/${tB.symbol} liquidity`;
    if (needsApproval && validPermit && validPermit.deadline <= BigInt(now())) {
      setPermit(undefined);
      toast.error('Your signature expired. Sign again.');
      return;
    }
    const receipt = await removeTx.run(label, () =>
      needsApproval && validPermit
        ? removeTx.writeContractAsync({
            address: deployment.router,
            abi: ROUTER_ABI,
            functionName: 'removeLiquidityWithPermit',
            args: [tA.address, tB.address, parsed, minA, minB, account, validPermit.deadline, false, validPermit.v, validPermit.r, validPermit.s],
          })
        : removeTx.writeContractAsync({
            address: deployment.router,
            abi: ROUTER_ABI,
            functionName: 'removeLiquidity',
            args: [tA.address, tB.address, parsed, minA, minB, account, newDeadline()],
          }),
    );
    if (receipt) {
      setLiquidity('');
      setPermit(undefined);
      setApprovedLP(false);
    }
  };

  const approveLP = async () => {
    if (!pair.pairAddress || !deployment || !parsed) return;
    const receipt = await approve(pair.pairAddress, deployment.router, parsed, 'LP token');
    if (receipt) setApprovedLP(true);
  };

  // sign (or approve) → remove, shown as a badge on the button
  const step = needsApproval ? (validPermit ? '2/2' : '1/2') : approvedLP ? '2/2' : undefined;

  const action = (() => {
    if (!account) return <WalletButton fullWidth size="lg" />;
    const disabled = (label: string) => (
      <Button fullWidth size="lg" variant="secondary" disabled>
        {label}
      </Button>
    );
    if (isWrongNetwork || !deployment) return disabled('Unsupported network');
    if (!tA || !tB) return disabled('Select tokens');
    if (pair.notCreated) return disabled('Pool not found');
    if (!lpBalance) return disabled('No liquidity in this pool');
    if (!parsed) return disabled('Enter an amount');
    if (parsed > lpBalance) return disabled('Insufficient LP balance');
    if (needsApproval && pair.pairAddress && useApproveFlow)
      return (
        <Button fullWidth size="lg" loading={isApproving} onClick={approveLP} data-step={step} className={STEP_BADGE}>
          Approve LP token
        </Button>
      );
    if (needsApproval && !validPermit)
      return (
        <Button fullWidth size="lg" loading={signing} disabled={nonce === undefined} onClick={handleSign} data-step={step} className={STEP_BADGE}>
          Sign to remove (no gas)
        </Button>
      );
    return (
      <Button fullWidth size="lg" loading={removeTx.isBusy} onClick={handleRemove} data-step={step} className={step ? STEP_BADGE : undefined}>
        Remove liquidity
      </Button>
    );
  })();

  const permitNote = useApproveFlow
    ? 'Using an on-chain approval: removal takes two transactions.'
    : 'A permit is an off-chain EIP-2612 signature, so removal takes one transaction instead of two.';

  return (
    <>
      <div className="rounded-xl border border-line bg-surface-2/65 focus-within:border-primary focus-within:bg-surface transition-colors px-3.5 py-3">
        <div className="flex h-6 mb-1 justify-between items-center gap-3 text-xs font-medium text-muted">
          <label htmlFor="lp-amount" className="whitespace-nowrap">
            LP tokens to burn
          </label>
          <span className="min-w-0 truncate font-mono">Balance: {formatAmount(lpBalance, LP_DECIMALS, 6)}</span>
        </div>
        <input
          id="lp-amount"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          value={liquidity}
          onChange={(e) => {
            const v = sanitizeAmountInput(e.target.value);
            if (v !== null) setLiquidity(v);
          }}
          className={cx(
            'h-11 w-full bg-transparent font-display font-bold tracking-tight tabular text-ink focus:outline-none placeholder:text-muted/40',
            liquidity.length > 12 ? 'text-lg' : liquidity.length > 8 ? 'text-xl' : 'text-[1.75rem]',
          )}
        />
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={Math.min(100, pct)}
          disabled={!lpBalance}
          aria-label="Percent of your liquidity"
          onChange={(e) => setPercent(Number(e.target.value))}
          className="w-full mt-1.5 accent-[var(--primary)] cursor-pointer"
        />
        <div className="flex gap-2 mt-2">
          {[25, 50, 75, 100].map((p) => (
            <button
              key={p}
              type="button"
              disabled={!lpBalance}
              onClick={() => setPercent(p)}
              className="flex-1 py-1 rounded-lg border border-line bg-surface text-xs font-semibold text-ink hover:border-primary/40 hover:text-primary transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {p === 100 ? 'MAX' : `${p}%`}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-2.5">
        {tA && tB && canEstimate ? (
          <SummaryRow>
            <span className="min-w-0 truncate font-mono text-xs tabular text-ink">
              ≈ {formatAmount(estA, tA.decimals)} {tA.symbol} + {formatAmount(estB, tB.decimals)} {tB.symbol}
            </span>
            <DetailsToggle open={detailsOpen} onToggle={() => setDetailsOpen((v) => !v)} />
          </SummaryRow>
        ) : (
          <QuotePlaceholder loading={false} text="Enter an amount to see what you get back" />
        )}
      </div>

      <div className="mt-auto pt-3">
        {action}
        {/* one fixed line: how the LP token gets authorised, and the switch to the other way */}
        <p className="m-0 mt-2 h-4 truncate text-xs text-muted" title={needsApproval && account ? permitNote : undefined}>
          {needsApproval && account && (
            <>
              {useApproveFlow ? 'On-chain approval. ' : 'Gas-free permit signature. '}
              <button
                type="button"
                className="font-semibold text-primary hover:underline cursor-pointer"
                onClick={() => setUseApproveFlow((v) => !v)}
              >
                {useApproveFlow ? 'Sign a permit instead' : 'Approve on-chain instead'}
              </button>
            </>
          )}
        </p>
      </div>

      <OverlayPanel open={detailsOpen && !!tA && !!tB && canEstimate} title="Withdrawal details" onClose={() => setDetailsOpen(false)}>
        {tA && tB && (
          <dl className="m-0">
            <Row label={`${tA.symbol} (est.)`}>
              <span className="inline-flex items-center gap-1.5">
                {formatAmount(estA, tA.decimals)} <TokenLogo symbol={tA.symbol} address={tA.address} size="sm" />
              </span>
            </Row>
            <Row label={`${tB.symbol} (est.)`}>
              <span className="inline-flex items-center gap-1.5">
                {formatAmount(estB, tB.decimals)} <TokenLogo symbol={tB.symbol} address={tB.address} size="sm" />
              </span>
            </Row>
            <Row label={`Min ${tA.symbol}`} hint={`Reverts if you would receive less (slippage ${slippageBps / 100}%).`}>
              {formatAmount(applySlippage(estA, slippageBps), tA.decimals)}
            </Row>
            <Row label={`Min ${tB.symbol}`} hint={`Reverts if you would receive less (slippage ${slippageBps / 100}%).`}>
              {formatAmount(applySlippage(estB, slippageBps), tB.decimals)}
            </Row>
          </dl>
        )}
        {needsApproval && account && <p className="m-0 mt-3 text-xs text-muted">{permitNote}</p>}
      </OverlayPanel>
    </>
  );
}
