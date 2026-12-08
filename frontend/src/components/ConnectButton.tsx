import { useConnect, useConnectors } from 'wagmi';
import { toast } from 'react-hot-toast';
import { Button } from './Button';
import { getErrorMessage } from '../utils/errors';

/** Connects the first available injected wallet (replaced by RainbowKit in Week 2). */
export function ConnectButton({ fullWidth = false }: { fullWidth?: boolean }) {
  const connectors = useConnectors();
  const { connect, isPending } = useConnect();

  const onClick = () => {
    const connector = connectors[0];
    if (!connector) {
      toast.error('No browser wallet found. Install MetaMask or another wallet.');
      return;
    }
    connect({ connector }, { onError: (e) => toast.error(getErrorMessage(e)) });
  };

  return (
    <Button fullWidth={fullWidth} onClick={onClick} disabled={isPending}>
      {isPending ? 'Connecting…' : 'Connect Wallet'}
    </Button>
  );
}
