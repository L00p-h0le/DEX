import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { advanceTime, rpc } from './chain.ts';

/** Fails fast with instructions when Anvil or the deployment is missing, then clears faucet cooldowns. */
export default async function globalSetup() {
  const deployment = JSON.parse(readFileSync(fileURLToPath(new URL('../../contracts/deployments/31337.json', import.meta.url)), 'utf8')) as {
    factory: string;
  };
  let code: string;
  try {
    code = await rpc<string>('eth_getCode', [deployment.factory, 'latest']);
  } catch {
    throw new Error('E2E: no Anvil at http://127.0.0.1:8545. Start `anvil` and run DeployAll.s.sol first (see playwright.config.ts).');
  }
  if (code === '0x') throw new Error('E2E: the factory is not deployed on this Anvil. Run DeployAll.s.sol (see playwright.config.ts).');
  // reruns: the test account claims from the faucet every run, which has a 1h per-address cooldown
  await advanceTime(3_700);
}
