import { BaseError, ContractFunctionRevertedError, UserRejectedRequestError, decodeErrorResult, type Hex } from 'viem';
import { ALL_ERRORS_ABI } from '../constants/abi';

/** Contract custom errors -> what the user should understand / do. */
const FRIENDLY: Record<string, string> = {
  Expired: 'Transaction deadline passed before it was mined. Try again or raise the deadline.',
  Insufficient_OutputAmount: 'Price moved more than your slippage tolerance. Try again or raise slippage.',
  Excessive_InputAmount: 'Price moved more than your slippage tolerance. Try again or raise slippage.',
  Insufficient_AAmount: 'Pool ratio moved beyond your slippage tolerance for the first token.',
  Insufficient_BAmount: 'Pool ratio moved beyond your slippage tolerance for the second token.',
  Insufficient_Liquidity: 'Not enough liquidity in this pool for that trade.',
  Insufficient_InputAmount: 'Input amount is too small.',
  Insufficient_LiquidityMinted: 'Deposit too small to mint LP tokens.',
  Insufficient_LiquidityBurned: 'Withdrawal too small to return any tokens.',
  InvariantError: 'Trade would break the pool invariant (k). Refresh the quote.',
  Overflow: 'Pool balance exceeds the supported maximum.',
  Identical_Address: 'Pick two different tokens.',
  Invalid_Path: 'Invalid swap route.',
  CooldownActive: 'Faucet cooldown active for this address. Try again later.',
  ERC20InsufficientBalance: 'Insufficient token balance.',
  ERC20InsufficientAllowance: 'Token approval is too low. Approve again.',
};

function friendlyFromName(name: string | undefined): string | undefined {
  return name ? FRIENDLY[name] ?? `Transaction reverted: ${name}` : undefined;
}

/** Best-effort, human-readable message for any wallet / RPC / revert error. */
export function getErrorMessage(err: unknown): string {
  if (err instanceof BaseError) {
    if (err.walk((e) => e instanceof UserRejectedRequestError)) return 'Request rejected in wallet.';

    const revert = err.walk((e) => e instanceof ContractFunctionRevertedError);
    if (revert instanceof ContractFunctionRevertedError) {
      const msg = friendlyFromName(revert.data?.errorName);
      if (msg) return msg;
      const raw = revert.raw as Hex | undefined;
      if (raw) {
        try {
          return friendlyFromName(decodeErrorResult({ abi: ALL_ERRORS_ABI, data: raw }).errorName) ?? err.shortMessage;
        } catch {
          /* unknown selector: fall through */
        }
      }
    }
    return err.shortMessage;
  }
  if (err instanceof Error) return err.message;
  return 'Something went wrong.';
}
