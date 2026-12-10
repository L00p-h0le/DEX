import type { Address } from 'viem';

/** Name the LP token reports; Solady's ERC20 builds its EIP-712 domain from name() and version "1". */
export const LP_TOKEN_NAME = 'DexPair LP Token';

/**
 * EIP-2612 typed data for a DexPair LP permit. Shared by the UI (wallet signTypedData) and the
 * Anvil smoke test, so a domain mismatch with the contract fails the smoke test, not a user.
 */
export function lpPermitTypedData(p: {
  chainId: number;
  pair: Address;
  owner: Address;
  spender: Address;
  value: bigint;
  nonce: bigint;
  deadline: bigint;
}) {
  return {
    domain: { name: LP_TOKEN_NAME, version: '1', chainId: p.chainId, verifyingContract: p.pair },
    types: {
      Permit: [
        { name: 'owner', type: 'address' },
        { name: 'spender', type: 'address' },
        { name: 'value', type: 'uint256' },
        { name: 'nonce', type: 'uint256' },
        { name: 'deadline', type: 'uint256' },
      ],
    },
    primaryType: 'Permit',
    message: { owner: p.owner, spender: p.spender, value: p.value, nonce: p.nonce, deadline: p.deadline },
  } as const;
}
