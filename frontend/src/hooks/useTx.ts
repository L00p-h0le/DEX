import { useCallback, useState } from 'react';
import { useChainId, useConfig, useWriteContract } from 'wagmi';
import { waitForTransactionReceipt } from 'wagmi/actions';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import type { Hash, TransactionReceipt } from 'viem';
import { getErrorMessage } from '../utils/errors';
import { txStore } from '../state/txStore';

export type TxStatus = 'idle' | 'wallet' | 'pending' | 'success' | 'error';

interface RunOptions {
  /** Show the blocking transaction modal (default). Use false for small steps like approvals. */
  modal?: boolean;
}

/**
 * One transaction lifecycle: wallet confirmation -> broadcast -> receipt -> refresh reads.
 * Publishes progress to the global tx store (TxModal) and surfaces wallet rejections and
 * on-chain reverts as decoded, friendly messages.
 *
 *   const { writeContractAsync, run } = useTx();
 *   await run('Swap', () => writeContractAsync({ address, abi, functionName, args }));
 */
export function useTx() {
  const config = useConfig();
  const chainId = useChainId();
  const queryClient = useQueryClient();
  const { writeContractAsync } = useWriteContract();
  const [status, setStatus] = useState<TxStatus>('idle');
  const [hash, setHash] = useState<Hash>();

  const run = useCallback(
    async (label: string, send: () => Promise<Hash>, { modal = true }: RunOptions = {}): Promise<TransactionReceipt | undefined> => {
      const id = txStore.start(label, chainId, modal);
      const toastId = modal ? undefined : toast.loading(`${label}: confirm in your wallet…`);
      setStatus('wallet');
      setHash(undefined);
      try {
        const txHash = await send();
        setHash(txHash);
        setStatus('pending');
        txStore.update(id, { phase: 'pending', hash: txHash });
        if (toastId) toast.loading(`${label}: waiting for confirmation…`, { id: toastId });

        // Throws (with the decoded revert reason) if the transaction reverted on-chain
        const receipt = await waitForTransactionReceipt(config, { hash: txHash });

        setStatus('success');
        txStore.update(id, { phase: 'success' });
        if (toastId) toast.success(`${label} confirmed`, { id: toastId });
        await queryClient.invalidateQueries();
        return receipt;
      } catch (err) {
        const message = getErrorMessage(err);
        setStatus('error');
        txStore.update(id, { phase: 'error', error: message });
        if (toastId) toast.error(message, { id: toastId, duration: 6000 });
        return undefined;
      }
    },
    [config, chainId, queryClient],
  );

  return {
    writeContractAsync,
    run,
    status,
    hash,
    isBusy: status === 'wallet' || status === 'pending',
  };
}
