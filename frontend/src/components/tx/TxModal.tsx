import { useChains } from 'wagmi';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';
import { txStore, useCurrentTx, type TxPhase } from '../../state/txStore';
import { shortAddress } from '../../utils/format';
import { cx } from '../../utils/cx';

const PHASES: { phase: TxPhase | 'done'; label: string }[] = [
  { phase: 'wallet', label: 'Confirm in wallet' },
  { phase: 'pending', label: 'Submitted' },
  { phase: 'done', label: 'Confirmed' },
];

/** Global modal that follows the current primary transaction through its lifecycle. */
export function TxModal() {
  const tx = useCurrentTx();
  const chains = useChains();
  if (!tx || !tx.modal) return null;

  const explorer = chains.find((c) => c.id === tx.chainId)?.blockExplorers?.default.url;
  const order = { wallet: 0, pending: 1, success: 2, error: -1 } as const;
  const reached = order[tx.phase];
  const canClose = tx.phase === 'success' || tx.phase === 'error';

  return (
    <Modal open onClose={() => canClose && txStore.dismiss()} title={tx.label}>
      <div className="p-5 flex flex-col gap-5">
        {tx.phase !== 'error' && (
          <ol className="flex flex-col gap-3">
            {PHASES.map((p, i) => {
              const done = reached > i || (tx.phase === 'success' && i === 2);
              const active = reached === i && tx.phase !== 'success';
              return (
                <li key={p.phase} className="flex items-center gap-3 font-bold">
                  <span
                    aria-hidden
                    className={cx(
                      'size-8 grid place-items-center border-[3px] border-line',
                      done && 'bg-success text-white',
                      active && 'bg-primary text-on-accent',
                      !done && !active && 'bg-surface-2 text-muted',
                    )}
                  >
                    {done ? '✓' : active ? <Spinner /> : i + 1}
                  </span>
                  <span className={cx(!done && !active && 'text-muted')}>{p.label}</span>
                </li>
              );
            })}
          </ol>
        )}

        {tx.phase === 'wallet' && <p className="text-sm text-muted m-0">Review and sign the transaction in your wallet.</p>}

        {tx.phase === 'error' && (
          <div role="alert" className="neo-border bg-danger/10 p-4">
            <p className="font-display font-extrabold uppercase text-danger m-0 mb-1">Transaction failed</p>
            <p className="m-0 text-sm">{tx.error}</p>
          </div>
        )}

        {tx.hash && (
          <p className="m-0 text-sm font-mono flex justify-between gap-2">
            <span>Tx {shortAddress(tx.hash)}</span>
            {explorer ? (
              <a href={`${explorer}/tx/${tx.hash}`} target="_blank" rel="noreferrer" className="underline font-bold">
                View on explorer ↗
              </a>
            ) : (
              <span className="text-muted">local chain</span>
            )}
          </p>
        )}

        {canClose && (
          <Button fullWidth variant={tx.phase === 'error' ? 'outline' : 'primary'} onClick={() => txStore.dismiss()}>
            {tx.phase === 'error' ? 'Dismiss' : 'Done'}
          </Button>
        )}
      </div>
    </Modal>
  );
}
