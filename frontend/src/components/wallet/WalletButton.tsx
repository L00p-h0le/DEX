import { useBalance, useConnect, useConnection, useConnectors, useDisconnect } from 'wagmi';
import { toast } from 'react-hot-toast';
import { APPKIT_ENABLED, appKit } from '../../config/wallet';
import { Button } from '../ui/Button';
import { formatAmount, shortAddress } from '../../utils/format';
import { getErrorMessage } from '../../utils/errors';

/**
 * Connect / account button. Opens the Reown AppKit modal when configured;
 * otherwise connects the first injected wallet.
 */
export function WalletButton({ fullWidth = false, size = 'md' }: { fullWidth?: boolean; size?: 'md' | 'lg' }) {
  const { address, isConnected } = useConnection();
  const connectors = useConnectors();
  const { connect, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { data: balance } = useBalance({ address });

  const openConnect = () => {
    if (appKit) {
      void appKit.open({ view: 'Connect' });
      return;
    }
    const connector = connectors[0];
    if (!connector) {
      toast.error('No browser wallet found. Install MetaMask or another wallet.');
      return;
    }
    connect({ connector }, { onError: (e) => toast.error(getErrorMessage(e)) });
  };

  if (!isConnected || !address) {
    return (
      <Button fullWidth={fullWidth} size={size} onClick={openConnect} loading={isPending}>
        Connect wallet
      </Button>
    );
  }

  const onAccountClick = () => {
    if (appKit) void appKit.open({ view: 'Account' });
    else disconnect();
  };

  return (
    <button
      type="button"
      onClick={onAccountClick}
      title={APPKIT_ENABLED ? 'Account' : 'Disconnect'}
      className="group flex items-stretch neo-border bg-surface shadow-neo neo-press font-bold text-sm"
    >
      {balance && (
        <span className="hidden md:flex items-center px-3 border-r-[3px] border-line font-mono tabular">
          {formatAmount(balance.value, balance.decimals, 3)} {balance.symbol}
        </span>
      )}
      <span className="flex items-center gap-2 px-3 py-2 bg-pink text-on-accent">
        <span aria-hidden className="size-2.5 rounded-full bg-success border border-line" />
        <span className={APPKIT_ENABLED ? '' : 'group-hover:hidden'}>{shortAddress(address)}</span>
        {!APPKIT_ENABLED && <span className="hidden group-hover:inline">Disconnect</span>}
      </span>
    </button>
  );
}

/** Small chain indicator that opens the AppKit network switcher. */
export function NetworkBadge() {
  const { chain, isConnected } = useConnection();
  if (!isConnected) return null;
  const label = chain?.name ?? 'Unsupported';
  return (
    <button
      type="button"
      disabled={!APPKIT_ENABLED}
      onClick={() => void appKit?.open({ view: 'Networks' })}
      className="hidden sm:flex items-center px-3 neo-border bg-surface text-xs font-bold uppercase disabled:cursor-default"
    >
      {label}
    </button>
  );
}
