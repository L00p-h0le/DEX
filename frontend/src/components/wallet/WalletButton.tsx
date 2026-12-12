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
      className="group flex items-center h-9 rounded-xl border border-line bg-surface hover:border-line-strong shadow-soft font-medium text-sm transition-all cursor-pointer active:scale-[0.98] overflow-hidden"
    >
      {balance && (
        <span className="hidden md:flex items-center px-3 h-full border-r border-line font-mono tabular text-xs text-muted">
          {formatAmount(balance.value, balance.decimals, 3)} {balance.symbol}
        </span>
      )}
      <span className="flex items-center gap-2 px-3 h-full bg-surface-2/60 group-hover:bg-surface-2 text-ink transition-colors">
        <span aria-hidden className="size-2 rounded-full bg-success ring-2 ring-success/20 shrink-0" />
        <span className={APPKIT_ENABLED ? 'font-mono text-xs' : 'font-mono text-xs group-hover:hidden'}>{shortAddress(address)}</span>
        {!APPKIT_ENABLED && <span className="hidden group-hover:inline text-xs font-semibold text-danger">Disconnect</span>}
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
      className="hidden sm:flex items-center gap-1.5 h-9 px-3 rounded-xl border border-line bg-surface-2/70 text-xs font-medium text-muted hover:text-ink disabled:hover:text-muted disabled:cursor-default transition-colors"
    >
      <span aria-hidden className="size-1.5 rounded-full bg-primary" />
      {label}
    </button>
  );
}
