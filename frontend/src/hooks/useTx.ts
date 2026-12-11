import { useCallback, useState } from 'react';
import { useChainId, useConfig, useConnection, useWriteContract } from 'wagmi';
import { estimateGas, waitForTransactionReceipt } from 'wagmi/actions';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { encodeFunctionData, type EncodeFunctionDataParameters, type Hash, type TransactionReceipt } from 'viem';
import { getErrorMessage } from '../utils/errors';
import { txStore } from '../state/txStore';

/**
 * Gas limit = estimate + 20%. An estimate is only exact for the state it ran against: if the pair
 * was already touched in the latest block, the estimate skips the TWAP accumulator writes that the
 * real transaction (in a later block) performs, and an exact limit then runs out of gas.
 */
export function withGasMargin(estimate: bigint): bigint {
  return (estimate * 12_000n) / 10_000n;
}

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
  const { address: account } = useConnection();
  const { writeContractAsync: writeRaw } = useWriteContract();

  // writeContractAsync with a padded gas limit; same signature as wagmi's
  const writeContractAsync = useCallback(
    async (params: Parameters<typeof writeRaw>[0]) => {
      if (params.gas === undefined && account) {
        try {
          const estimate = await estimateGas(config, {
            account,
            to: params.address,
            data: encodeFunctionData(params as unknown as EncodeFunctionDataParameters),
            value: params.value,
          });
          return await writeRaw({ ...params, gas: withGasMargin(estimate) } as Parameters<typeof writeRaw>[0]);
        } catch (err) {
          // a reverting estimate: let the wallet's own estimate surface the reason; anything else is real
          if (!isEstimateError(err)) throw err;
        }
      }
      return writeRaw(params);
    },
    [config, account, writeRaw],
  ) as typeof writeRaw;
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

/** True for errors thrown by our pre-flight estimateGas (not by the wallet or broadcast). */
function isEstimateError(err: unknown): boolean {
  return err instanceof Error && err.name === 'EstimateGasExecutionError';
}
