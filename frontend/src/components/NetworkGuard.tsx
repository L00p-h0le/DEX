import { useSwitchChain } from 'wagmi';
import { useDeployment } from '../hooks/useDeployment';
import { DEPLOYMENTS, SUPPORTED_CHAINS } from '../config/deployments';

/** Banner shown when the wallet is on a chain where UNIDEX isn't deployed. */
export function NetworkGuard() {
  const { isWrongNetwork } = useDeployment();
  const { switchChain, isPending } = useSwitchChain();

  if (!isWrongNetwork) return null;

  const targets = SUPPORTED_CHAINS.filter((c) => DEPLOYMENTS[c.id]);

  return (
    <div role="alert" className="neo-box neo-shadow bg-neo-secondary text-white px-4 py-3 mb-6 flex flex-wrap items-center justify-between gap-3">
      <span className="font-bold">
        Your wallet is on an unsupported network. UNIDEX runs on {targets.map((c) => c.name).join(' / ') || 'no network yet'}.
      </span>
      <div className="flex gap-2">
        {targets.map((c) => (
          <button
            key={c.id}
            type="button"
            disabled={isPending}
            onClick={() => switchChain({ chainId: c.id })}
            className="neo-button bg-white text-black px-4 py-1 text-sm"
          >
            {isPending ? 'Switching…' : `Switch to ${c.name}`}
          </button>
        ))}
      </div>
    </div>
  );
}
