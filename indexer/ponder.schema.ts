import { index, onchainTable, relations } from "ponder";

/**
 * Raw token amounts are stored as bigint (exact). Prices are doubles in human units
 * (token1 per token0, decimals applied) because they're only ever charted.
 */

export const pair = onchainTable("pair", (t) => ({
  id: t.hex().primaryKey(),
  token0: t.hex().notNull(),
  token1: t.hex().notNull(),
  decimals0: t.integer().notNull(),
  decimals1: t.integer().notNull(),
  reserve0: t.bigint().notNull(),
  reserve1: t.bigint().notNull(),
  /** token1 per token0 */
  price: t.doublePrecision().notNull(),
  /** cumulative traded amount per side (amountIn + amountOut) */
  volume0: t.bigint().notNull(),
  volume1: t.bigint().notNull(),
  swapCount: t.integer().notNull(),
  createdAt: t.bigint().notNull(),
  createdBlock: t.bigint().notNull(),
}));

export const swap = onchainTable(
  "swap",
  (t) => ({
    id: t.text().primaryKey(), // txHash-logIndex
    pair: t.hex().notNull(),
    /** the EOA that sent the transaction; `sender` is usually the router */
    origin: t.hex().notNull(),
    sender: t.hex().notNull(),
    to: t.hex().notNull(),
    amount0In: t.bigint().notNull(),
    amount1In: t.bigint().notNull(),
    amount0Out: t.bigint().notNull(),
    amount1Out: t.bigint().notNull(),
    /** pool price right after the swap (token1 per token0) */
    price: t.doublePrecision().notNull(),
    timestamp: t.bigint().notNull(),
    blockNumber: t.bigint().notNull(),
    txHash: t.hex().notNull(),
  }),
  (table) => ({
    pairIdx: index().on(table.pair, table.timestamp),
    originIdx: index().on(table.origin),
  }),
);

export const liquidityEvent = onchainTable(
  "liquidity_event",
  (t) => ({
    id: t.text().primaryKey(),
    pair: t.hex().notNull(),
    kind: t.text().notNull(), // "add" | "remove"
    origin: t.hex().notNull(),
    amount0: t.bigint().notNull(),
    amount1: t.bigint().notNull(),
    timestamp: t.bigint().notNull(),
    blockNumber: t.bigint().notNull(),
    txHash: t.hex().notNull(),
  }),
  (table) => ({
    pairIdx: index().on(table.pair, table.timestamp),
    originIdx: index().on(table.origin),
  }),
);

/** One row per Sync event: the full reserve history, used for the price chart and the TWAP. */
export const priceSnapshot = onchainTable(
  "price_snapshot",
  (t) => ({
    id: t.text().primaryKey(),
    pair: t.hex().notNull(),
    reserve0: t.bigint().notNull(),
    reserve1: t.bigint().notNull(),
    price: t.doublePrecision().notNull(),
    timestamp: t.bigint().notNull(),
    blockNumber: t.bigint().notNull(),
  }),
  (table) => ({ pairIdx: index().on(table.pair, table.timestamp) }),
);

/** Hourly OHLC of the pool price plus traded volume. */
export const candle = onchainTable(
  "candle",
  (t) => ({
    id: t.text().primaryKey(), // pair-bucket
    pair: t.hex().notNull(),
    bucket: t.bigint().notNull(), // unix seconds, start of the hour
    open: t.doublePrecision().notNull(),
    high: t.doublePrecision().notNull(),
    low: t.doublePrecision().notNull(),
    close: t.doublePrecision().notNull(),
    volume0: t.bigint().notNull(),
    volume1: t.bigint().notNull(),
    swapCount: t.integer().notNull(),
  }),
  (table) => ({ pairIdx: index().on(table.pair, table.bucket) }),
);

export const pairRelations = relations(pair, ({ many }) => ({
  swaps: many(swap),
  liquidityEvents: many(liquidityEvent),
  candles: many(candle),
}));
export const swapRelations = relations(swap, ({ one }) => ({ pairRef: one(pair, { fields: [swap.pair], references: [pair.id] }) }));
export const liquidityRelations = relations(liquidityEvent, ({ one }) => ({
  pairRef: one(pair, { fields: [liquidityEvent.pair], references: [pair.id] }),
}));
export const candleRelations = relations(candle, ({ one }) => ({ pairRef: one(pair, { fields: [candle.pair], references: [pair.id] }) }));
