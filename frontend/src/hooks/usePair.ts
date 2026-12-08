import { isAddress, zeroAddress, type Address } from 'viem';
import { useReadContract, useReadContracts } from 'wagmi';
import { FACTORY_ABI, PAIR_ABI } from '../constants/abi';
import { orderReserves } from '../utils/amm';
import { useDeployment } from './useDeployment';

export interface PairState {
  pairAddress?: Address;
  /** true once the factory lookup resolved and no pair exists */
  notCreated: boolean;
  /** reserves ordered as (tokenA, tokenB) */
  reserveA?: bigint;
  reserveB?: bigint;
  totalSupply?: bigint;
  isLoading: boolean;
}

/** Pair address + reserves (ordered to match the arguments) + LP supply. */
export function usePair(tokenA?: string, tokenB?: string): PairState {
  const { deployment } = useDeployment();
  const valid =
    !!tokenA && !!tokenB && isAddress(tokenA) && isAddress(tokenB) && tokenA.toLowerCase() !== tokenB.toLowerCase();

  const { data: pairAddress, isLoading: isPairLoading } = useReadContract({
    address: deployment?.factory,
    abi: FACTORY_ABI,
    functionName: 'getPair',
    args: valid ? [tokenA as Address, tokenB as Address] : undefined,
    query: { enabled: valid && !!deployment },
  });

  const exists = !!pairAddress && pairAddress !== zeroAddress;

  const { data, isLoading: isDataLoading } = useReadContracts({
    allowFailure: false,
    contracts: exists
      ? [
          { address: pairAddress, abi: PAIR_ABI, functionName: 'getReserve' },
          { address: pairAddress, abi: PAIR_ABI, functionName: 'totalSupply' },
          { address: pairAddress, abi: PAIR_ABI, functionName: 'token0' },
        ]
      : [],
    query: { enabled: exists },
  });

  const [reserves, totalSupply, token0] = data ?? [];
  if (!exists || !reserves || totalSupply === undefined || !token0) {
    return {
      pairAddress: exists ? pairAddress : undefined,
      notCreated: pairAddress === zeroAddress,
      isLoading: isPairLoading || (exists && isDataLoading),
    };
  }

  const [reserveA, reserveB] = orderReserves(tokenA as string, token0, reserves[0], reserves[1]);
  return { pairAddress, notCreated: false, reserveA, reserveB, totalSupply, isLoading: false };
}
