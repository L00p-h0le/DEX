import { erc20Abi, maxUint256, type Address } from 'viem';
import { useReadContract } from 'wagmi';
import { useTx } from './useTx';

export function useTokenBalance(token?: Address, owner?: Address) {
  return useReadContract({
    address: token,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: owner ? [owner] : undefined,
    query: { enabled: !!token && !!owner },
  });
}

export function useAllowance(token?: Address, owner?: Address, spender?: Address) {
  return useReadContract({
    address: token,
    abi: erc20Abi,
    functionName: 'allowance',
    args: owner && spender ? [owner, spender] : undefined,
    query: { enabled: !!token && !!owner && !!spender },
  });
}

/**
 * Approve flow. Defaults to the exact amount (safer: a compromised spender can only take what
 * was approved). Pass `unlimited` to trade safety for fewer future approvals.
 */
export function useApprove() {
  const tx = useTx();
  const approve = (token: Address, spender: Address, amount: bigint, symbol: string, unlimited = false) =>
    tx.run(`Approve ${symbol}`, () =>
      tx.writeContractAsync({
        address: token,
        abi: erc20Abi,
        functionName: 'approve',
        args: [spender, unlimited ? maxUint256 : amount],
      }),
      { modal: false },
    );
  return { approve, isBusy: tx.isBusy };
}
