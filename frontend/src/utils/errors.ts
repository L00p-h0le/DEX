import { BaseError, ContractFunctionRevertedError, UserRejectedRequestError, decodeErrorResult, type Hex } from 'viem';
import { formatAbiItem, toFunctionSelector } from 'viem/utils';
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

/** selector (0x + 8 hex) -> error name, for reverts that only surface as raw data or text */
const BY_SELECTOR = new Map<string, string>(
  ALL_ERRORS_ABI.filter((item) => item.type === 'error').map((item) => [toFunctionSelector(formatAbiItem(item)), item.name]),
);

function nameFromData(data: string | undefined): string | undefined {
  if (!data || !/^0x[0-9a-fA-F]{8}/.test(data)) return undefined;
  try {
    return decodeErrorResult({ abi: ALL_ERRORS_ABI, data: data as Hex }).errorName;
  } catch {
    // args we can't decode (or truncated data): the selector alone still names the error
    return BY_SELECTOR.get(data.slice(0, 10).toLowerCase());
  }
}

/** Revert data anywhere in a viem error chain (RawContractError.data, possibly nested). */
function revertData(err: BaseError): string | undefined {
  let found: string | undefined;
  err.walk((e) => {
    const data = (e as { data?: unknown }).data;
    const hex = typeof data === 'string' ? data : (data as { data?: unknown } | undefined)?.data;
    if (typeof hex === 'string' && hex.startsWith('0x') && hex.length >= 10) found = hex;
    return !!found;
  });
  return found;
}

/** Best-effort, human-readable message for any wallet / RPC / revert error. */
export function getErrorMessage(err: unknown): string {
  if (err instanceof BaseError) {
    if (err.walk((e) => e instanceof UserRejectedRequestError)) return 'Request rejected in wallet.';

    const revert = err.walk((e) => e instanceof ContractFunctionRevertedError);
    if (revert instanceof ContractFunctionRevertedError) {
      const msg = friendlyFromName(revert.data?.errorName ?? nameFromData(revert.raw));
      if (msg) return msg;
    }
    // e.g. the eth_call replay of a mined-but-reverted tx (wagmi waitForTransactionReceipt)
    const fromData = friendlyFromName(nameFromData(revertData(err)));
    if (fromData) return fromData;
    return friendlyFromText(err.shortMessage) ?? err.shortMessage;
  }
  if (err instanceof Error) return friendlyFromText(err.message) ?? err.message;
  return 'Something went wrong.';
}

/** Last resort: "... custom error 0x203d82d8 ..." in a plain message. */
function friendlyFromText(message: string): string | undefined {
  const selector = message.match(/0x[0-9a-fA-F]{8}\b/)?.[0];
  return selector ? friendlyFromName(BY_SELECTOR.get(selector.toLowerCase())) : undefined;
}
