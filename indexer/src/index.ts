import { ponder } from "ponder:registry";
import { candle, liquidityEvent, pair, priceSnapshot, swap } from "ponder:schema";
import { erc20Abi, formatUnits } from "viem";

const HOUR = 3600n;

/** token1 per token0 in human units. Display-only, so a double is fine. */
function priceOf(reserve0: bigint, reserve1: bigint, decimals0: number, decimals1: number): number {
  if (reserve0 === 0n) return 0;
  return Number(formatUnits(reserve1, decimals1)) / Number(formatUnits(reserve0, decimals0));
}

const eventId = (event: { transaction: { hash: string }; log: { logIndex: number } }) =>
  `${event.transaction.hash}-${event.log.logIndex}`;

// A new pool: record its tokens and their decimals (read once, cached by Ponder)
ponder.on("DexFactory:PairCreated", async ({ event, context }) => {
  const { token0, token1, pair: address } = event.args;
  const [decimals0, decimals1] = await Promise.all([
    context.client.readContract({ address: token0, abi: erc20Abi, functionName: "decimals" }),
    context.client.readContract({ address: token1, abi: erc20Abi, functionName: "decimals" }),
  ]);
  await context.db.insert(pair).values({
    id: address,
    token0,
    token1,
    decimals0,
    decimals1,
    reserve0: 0n,
    reserve1: 0n,
    price: 0,
    volume0: 0n,
    volume1: 0n,
    swapCount: 0,
    createdAt: event.block.timestamp,
    createdBlock: event.block.number,
  });
});

// Sync fires on every reserve change (mint, burn, swap, sync). It's the single source of
// truth for reserves and price, and drives the snapshots and OHLC candles.
ponder.on("DexPair:Sync", async ({ event, context }) => {
  const p = await context.db.find(pair, { id: event.log.address });
  if (!p) return;
  const { reserve0, reserve1 } = event.args;
  const price = priceOf(reserve0, reserve1, p.decimals0, p.decimals1);

  await context.db.update(pair, { id: p.id }).set({ reserve0, reserve1, price });
  await context.db.insert(priceSnapshot).values({
    id: eventId(event),
    pair: p.id,
    reserve0,
    reserve1,
    price,
    timestamp: event.block.timestamp,
    blockNumber: event.block.number,
  });

  // the first Sync after creation (initial deposit) has no previous price; open at the current one
  const bucket = (event.block.timestamp / HOUR) * HOUR;
  await context.db
    .insert(candle)
    .values({
      id: `${p.id}-${bucket}`,
      pair: p.id,
      bucket,
      open: p.price || price,
      high: price,
      low: price,
      close: price,
      volume0: 0n,
      volume1: 0n,
      swapCount: 0,
    })
    .onConflictDoUpdate((row) => ({ high: Math.max(row.high, price), low: Math.min(row.low, price), close: price }));
});

ponder.on("DexPair:Swap", async ({ event, context }) => {
  const p = await context.db.find(pair, { id: event.log.address });
  if (!p) return;
  const { sender, to, amount0In, amount1In, amount0Out, amount1Out } = event.args;
  const v0 = amount0In + amount0Out;
  const v1 = amount1In + amount1Out;

  await context.db.insert(swap).values({
    id: eventId(event),
    pair: p.id,
    origin: event.transaction.from,
    sender,
    to,
    amount0In,
    amount1In,
    amount0Out,
    amount1Out,
    price: p.price, // Sync for this swap was emitted (and handled) just before
    timestamp: event.block.timestamp,
    blockNumber: event.block.number,
    txHash: event.transaction.hash,
  });
  await context.db
    .update(pair, { id: p.id })
    .set((row) => ({ volume0: row.volume0 + v0, volume1: row.volume1 + v1, swapCount: row.swapCount + 1 }));

  const bucket = (event.block.timestamp / HOUR) * HOUR;
  await context.db
    .insert(candle)
    .values({
      id: `${p.id}-${bucket}`,
      pair: p.id,
      bucket,
      open: p.price,
      high: p.price,
      low: p.price,
      close: p.price,
      volume0: v0,
      volume1: v1,
      swapCount: 1,
    })
    .onConflictDoUpdate((row) => ({ volume0: row.volume0 + v0, volume1: row.volume1 + v1, swapCount: row.swapCount + 1 }));
});

ponder.on("DexPair:Mint", async ({ event, context }) => {
  await context.db.insert(liquidityEvent).values({
    id: eventId(event),
    pair: event.log.address,
    kind: "add",
    origin: event.transaction.from,
    amount0: event.args.amount0,
    amount1: event.args.amount1,
    timestamp: event.block.timestamp,
    blockNumber: event.block.number,
    txHash: event.transaction.hash,
  });
});

ponder.on("DexPair:Burn", async ({ event, context }) => {
  await context.db.insert(liquidityEvent).values({
    id: eventId(event),
    pair: event.log.address,
    kind: "remove",
    origin: event.transaction.from,
    amount0: event.args.amount0,
    amount1: event.args.amount1,
    timestamp: event.block.timestamp,
    blockNumber: event.block.number,
    txHash: event.transaction.hash,
  });
});
