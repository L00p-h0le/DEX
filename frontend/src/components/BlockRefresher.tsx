import { useEffect } from 'react';
import { useBlockNumber } from 'wagmi';
import { useQueryClient } from '@tanstack/react-query';

const CHAIN_READ_KEYS = new Set(['readContract', 'readContracts', 'balance']);

/**
 * Refreshes on-chain reads once per new block instead of every component polling on a timer.
 * One block subscription replaces N independent 3s intervals.
 */
export function BlockRefresher() {
  const { data: blockNumber } = useBlockNumber({ watch: true });
  const queryClient = useQueryClient();

  useEffect(() => {
    if (blockNumber === undefined) return;
    queryClient.invalidateQueries({
      predicate: (q) => CHAIN_READ_KEYS.has(String(q.queryKey[0])),
    });
  }, [blockNumber, queryClient]);

  return null;
}
