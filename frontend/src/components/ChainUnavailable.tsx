import { useChainId } from 'wagmi';
import { anvil } from 'wagmi/chains';
import { Card } from './ui/Card';
import { Button } from './ui/Button';

/** Shown when chain reads fail (RPC down, or nothing deployed at the configured addresses). */
export function ChainUnavailable({ onRetry }: { onRetry: () => void }) {
  const chainId = useChainId();
  const local = chainId === anvil.id;
  return (
    <Card variant="bezel" className="max-w-xl" role="alert">
      <p className="m-0 mb-2 font-semibold text-ink">Can't read pools from the chain.</p>
      {local ? (
        <p className="m-0 mb-4 text-sm text-muted">
          The app is pointed at a local Anvil node (127.0.0.1:8545) that isn't answering. Start <code>anvil</code>, then
          deploy with <code>DeployAll.s.sol</code> (see the README), and retry.
        </p>
      ) : (
        <p className="m-0 mb-4 text-sm text-muted">The network's RPC endpoint didn't respond. Check your connection and retry.</p>
      )}
      <Button variant="primary" onClick={onRetry}>
        Retry
      </Button>
    </Card>
  );
}
