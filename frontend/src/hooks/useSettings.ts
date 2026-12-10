import { useSyncExternalStore } from 'react';

export interface Settings {
  /** slippage tolerance in basis points (50 = 0.5%) */
  slippageBps: number;
  /** transaction deadline in minutes */
  deadlineMinutes: number;
}

const KEY = 'unidex.settings.v1';
const DEFAULTS: Settings = { slippageBps: 50, deadlineMinutes: 20 };

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Settings>) } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

let current = load();
const listeners = new Set<() => void>();

function setSettings(patch: Partial<Settings>) {
  current = { ...current, ...patch };
  localStorage.setItem(KEY, JSON.stringify(current));
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Global swap/liquidity settings shared across views and persisted in localStorage. */
export function useSettings() {
  const settings = useSyncExternalStore(subscribe, () => current);
  return { ...settings, setSettings };
}

/** Risk message for a slippage tolerance, if any. */
export function slippageWarning(bps: number): { tone: 'warning' | 'danger'; text: string } | undefined {
  if (bps < 5) return { tone: 'warning', text: 'Very low slippage: your transaction may fail if the price moves at all.' };
  if (bps > 500) return { tone: 'danger', text: 'High slippage: bots can sandwich your trade for up to this much.' };
  if (bps > 100) return { tone: 'warning', text: 'Above 1%: your trade may be front-run.' };
  return undefined;
}

/** Unix-seconds deadline from now. */
export function deadlineFromNow(minutes: number): bigint {
  return BigInt(Math.floor(Date.now() / 1000) + Math.max(1, minutes) * 60);
}
