import type { Address } from 'viem';
import { useReadContract } from 'wagmi';
import { ROUTER_ABI } from '../constants/abi';
import { useDeployment } from './useDeployment';

/** On-chain quote for an exact-input swap along `path` (router.getAmountsOut). */
export function useAmountsOut(amountIn: bigint | undefined, path: readonly Address[] | undefined) {
  const { deployment } = useDeployment();
  const enabled = !!deployment && !!path && path.length >= 2 && !!amountIn && amountIn > 0n;
  return useReadContract({
    address: deployment?.router,
    abi: ROUTER_ABI,
    functionName: 'getAmountsOut',
    args: enabled ? [amountIn, [...path]] : undefined,
    query: { enabled, retry: false },
  });
}
