/**
 * End-to-end smoke test against a local Anvil deployment, using the frontend's own
 * ABIs, addresses and AMM math, so it fails if any of them drift from the contracts.
 *
 *   anvil
 *   (cd ../contracts && PRIVATE_KEY=0xac09…ff80 forge script script/DeployAll.s.sol --rpc-url http://127.0.0.1:8545 --broadcast)
 *   npm run smoke
 */
import {
  createPublicClient,
  createWalletClient,
  decodeErrorResult,
  erc20Abi,
  http,
  maxUint256,
  type Address,
  type Hex,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { anvil } from 'viem/chains';
import { ALL_ERRORS_ABI, FAUCET_TOKEN_ABI, PAIR_ABI, ROUTER_ABI, FACTORY_ABI } from '../src/constants/abi.ts';
import { applySlippage, getAmountOut, orderReserves, priceImpactBps, formatBps } from '../src/utils/amm.ts';
import { DEPLOYMENTS } from '../src/config/deployments.ts';
import { bestRoute, type PoolEdge } from '../src/utils/routing.ts';
import { lpPermitTypedData } from '../src/utils/permit.ts';
import { parseSignature } from 'viem';

// Anvil account #1 (public test key), so the deployer's balances are untouched
const account = privateKeyToAccount('0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d');
const pub = createPublicClient({ chain: anvil, transport: http() });
const wallet = createWalletClient({ chain: anvil, transport: http(), account });

const d = DEPLOYMENTS[anvil.id]!;
const [USDC, WBTC, WETH] = d.tokens;
// Chain time, not wall time: Anvil's clock may have been advanced (e.g. past faucet cooldowns)
let chainNow = 0n;
const deadline = () => chainNow + 600n;

let failures = 0;
function check(label: string, ok: boolean, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  (${detail})` : ''}`);
  if (!ok) failures++;
}

async function send(req: Parameters<typeof wallet.writeContract>[0]) {
  // Pad the estimate like a wallet does: if the estimate is simulated in the same second as the
  // last block, DexPair._update skips the price-accumulator writes (timeElapsed == 0), but the
  // mined block has a later timestamp and performs them, so a raw estimate can run out of gas.
  const est = await pub.estimateContractGas({ ...req, account } as Parameters<typeof pub.estimateContractGas>[0]);
  const hash = await wallet.writeContract({ ...req, gas: (est * 125n) / 100n } as typeof req);
  const receipt = await pub.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') throw new Error(`reverted: ${hash}`);
  return receipt;
}

const bal = (t: Address, who: Address = account.address) =>
  pub.readContract({ address: t, abi: erc20Abi, functionName: 'balanceOf', args: [who] });

async function main() {
  // Reruns: the faucet has a 1h per-address cooldown, so move Anvil past it first
  await pub.request({ method: 'evm_increaseTime' as never, params: [3_700] as never });
  await pub.request({ method: 'evm_mine' as never, params: [] as never });
  chainNow = (await pub.getBlock()).timestamp;
  // 1. Faucet: claim each token, second claim must hit the cooldown
  for (const t of [USDC, WBTC, WETH]) {
    const before = await bal(t.address);
    await send({ address: t.address, abi: FAUCET_TOKEN_ABI, functionName: 'faucet', args: [account.address] });
    const amount = await pub.readContract({ address: t.address, abi: FAUCET_TOKEN_ABI, functionName: 'faucetAmount' });
    check(`faucet ${t.symbol}`, (await bal(t.address)) - before === amount);
  }
  try {
    await pub.simulateContract({ account, address: USDC.address, abi: FAUCET_TOKEN_ABI, functionName: 'faucet', args: [account.address] });
    check('faucet cooldown enforced', false);
  } catch (e) {
    check('faucet cooldown enforced', String(e).includes('CooldownActive'));
  }

  for (const t of [USDC, WBTC, WETH]) {
    await send({ address: t.address, abi: erc20Abi, functionName: 'approve', args: [d.router, maxUint256] });
  }

  // 2. Swap 1,000 USDC -> WETH: UI math must equal the router's quote
  const amountIn = 1_000n * 10n ** BigInt(USDC.decimals);
  const pairAddr = await pub.readContract({ address: d.factory, abi: FACTORY_ABI, functionName: 'getPair', args: [USDC.address, WETH.address] });
  const [[r0, r1], token0] = await Promise.all([
    pub.readContract({ address: pairAddr, abi: PAIR_ABI, functionName: 'getReserve' }),
    pub.readContract({ address: pairAddr, abi: PAIR_ABI, functionName: 'token0' }),
  ]);
  const [rIn, rOut] = orderReserves(USDC.address, token0, r0, r1);
  const localOut = getAmountOut(amountIn, rIn, rOut);
  const routerOut = (await pub.readContract({ address: d.router, abi: ROUTER_ABI, functionName: 'getAmountsOut', args: [amountIn, [USDC.address, WETH.address]] }))[1];
  check('frontend getAmountOut == router quote', localOut === routerOut, `${routerOut} wei WETH, impact ${formatBps(priceImpactBps(amountIn, rIn))}`);

  const wethBefore = await bal(WETH.address);
  await send({
    address: d.router, abi: ROUTER_ABI, functionName: 'swapExactTokensForTokens',
    args: [amountIn, applySlippage(routerOut, 50), [USDC.address, WETH.address], account.address, deadline()],
  });
  check('swap delivered quoted amount', (await bal(WETH.address)) - wethBefore === routerOut);

  // 3. Multi-hop beats the shallow direct pool for a large trade
  const big = 30_000n * 10n ** BigInt(USDC.decimals);
  const direct = (await pub.readContract({ address: d.router, abi: ROUTER_ABI, functionName: 'getAmountsOut', args: [big, [USDC.address, WBTC.address]] }))[1];
  const routed = (await pub.readContract({ address: d.router, abi: ROUTER_ABI, functionName: 'getAmountsOut', args: [big, [USDC.address, WETH.address, WBTC.address]] }))[2];
  check('multi-hop USDC→WETH→WBTC beats direct', routed > direct, `${direct} vs ${routed} sats`);

  // 3b. The frontend router (BFS over every pool) finds that path on its own, and its local
  //     amounts match the on-chain quote exactly
  const nPairs = await pub.readContract({ address: d.factory, abi: FACTORY_ABI, functionName: 'allPairsLength' });
  const pools: PoolEdge[] = [];
  for (let i = 0n; i < nPairs; i++) {
    const address = await pub.readContract({ address: d.factory, abi: FACTORY_ABI, functionName: 'allPairs', args: [i] });
    const [t0, t1, [x0, x1]] = await Promise.all([
      pub.readContract({ address, abi: PAIR_ABI, functionName: 'token0' }),
      pub.readContract({ address, abi: PAIR_ABI, functionName: 'token1' }),
      pub.readContract({ address, abi: PAIR_ABI, functionName: 'getReserve' }),
    ]);
    pools.push({ address, token0: t0, token1: t1, reserve0: x0, reserve1: x1 });
  }
  const best = bestRoute(pools, USDC.address, WBTC.address, big);
  const bestOnChain = best
    ? await pub.readContract({ address: d.router, abi: ROUTER_ABI, functionName: 'getAmountsOut', args: [big, best.path as Address[]] })
    : [];
  check(
    'routing picks USDC→WETH→WBTC, local == on-chain',
    !!best && best.path.length === 3 && best.amounts.every((a, i) => a === bestOnChain[i]),
    best ? `${best.path.length - 1} hops, ${best.amounts[best.amounts.length - 1]} sats` : 'no route',
  );

  // 4. Add + remove liquidity with slippage minimums (as the UI sends them)
  // Re-read reserves: the swap above moved the ratio (~0.66%), which would exceed 0.5% slippage
  const [n0, n1] = await pub.readContract({ address: pairAddr, abi: PAIR_ABI, functionName: 'getReserve' });
  const [nIn, nOut] = orderReserves(USDC.address, token0, n0, n1);
  const addA = 3_000n * 10n ** 6n;
  const addB = (addA * nOut) / nIn; // quote()
  await send({
    address: d.router, abi: ROUTER_ABI, functionName: 'addLiquidity',
    args: [USDC.address, WETH.address, addA, addB, applySlippage(addA, 50), applySlippage(addB, 50), account.address, deadline()],
  });
  const lp = await bal(pairAddr);
  check('addLiquidity minted LP', lp > 0n);

  await send({ address: pairAddr, abi: erc20Abi, functionName: 'approve', args: [d.router, lp] });
  await send({
    address: d.router, abi: ROUTER_ABI, functionName: 'removeLiquidity',
    args: [USDC.address, WETH.address, lp, 1n, 1n, account.address, deadline()],
  });
  check('removeLiquidity burned all LP', (await bal(pairAddr)) === 0n);

  // 4b. Remove with an EIP-2612 permit: no approve transaction, same typed data the UI signs
  await send({
    address: d.router, abi: ROUTER_ABI, functionName: 'addLiquidity',
    args: [USDC.address, WETH.address, addA, (addA * nOut) / nIn, 1n, 1n, account.address, deadline()],
  });
  const lp2 = await bal(pairAddr);
  const nonce = await pub.readContract({ address: pairAddr, abi: PAIR_ABI, functionName: 'nonces', args: [account.address] });
  const permitDeadline = deadline();
  const signature = await wallet.signTypedData(
    lpPermitTypedData({ chainId: anvil.id, pair: pairAddr, owner: account.address, spender: d.router, value: lp2, nonce, deadline: permitDeadline }),
  );
  const { r, s, v, yParity } = parseSignature(signature);
  await send({
    address: d.router, abi: ROUTER_ABI, functionName: 'removeLiquidityWithPermit',
    args: [USDC.address, WETH.address, lp2, 1n, 1n, account.address, permitDeadline, false, v !== undefined ? Number(v) : yParity + 27, r, s],
  });
  const allowanceAfter = await pub.readContract({ address: pairAddr, abi: erc20Abi, functionName: 'allowance', args: [account.address, d.router] });
  check('removeLiquidityWithPermit without approve tx', (await bal(pairAddr)) === 0n && allowanceAfter === 0n);

  // 5. A swap with an impossible minimum reverts with a custom error the UI can decode
  try {
    await pub.simulateContract({
      account, address: d.router, abi: ROUTER_ABI, functionName: 'swapExactTokensForTokens',
      args: [amountIn, maxUint256, [USDC.address, WETH.address], account.address, deadline()],
    });
    check('slippage revert decoded', false);
  } catch (e) {
    const raw = (e as { cause?: { raw?: Hex } }).cause?.raw;
    const name = raw ? decodeErrorResult({ abi: ALL_ERRORS_ABI, data: raw }).errorName : undefined;
    check('slippage revert decoded', name === 'Insufficient_OutputAmount', name);
  }

  console.log(failures === 0 ? '\nAll smoke checks passed.' : `\n${failures} check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
