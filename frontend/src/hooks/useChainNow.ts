import { useBlock } from 'wagmi';

/**
 * "Now" in chain time (latest block timestamp), refreshed every few seconds.
 * Use this, not Date.now(), when comparing against on-chain timestamps: Anvil's clock can be
 * far ahead of the wall clock after time-travel (e.g. `npm run simulate`).
 */
export function useChainNow(refetchInterval = 5_000): number | undefined {
  const { data } = useBlock({ query: { refetchInterval } });
  return data ? Number(data.timestamp) : undefined;
}
