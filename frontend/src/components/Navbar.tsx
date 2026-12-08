import { useBalance, useConnection, useDisconnect } from 'wagmi';
import { ConnectButton } from './ConnectButton';
import { formatAmount, shortAddress } from '../utils/format';

export function Navbar() {
  const { address, isConnected, chain } = useConnection();
  const { disconnect } = useDisconnect();
  const { data: balance } = useBalance({ address });

  return (
    <header className="flex justify-between items-center py-6 px-4 sm:px-8 border-b-[3px] border-black bg-white neo-shadow mb-12">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-full bg-[#FF90E8] border-[3px] border-black" aria-hidden />
        <h1 className="text-2xl tracking-tighter m-0">UNIDEX</h1>
      </div>

      {isConnected && address ? (
        <div className="flex gap-4 items-center">
          {chain && <span className="neo-box px-3 py-2 text-xs font-bold uppercase hidden sm:block">{chain.name}</span>}
          <div className="neo-box px-4 py-2 font-mono text-sm hidden md:block">
            {balance ? `${formatAmount(balance.value, balance.decimals)} ${balance.symbol}` : '—'}
          </div>
          <button
            type="button"
            onClick={() => disconnect()}
            className="neo-box px-4 py-2 font-bold cursor-pointer hover:bg-neo-secondary hover:text-white transition-colors group"
          >
            <span className="block group-hover:hidden">{shortAddress(address)}</span>
            <span className="hidden group-hover:block">Disconnect</span>
          </button>
        </div>
      ) : (
        <ConnectButton />
      )}
    </header>
  );
}
