/**
 * Thin client for the Ponder indexer (indexer/). GraphQL over fetch; no client library.
 * Ponder serialises bigint columns as decimal strings, so callers parse with BigInt().
 */
export const INDEXER_URL: string | undefined = (import.meta.env.VITE_INDEXER_URL as string | undefined)?.replace(/\/$/, '') || undefined;

export class IndexerError extends Error {}

export async function gql<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  if (!INDEXER_URL) throw new IndexerError('Indexer not configured');
  const res = await fetch(`${INDEXER_URL}/graphql`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new IndexerError(`Indexer HTTP ${res.status}`);
  const body = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (body.errors?.length) throw new IndexerError(body.errors[0].message);
  return body.data as T;
}

export interface Page<T> {
  items: T[];
}

// Row shapes as returned by GraphQL (bigints as strings)
export interface SnapshotRow {
  timestamp: string;
  price: number;
}
export interface CandleRow {
  pair: string;
  bucket: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume0: string;
  volume1: string;
  swapCount: number;
}
export interface SwapRow {
  id: string;
  pair: string;
  origin: string;
  amount0In: string;
  amount1In: string;
  amount0Out: string;
  amount1Out: string;
  price: number;
  timestamp: string;
  txHash: string;
}
export interface LiquidityRow {
  id: string;
  pair: string;
  kind: 'add' | 'remove';
  origin: string;
  amount0: string;
  amount1: string;
  timestamp: string;
  txHash: string;
}
