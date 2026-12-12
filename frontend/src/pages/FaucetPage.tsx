import { Link } from 'react-router';
import { useChainId, useConnection, useReadContracts } from 'wagmi';
import { anvil } from 'wagmi/chains';
import { toast } from 'react-hot-toast';
import { ArrowRight } from '@phosphor-icons/react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/layout/PageHeader';
import { TokenLogo } from '../components/token/TokenLogo';
import { WalletButton } from '../components/wallet/WalletButton';
import { FAUCET_TOKEN_ABI } from '../constants/abi';
import type { Token } from '../config/deployments';
import { useDeployment } from '../hooks/useDeployment';
import { useTokenBalance } from '../hooks/useERC20';
import { useChainNow } from '../hooks/useChainNow';
import { useTx } from '../hooks/useTx';
import { formatAmount, shortAddress } from '../utils/format';

export function FaucetPage() {
  const { address: account } = useConnection();
  const chainId = useChainId();
  const { deployment } = useDeployment();
  const tokens = deployment?.tokens ?? [];

  return (
    <div className="max-w-2xl mx-auto">
      <PageHeader
        eyebrow="Get started"
        title="Faucet"
        description="Free test tokens for trying UNIDEX. Each address can claim each token once per hour."
      />

      <Card variant="bezel">
        {!account ? (
          <div className="flex flex-col items-start gap-3">
            <p className="m-0 font-semibold text-ink">Connect a wallet to claim test tokens.</p>
            <WalletButton />
          </div>
        ) : tokens.length === 0 ? (
          <p className="m-0 font-semibold text-ink">UNIDEX isn&apos;t deployed on this network (chain {chainId}).</p>
        ) : (
          <ul className="flex flex-col gap-3 m-0 p-0 list-none">
            {chainId === anvil.id && <AnvilEthRow account={account} />}
            {tokens.map((t) => (
              <FaucetRow key={t.address} token={t} account={account} />
            ))}
          </ul>
        )}
      </Card>

      <ol className="mt-8 grid gap-4 sm:grid-cols-3 list-none p-0">
        {[
          ['1', 'Claim tokens', 'Grab USDC, WBTC and WETH here.'],
          ['2', 'Swap', 'Trade them on the Swap page.'],
          ['3', 'Provide liquidity', 'Deposit a pair and earn fees.'],
        ].map(([n, title, body]) => (
          <li key={n} className="rounded-2xl border border-line bg-surface shadow-card p-5">
            <span className="inline-grid size-7 place-items-center rounded-lg bg-primary-soft text-primary font-mono text-xs font-bold mb-3">{n}</span>
            <p className="m-0 mb-1 font-semibold text-ink">{title}</p>
            <p className="m-0 text-sm text-muted">{body}</p>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-center">
        <Link to="/swap?in=USDC&out=WETH" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline no-underline">
          <span>Ready? Swap USDC to WETH</span>
          <ArrowRight size={14} weight="bold" aria-hidden />
        </Link>
      </p>
    </div>
  );
}

function FaucetRow({ token, account }: { token: Token; account: `0x${string}` }) {
  const tx = useTx();
  const { data: balance } = useTokenBalance(token.address, account);
  const { data } = useReadContracts({
    allowFailure: false,
    contracts: [
      { address: token.address, abi: FAUCET_TOKEN_ABI, functionName: 'lastDrip', args: [account] },
      { address: token.address, abi: FAUCET_TOKEN_ABI, functionName: 'COOLDOWN' },
      { address: token.address, abi: FAUCET_TOKEN_ABI, functionName: 'faucetAmount' },
    ],
  });

  const [lastDrip, cooldown, faucetAmount] = data ?? [];
  const availableAt = lastDrip && cooldown ? Number(lastDrip + cooldown) : 0;
  // chain time, not wall time: Anvil's clock may have been advanced
  const now = useChainNow();
  const secondsLeft = now === undefined ? 0 : Math.max(0, availableAt - now);

  const claim = () =>
    tx.run(
      `Claim ${token.symbol}`,
      () => tx.writeContractAsync({ address: token.address, abi: FAUCET_TOKEN_ABI, functionName: 'faucet', args: [account] }),
      { modal: false },
    );

  const copy = async () => {
    await navigator.clipboard.writeText(token.address);
    toast.success(`${token.symbol} address copied`);
  };

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface-2/40 p-4">
      <div className="flex items-center gap-3 min-w-0">
        <TokenLogo symbol={token.symbol} address={token.address} size="lg" />
        <div className="min-w-0">
          <p className="m-0 font-display font-bold text-base text-ink">{token.symbol}</p>
          <p className="m-0 text-xs text-muted">
            {token.name} ·{' '}
            <button type="button" onClick={copy} className="font-mono hover:text-primary underline cursor-pointer" title="Copy address">
              {shortAddress(token.address)}
            </button>
          </p>
          <p className="m-0 mt-0.5 text-xs font-mono tabular text-muted">Balance {formatAmount(balance, token.decimals)}</p>
        </div>
      </div>
      <Button onClick={claim} loading={tx.isBusy} disabled={secondsLeft > 0} variant={secondsLeft > 0 ? 'secondary' : 'primary'}>
        {secondsLeft > 0
          ? `Again in ${Math.ceil(secondsLeft / 60)} min`
          : `Claim ${faucetAmount !== undefined ? formatAmount(faucetAmount, token.decimals) : ''} ${token.symbol}`}
      </Button>
    </li>
  );
}

/** Local Anvil only: top up native ETH for gas via anvil_setBalance. */
function AnvilEthRow({ account }: { account: `0x${string}` }) {
  const mint = async () => {
    try {
      const res = await fetch('http://127.0.0.1:8545', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', method: 'anvil_setBalance', params: [account, '0x3635c9adc5dea00000'], id: 1 }),
      });
      if (!res.ok) throw new Error('RPC failed');
      toast.success('Balance set to 1000 ETH');
    } catch {
      toast.error('Failed to reach Anvil at 127.0.0.1:8545');
    }
  };
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface-2/70 p-4">
      <div>
        <p className="m-0 font-display font-bold text-base text-ink">ETH</p>
        <p className="m-0 text-xs text-muted">Native gas · local Anvil only</p>
      </div>
      <Button variant="outline" onClick={mint}>
        Set 1000 ETH
      </Button>
    </li>
  );
}
