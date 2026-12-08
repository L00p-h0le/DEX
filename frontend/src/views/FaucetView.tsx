import { useConnection, useChainId, useReadContracts } from 'wagmi';
import { anvil } from 'wagmi/chains';
import { toast } from 'react-hot-toast';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { ConnectButton } from '../components/ConnectButton';
import { FAUCET_TOKEN_ABI } from '../constants/abi';
import { useDeployment } from '../hooks/useDeployment';
import { useTokenBalance } from '../hooks/useERC20';
import { useTx } from '../hooks/useTx';
import type { Token } from '../config/deployments';
import { formatAmount, shortAddress } from '../utils/format';

export function FaucetView() {
  const { address: account } = useConnection();
  const chainId = useChainId();
  const { deployment } = useDeployment();
  const tokens = deployment?.tokens ?? [];

  return (
    <div className="max-w-xl mx-auto w-full mt-10">
      <Card heavyShadow className="bg-[#E0F4FF]">
        <h2 className="text-3xl font-black uppercase tracking-tight mb-1">Faucet</h2>
        <p className="text-sm font-bold text-gray-600 mb-6">
          Free test tokens. Each address can claim each token once per hour.
        </p>

        <div className="flex flex-col gap-4">
          {!account && <ConnectButton fullWidth />}
          {account && chainId === anvil.id && <AnvilEthRow account={account} />}
          {account && tokens.map((t) => <FaucetRow key={t.address} token={t} account={account} />)}
          {tokens.length === 0 && (
            <div className="p-4 bg-white border-[3px] border-black text-center font-bold">
              UNIDEX isn&apos;t deployed on this network ({chainId}).
            </div>
          )}
        </div>
      </Card>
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
  // eslint-disable-next-line react-hooks/purity -- rendering a countdown snapshot; refreshed every block
  const secondsLeft = Math.max(0, availableAt - Math.floor(Date.now() / 1000));

  const claim = () =>
    tx.run(`Claim ${token.symbol}`, () =>
      tx.writeContractAsync({ address: token.address, abi: FAUCET_TOKEN_ABI, functionName: 'faucet', args: [account] }),
    );

  const copy = async () => {
    await navigator.clipboard.writeText(token.address);
    toast.success(`${token.symbol} address copied`);
  };

  return (
    <div className="flex justify-between items-center gap-4 bg-white border-[3px] border-black p-4">
      <div className="min-w-0">
        <div className="font-black text-xl">{token.symbol}</div>
        <div className="text-xs font-bold text-gray-500 uppercase">{token.name}</div>
        <div className="text-xs font-mono mt-1">Balance: {formatAmount(balance, token.decimals)}</div>
        <button
          type="button"
          onClick={copy}
          className="mt-1 text-xs font-mono font-bold bg-gray-100 px-2 py-0.5 border-2 border-black hover:bg-neo-primary"
        >
          {shortAddress(token.address)} ⧉
        </button>
      </div>
      <Button onClick={claim} disabled={tx.isBusy || secondsLeft > 0}>
        {tx.isBusy
          ? 'Claiming…'
          : secondsLeft > 0
            ? `Again in ${Math.ceil(secondsLeft / 60)}m`
            : `Claim ${faucetAmount !== undefined ? formatAmount(faucetAmount, token.decimals) : ''}`}
      </Button>
    </div>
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
    <div className="flex justify-between items-center bg-white border-[3px] border-black p-4">
      <div>
        <div className="font-black text-xl">ETH</div>
        <div className="text-xs font-bold text-gray-500 uppercase">Native gas, local Anvil only</div>
      </div>
      <Button onClick={mint}>Set 1000 ETH</Button>
    </div>
  );
}
