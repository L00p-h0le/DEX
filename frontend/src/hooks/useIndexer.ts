import { useQuery } from '@tanstack/react-query';
import { useChainNow } from './useChainNow';
import { INDEXER_URL, gql, type CandleRow, type LiquidityRow, type Page, type SnapshotRow, type SwapRow } from '../utils/indexer';
import type { PricePoint } from '../utils/twap';

/** Indexer reads poll on their own cadence; they aren't invalidated per block like contract reads. */
const POLL = 5_000;
const enabled = !!INDEXER_URL;

export function useIndexerStatus() {
  return useQuery({
    queryKey: ['indexer', 'ready'],
    enabled,
    refetchInterval: 15_000,
    retry: false,
    queryFn: async () => {
      const res = await fetch(`${INDEXER_URL}/ready`);
      return res.ok;
    },
  });
}

/**
 * Price history of a pair since `since`, plus the last point before it (so the step line
 * and the TWAP start with the price that was in force at the window start).
 */
export function usePriceHistory(pair: string | undefined, since: number | undefined) {
  return useQuery({
    queryKey: ['indexer', 'prices', pair, since],
    enabled: enabled && !!pair && since !== undefined,
    refetchInterval: POLL,
    queryFn: async (): Promise<PricePoint[]> => {
      const data = await gql<{ inWindow: Page<SnapshotRow>; before: Page<SnapshotRow> }>(
        `query ($pair: String!, $since: BigInt!) {
          inWindow: priceSnapshots(where: { pair: $pair, timestamp_gte: $since }, orderBy: "timestamp", orderDirection: "asc", limit: 1000) {
            items { timestamp price }
          }
          before: priceSnapshots(where: { pair: $pair, timestamp_lt: $since }, orderBy: "timestamp", orderDirection: "desc", limit: 1) {
            items { timestamp price }
          }
        }`,
        { pair: pair!.toLowerCase(), since: String(since) },
      );
      return [...data.before.items, ...data.inWindow.items].map((r) => ({ t: Number(r.timestamp), p: r.price }));
    },
  });
}

/** Hourly candles for one or many pairs since `since`. */
export function useCandles(pairs: readonly string[], since: number | undefined) {
  return useQuery({
    queryKey: ['indexer', 'candles', pairs.join(','), since],
    enabled: enabled && pairs.length > 0 && since !== undefined,
    refetchInterval: POLL,
    queryFn: async () => {
      const data = await gql<{ candles: Page<CandleRow> }>(
        `query ($pairs: [String!], $since: BigInt!) {
          candles(where: { pair_in: $pairs, bucket_gte: $since }, orderBy: "bucket", orderDirection: "asc", limit: 1000) {
            items { pair bucket open high low close volume0 volume1 swapCount }
          }
        }`,
        { pairs: pairs.map((p) => p.toLowerCase()), since: String(since) },
      );
      return data.candles.items;
    },
  });
}

export function useRecentSwaps(pair: string | undefined, limit = 15) {
  return useQuery({
    queryKey: ['indexer', 'swaps', pair, limit],
    enabled: enabled && !!pair,
    refetchInterval: POLL,
    queryFn: async () => {
      const data = await gql<{ swaps: Page<SwapRow> }>(
        `query ($pair: String!, $limit: Int!) {
          swaps(where: { pair: $pair }, orderBy: "timestamp", orderDirection: "desc", limit: $limit) {
            items { id pair origin amount0In amount1In amount0Out amount1Out price timestamp txHash }
          }
        }`,
        { pair: pair!.toLowerCase(), limit },
      );
      return data.swaps.items;
    },
  });
}

export type ActivityRow = ({ type: 'swap' } & SwapRow) | ({ type: 'liquidity' } & LiquidityRow);

/** Everything an address did (swaps + liquidity), newest first. `origin` = the EOA that sent the tx. */
export function useAccountActivity(account: string | undefined, limit = 25) {
  return useQuery({
    queryKey: ['indexer', 'activity', account, limit],
    enabled: enabled && !!account,
    refetchInterval: POLL,
    queryFn: async (): Promise<ActivityRow[]> => {
      const data = await gql<{ swaps: Page<SwapRow>; liquidityEvents: Page<LiquidityRow> }>(
        `query ($who: String!, $limit: Int!) {
          swaps(where: { origin: $who }, orderBy: "timestamp", orderDirection: "desc", limit: $limit) {
            items { id pair origin amount0In amount1In amount0Out amount1Out price timestamp txHash }
          }
          liquidityEvents(where: { origin: $who }, orderBy: "timestamp", orderDirection: "desc", limit: $limit) {
            items { id pair kind origin amount0 amount1 timestamp txHash }
          }
        }`,
        { who: account!.toLowerCase(), limit },
      );
      return [
        ...data.swaps.items.map((s) => ({ type: 'swap' as const, ...s })),
        ...data.liquidityEvents.items.map((l) => ({ type: 'liquidity' as const, ...l })),
      ]
        .sort((a, b) => Number(b.timestamp) - Number(a.timestamp))
        .slice(0, limit);
    },
  });
}

export const indexerEnabled = enabled;
export { useChainNow };
