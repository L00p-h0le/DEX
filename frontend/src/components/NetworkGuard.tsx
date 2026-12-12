import { useSwitchChain } from 'wagmi';
import { Warning } from '@phosphor-icons/react';
import { useDeployment } from '../hooks/useDeployment';
import { DEPLOYMENTS, SUPPORTED_CHAINS } from '../config/deployments';
import { Button } from './ui/Button';

/** Banner shown when the wallet is on a chain where UNIDEX isn't deployed. */
export function NetworkGuard() {
  const { isWrongNetwork } = useDeployment();
  const { switchChain, isPending } = useSwitchChain();

  if (!isWrongNetwork) return null;
  const targets = SUPPORTED_CHAINS.filter((c) => DEPLOYMENTS[c.id]);

  return (
    <div
      role="alert"
      className="rounded-2xl border border-warning/30 bg-warning/10 text-ink px-4 py-3 mb-8 flex flex-wrap items-center justify-between gap-3"
    >
      <span className="inline-flex items-center gap-2 text-sm font-medium">
        <Warning size={18} weight="bold" className="text-warning shrink-0" aria-hidden />
        Wrong network. UNIDEX runs on {targets.map((c) => c.name).join(' or ') || '…nothing yet'}.
      </span>
      <div className="flex gap-2">
        {targets.map((c) => (
          <Button key={c.id} size="sm" variant="outline" loading={isPending} onClick={() => switchChain({ chainId: c.id })}>
            Switch to {c.name}
          </Button>
        ))}
      </div>
    </div>
  );
}
