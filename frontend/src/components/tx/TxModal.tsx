import { useChains } from 'wagmi';
import { ArrowUpRight, Check } from '@phosphor-icons/react';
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
          <ol className="m-0 p-0 list-none flex flex-col gap-3">
            {PHASES.map((p, i) => {
              const done = reached > i || (tx.phase === 'success' && i === 2);
              const active = reached === i && tx.phase !== 'success';
              return (
                <li key={p.phase} className="flex items-center gap-3 text-sm font-medium">
                  <span
                    aria-hidden
                    className={cx(
                      'size-8 rounded-full grid place-items-center border text-xs font-semibold',
                      done && 'bg-success text-white border-success',
                      active && 'bg-primary text-on-accent border-primary',
                      !done && !active && 'bg-surface-2 text-muted border-line',
                    )}
                  >
                    {done ? <Check size={14} weight="bold" /> : active ? <Spinner /> : i + 1}
                  </span>
                  <span className={cx(!done && !active ? 'text-muted' : 'text-ink font-semibold')}>{p.label}</span>
                </li>
              );
            })}
          </ol>
        )}

        {tx.phase === 'wallet' && <p className="text-sm text-muted m-0">Review and sign the transaction in your wallet.</p>}

        {tx.phase === 'error' && (
          <div role="alert" className="rounded-xl border border-danger/30 bg-danger/10 p-4">
            <p className="font-display font-semibold text-danger m-0 mb-1">Transaction failed</p>
            <p className="m-0 text-sm text-ink">{tx.error}</p>
          </div>
        )}

        {tx.hash && (
          <p className="m-0 text-xs font-mono flex justify-between items-center gap-2 text-muted">
            <span>Tx {shortAddress(tx.hash)}</span>
            {explorer ? (
              <a
                href={`${explorer}/tx/${tx.hash}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-primary hover:underline font-medium"
              >
                View on explorer
                <ArrowUpRight size={13} aria-hidden />
              </a>
            ) : (
              <span>local chain</span>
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
