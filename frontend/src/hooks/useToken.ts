import { erc20Abi, isAddress, type Address } from 'viem';
import { useReadContracts } from 'wagmi';
import type { Token } from '../config/deployments';
import { useDeployment } from './useDeployment';

/**
 * Token metadata for an address. Known tokens come from the deployment list (no RPC);
 * unknown addresses are read on-chain (symbol / name / decimals in one multicall).
 */
export function useToken(address: string | undefined): { token?: Token; isLoading: boolean; isError: boolean } {
  const { deployment } = useDeployment();
  const valid = address !== undefined && isAddress(address);
  const known = valid
    ? deployment?.tokens.find((t) => t.address.toLowerCase() === address.toLowerCase())
    : undefined;

  const { data, isLoading, isError } = useReadContracts({
    allowFailure: false,
    contracts: valid
      ? [
          { address: address as Address, abi: erc20Abi, functionName: 'symbol' },
          { address: address as Address, abi: erc20Abi, functionName: 'name' },
          { address: address as Address, abi: erc20Abi, functionName: 'decimals' },
        ]
      : [],
    query: { enabled: valid && !known, staleTime: Infinity },
  });

  if (known) return { token: known, isLoading: false, isError: false };
  const [symbol, name, decimals] = data ?? [];
  if (!valid || symbol === undefined || name === undefined || decimals === undefined) {
    return { token: undefined, isLoading: valid && isLoading, isError: valid && isError };
  }
  return { token: { address: address as Address, symbol, name, decimals }, isLoading: false, isError: false };
}
