import { useSyncExternalStore } from 'react';
import type { Hash } from 'viem';

export type TxPhase = 'wallet' | 'pending' | 'success' | 'error';

export interface TxState {
  id: number;
  label: string;
  phase: TxPhase;
  chainId: number;
  hash?: Hash;
  error?: string;
  /** show the blocking modal (primary actions) vs. toast only (approvals, faucet) */
  modal: boolean;
}

let current: TxState | null = null;
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const txStore = {
  start(label: string, chainId: number, modal: boolean): number {
    current = { id: nextId++, label, phase: 'wallet', chainId, modal };
    emit();
    return current.id;
  },
  update(id: number, patch: Partial<Omit<TxState, 'id'>>) {
    if (current?.id !== id) return; // a newer transaction replaced this one
    current = { ...current, ...patch };
    emit();
  },
  dismiss() {
    current = null;
    emit();
  },
};

export function useCurrentTx(): TxState | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}
