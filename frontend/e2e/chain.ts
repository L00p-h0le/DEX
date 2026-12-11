/** Minimal JSON-RPC helpers for the local Anvil the E2E suite runs against. */
export const RPC_URL = process.env.E2E_RPC_URL ?? 'http://127.0.0.1:8545';

export async function rpc<T = unknown>(method: string, params: unknown[] = []): Promise<T> {
  const res = await fetch(RPC_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const body = (await res.json()) as { result?: T; error?: { message: string } };
  if (body.error) throw new Error(`${method}: ${body.error.message}`);
  return body.result as T;
}

/** Moves chain time forward and mines a block, e.g. to clear the faucet's 1h cooldown. */
export async function advanceTime(seconds: number) {
  await rpc('evm_increaseTime', [seconds]);
  await rpc('evm_mine');
}
