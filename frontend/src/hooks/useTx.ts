import { useCallback, useState } from 'react';
import { useConfig, useWriteContract } from 'wagmi';
import { waitForTransactionReceipt } from 'wagmi/actions';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import type { Hash, TransactionReceipt } from 'viem';
import { getErrorMessage } from '../utils/errors';
import { shortAddress } from '../utils/format';

export type TxStatus = 'idle' | 'wallet' | 'pending' | 'success' | 'error';

/**
 * One transaction lifecycle: wallet confirmation -> broadcast -> receipt -> refresh reads.
 * Surfaces wallet rejections AND on-chain reverts (decoded to friendly messages).
 *
 * Usage:
 *   const { writeContractAsync, run, status } = useTx();
 *   await run('Swap', () => writeContractAsync({ address, abi, functionName, args }));
 */
export function useTx() {
  const config = useConfig();
  const queryClient = useQueryClient();
  const { writeContractAsync } = useWriteContract();
  const [status, setStatus] = useState<TxStatus>('idle');
  const [hash, setHash] = useState<Hash>();

  const run = useCallback(
    async (label: string, send: () => Promise<Hash>): Promise<TransactionReceipt | undefined> => {
      const toastId = toast.loading(`${label}: confirm in your wallet…`);
      setStatus('wallet');
      setHash(undefined);
      try {
        const txHash = await send();
        setHash(txHash);
        setStatus('pending');
        toast.loading(`${label}: submitted (${shortAddress(txHash)}), waiting for confirmation…`, { id: toastId });

        // Throws (with decoded revert reason) if the transaction reverted on-chain
        const receipt = await waitForTransactionReceipt(config, { hash: txHash });

        setStatus('success');
        toast.success(`${label} confirmed`, { id: toastId });
        await queryClient.invalidateQueries();
        return receipt;
      } catch (err) {
        setStatus('error');
        toast.error(getErrorMessage(err), { id: toastId, duration: 6000 });
        return undefined;
      }
    },
    [config, queryClient],
  );

  return {
    writeContractAsync,
    run,
    status,
    hash,
    isBusy: status === 'wallet' || status === 'pending',
  };
}
