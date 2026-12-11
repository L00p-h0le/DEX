/**
 * Generates a few days of realistic-looking trading on a local Anvil deployment, so the
 * indexer has history to chart: random swaps across all pools, occasional liquidity changes,
 * and the chain clock advanced between trades. Also pokes the 24h TWAP oracle when it's due.
 *
 *   npm run simulate              # ~72h of chain time
 *   npm run simulate -- 200       # number of trades
 *
 * Uses Anvil account #3 (funded by the deployer, account #0, via FaucetToken.ownerMint).
 * Never point this at a real network: it advances block time with anvil-only RPC methods.
 */
import { createPublicClient, createTestClient, createWalletClient, erc20Abi, http, maxUint256, type Address } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { anvil } from 'viem/chains';
import { FACTORY_ABI, FAUCET_TOKEN_ABI, ORACLE_ABI, PAIR_ABI, ROUTER_ABI } from '../src/constants/abi.ts';
import { DEPLOYMENTS } from '../src/config/deployments.ts';

const deployer = privateKeyToAccount('0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80');
const trader = privateKeyToAccount('0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6');
const transport = http();
const pub = createPublicClient({ chain: anvil, transport });
const test = createTestClient({ chain: anvil, transport, mode: 'anvil' });
const asDeployer = createWalletClient({ chain: anvil, transport, account: deployer });
const asTrader = createWalletClient({ chain: anvil, transport, account: trader });

const d = DEPLOYMENTS[anvil.id]!;

type Wallet = typeof asTrader;
async function send(wallet: Wallet, req: Omit<Parameters<Wallet['writeContract']>[0], 'account' | 'chain'>) {
  // pad estimates: a same-second estimate skips DexPair's price-accumulator writes (see smoke-anvil.ts)
  const gas = await pub.estimateContractGas({ ...req, account: wallet.account } as Parameters<typeof pub.estimateContractGas>[0]);
  const hash = await wallet.writeContract({ ...req, gas: (gas * 125n) / 100n } as Parameters<Wallet['writeContract']>[0]);
  const receipt = await pub.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') throw new Error(`reverted: ${hash}`);
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);

async function main() {
  const trades = Number(process.argv[2] ?? 150);
  const tokens = d.tokens;

  // fund the trader generously and approve the router once
  for (const t of tokens) {
    const whole = { USDC: 2_000_000n, WBTC: 40n, WETH: 800n }[t.symbol] ?? 1_000n;
    await send(asDeployer, { address: t.address, abi: FAUCET_TOKEN_ABI, functionName: 'ownerMint', args: [trader.address, whole * 10n ** BigInt(t.decimals)] });
    await send(asTrader, { address: t.address, abi: erc20Abi, functionName: 'approve', args: [d.router, maxUint256] });
  }

  const nPairs = await pub.readContract({ address: d.factory, abi: FACTORY_ABI, functionName: 'allPairsLength' });
  const pairs: { address: Address; token0: Address; token1: Address }[] = [];
  for (let i = 0n; i < nPairs; i++) {
    const address = await pub.readContract({ address: d.factory, abi: FACTORY_ABI, functionName: 'allPairs', args: [i] });
    const [token0, token1] = await Promise.all([
      pub.readContract({ address, abi: PAIR_ABI, functionName: 'token0' }),
      pub.readContract({ address, abi: PAIR_ABI, functionName: 'token1' }),
    ]);
    pairs.push({ address, token0, token1 });
    await send(asTrader, { address, abi: erc20Abi, functionName: 'approve', args: [d.router, maxUint256] });
  }

  // each pool gets a slow random drift so charts show trends, not pure noise
  const drift = pairs.map(() => rand(-0.3, 0.3));
  let oracleUpdates = 0;

  for (let i = 0; i < trades; i++) {
    await test.increaseTime({ seconds: Math.round(rand(600, 3000)) }); // 10–50 min between trades
    await test.mine({ blocks: 1 });
    const now = (await pub.getBlock()).timestamp;

    const p = i % 7 === 6 ? pairs[Math.floor(rand(0, pairs.length))] : pairs[i % pairs.length];
    const k = pairs.indexOf(p);
    const [r0, r1] = await pub.readContract({ address: p.address, abi: PAIR_ABI, functionName: 'getReserve' });
    const buy0 = Math.random() < 0.5 + drift[k]; // buy token0 (sell token1) more often when drift > 0
    const [tokenIn, tokenOut, reserveIn] = buy0 ? [p.token1, p.token0, r1] : [p.token0, p.token1, r0];
    const amountIn = (reserveIn * BigInt(Math.round(rand(5, 120)))) / 10_000n; // 0.05%–1.2% of the pool

    if (i % 25 === 24) {
      // occasional LP activity: add ~2% then sometimes pull some back out
      const add0 = (r0 * 2n) / 100n;
      const add1 = (r1 * 2n) / 100n;
      await send(asTrader, { address: d.router, abi: ROUTER_ABI, functionName: 'addLiquidity', args: [p.token0, p.token1, add0, add1, 0n, 0n, trader.address, now + 600n] });
      if (Math.random() < 0.5) {
        const lp = await pub.readContract({ address: p.address, abi: erc20Abi, functionName: 'balanceOf', args: [trader.address] });
        await send(asTrader, { address: d.router, abi: ROUTER_ABI, functionName: 'removeLiquidity', args: [p.token0, p.token1, lp / 3n, 0n, 0n, trader.address, now + 600n] });
      }
    }

    await send(asTrader, {
      address: d.router,
      abi: ROUTER_ABI,
      functionName: 'swapExactTokensForTokens',
      args: [amountIn, 0n, [tokenIn, tokenOut], trader.address, now + 600n],
    });

    // the 24h oracle can update once a full period has passed since its last observation
    const oracle = d.oracle?.address;
    if (oracle) {
      const last = await pub.readContract({ address: oracle, abi: ORACLE_ABI, functionName: 'blockTimestampLast' });
      if (now - BigInt(last) >= 86_400n) {
        await send(asTrader, { address: oracle, abi: ORACLE_ABI, functionName: 'update' });
        oracleUpdates++;
      }
    }
    if ((i + 1) % 25 === 0) console.log(`${i + 1}/${trades} trades`);
  }

  const end = (await pub.getBlock()).timestamp;
  console.log(`done: ${trades} trades, ${oracleUpdates} oracle update(s), chain time now ${new Date(Number(end) * 1000).toISOString()}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
