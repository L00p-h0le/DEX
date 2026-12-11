import { describe, expect, it } from 'vitest';
import { hashTypedData, recoverTypedDataAddress } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { LP_TOKEN_NAME, lpPermitTypedData } from './permit.ts';

// Anvil account #0 (public test key)
const account = privateKeyToAccount('0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80');

const params = {
  chainId: 31337,
  pair: '0x08Cf35caF431409Da6739CF6f06E1fa4e4cd7c2a',
  owner: account.address,
  spender: '0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512',
  value: 10n ** 18n,
  nonce: 0n,
  deadline: 2_000_000_000n,
} as const;

describe('lpPermitTypedData', () => {
  it('builds the EIP-2612 domain Solady derives from name() and version "1"', () => {
    const td = lpPermitTypedData(params);
    expect(td.domain).toEqual({ name: LP_TOKEN_NAME, version: '1', chainId: 31337, verifyingContract: params.pair });
    expect(td.types.Permit.map((f) => f.name)).toEqual(['owner', 'spender', 'value', 'nonce', 'deadline']);
  });

  it('produces signatures that recover to the owner', async () => {
    const td = lpPermitTypedData(params);
    const sig = await account.signTypedData(td);
    expect(await recoverTypedDataAddress({ ...td, signature: sig })).toBe(account.address);
  });

  it('binds chain, pair and nonce (replay protection)', () => {
    const base = hashTypedData(lpPermitTypedData(params));
    expect(hashTypedData(lpPermitTypedData({ ...params, chainId: 11155111 }))).not.toBe(base);
    expect(hashTypedData(lpPermitTypedData({ ...params, nonce: 1n }))).not.toBe(base);
    expect(hashTypedData(lpPermitTypedData({ ...params, pair: params.spender }))).not.toBe(base);
  });
});
