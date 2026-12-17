/**
 * Bento settings: how the swap page's feature grid (MagicBento) looks and which cards it shows.
 *
 * DEFAULT_BENTO is what ships. The owner's panel (Tuners.tsx, shown in dev or with ?tune) edits a
 * copy kept in localStorage; "Copy settings" exports it as JSON so the picks can be baked back in
 * here. Visitors always get the defaults.
 */
import { useSyncExternalStore } from 'react';
import type { MagicBentoVisual } from './MagicBento';
import { tunerEnabled } from './settings';

export const CARD_IDS = ['curve', 'routing', 'twap', 'permit', 'flash', 'analytics', 'trust'] as const;
export type CardId = (typeof CARD_IDS)[number];

/** MagicBento's own artwork, by name. */
export const BUILT_IN_VISUALS: readonly MagicBentoVisual[] = ['analytics', 'dashboard', 'collaboration', 'automation', 'integration', 'security'];
/** A card's artwork: ours (`custom`), one of MagicBento's, or none. */
export type CardVisual = 'custom' | 'none' | MagicBentoVisual;

export interface CardSetting {
  id: CardId;
  show: boolean;
  visual: CardVisual;
  colSpan: number;
  rowSpan: number;
}

export interface BentoSettings {
  columns: number;
  rowHeight: number;
  gap: number;
  radius: number;
  theme: 'light' | 'dark';
  /** the lights and accents: the site's primary, the ink colour, or `glowCustom` */
  glow: 'primary' | 'ink' | 'custom';
  glowCustom: string;
  textAutoHide: boolean;
  enableBorderGlow: boolean;
  enableSpotlight: boolean;
  spotlightRadius: number;
  enableStars: boolean;
  particleCount: number;
  enableTilt: boolean;
  enableMagnetism: boolean;
  clickEffect: boolean;
  intro: boolean;
  disableAnimations: boolean;
  /** in display order */
  cards: CardSetting[];
}

const card = (id: CardId, colSpan = 1, rowSpan = 1): CardSetting => ({ id, show: true, visual: 'custom', colSpan, rowSpan });

export const DEFAULT_BENTO: BentoSettings = {
  columns: 4,
  rowHeight: 200,
  gap: 12,
  radius: 20,
  theme: 'light',
  glow: 'primary',
  glowCustom: '#bd1f6e',
  textAutoHide: true,
  enableBorderGlow: true,
  enableSpotlight: true,
  spotlightRadius: 300,
  enableStars: true,
  particleCount: 24,
  enableTilt: false,
  enableMagnetism: false,
  clickEffect: true,
  intro: true,
  disableAnimations: false,
  // four columns: the curve takes a 2×2 block, four singles beside it, then two wide cards. The
  // indexer card keeps our art (MagicBento's dashboard look with live numbers), not the built-in one
  cards: [card('curve', 2, 2), card('routing'), card('twap'), card('permit'), card('flash'), card('analytics', 2), card('trust', 2)],
};

type NumericKey = { [K in keyof BentoSettings]: BentoSettings[K] extends number ? K : never }[keyof BentoSettings];
type BooleanKey = { [K in keyof BentoSettings]: BentoSettings[K] extends boolean ? K : never }[keyof BentoSettings];

/** Ranges for the numeric settings: the panel's sliders, and clamping stored values. */
export const BENTO_RANGES: Record<NumericKey, { min: number; max: number; step: number }> = {
  columns: { min: 1, max: 6, step: 1 },
  rowHeight: { min: 120, max: 320, step: 10 },
  gap: { min: 0, max: 32, step: 1 },
  radius: { min: 0, max: 40, step: 1 },
  spotlightRadius: { min: 80, max: 600, step: 10 },
  particleCount: { min: 0, max: 120, step: 4 },
};

const BOOLEANS: BooleanKey[] = [
  'textAutoHide', 'enableBorderGlow', 'enableSpotlight', 'enableStars', 'enableTilt', 'enableMagnetism', 'clickEffect', 'intro', 'disableAnimations',
];
export const SPAN = { col: { min: 1, max: 4 }, row: { min: 1, max: 3 } };

const HEX = /^#[0-9a-f]{6}$/i;
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const isVisual = (v: unknown): v is CardVisual => v === 'custom' || v === 'none' || BUILT_IN_VISUALS.includes(v as MagicBentoVisual);

/** Merges untrusted input (localStorage, a pasted JSON) over the defaults, clamping everything. */
export function sanitizeBento(input: unknown): BentoSettings {
  const src = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const out: BentoSettings = { ...DEFAULT_BENTO, cards: DEFAULT_BENTO.cards.map((c) => ({ ...c })) };
  for (const [key, r] of Object.entries(BENTO_RANGES) as [NumericKey, (typeof BENTO_RANGES)[NumericKey]][]) {
    const v = src[key];
    if (typeof v === 'number' && Number.isFinite(v)) out[key] = clamp(Math.round(v / r.step) * r.step, r.min, r.max);
  }
  for (const key of BOOLEANS) if (typeof src[key] === 'boolean') out[key] = src[key];
  if (src.theme === 'light' || src.theme === 'dark') out.theme = src.theme;
  if (src.glow === 'primary' || src.glow === 'ink' || src.glow === 'custom') out.glow = src.glow;
  if (typeof src.glowCustom === 'string' && HEX.test(src.glowCustom)) out.glowCustom = src.glowCustom.toLowerCase();

  if (Array.isArray(src.cards)) {
    // keep the stored order for known cards (each once), then any card the store didn't have
    const seen = new Set<CardId>();
    const cards: CardSetting[] = [];
    for (const raw of src.cards as unknown[]) {
      const c = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const id = c.id as CardId;
      if (!CARD_IDS.includes(id) || seen.has(id)) continue;
      seen.add(id);
      const base = DEFAULT_BENTO.cards.find((d) => d.id === id)!;
      cards.push({
        id,
        show: typeof c.show === 'boolean' ? c.show : base.show,
        visual: isVisual(c.visual) ? c.visual : base.visual,
        colSpan: typeof c.colSpan === 'number' && Number.isFinite(c.colSpan) ? clamp(Math.round(c.colSpan), SPAN.col.min, SPAN.col.max) : base.colSpan,
        rowSpan: typeof c.rowSpan === 'number' && Number.isFinite(c.rowSpan) ? clamp(Math.round(c.rowSpan), SPAN.row.min, SPAN.row.max) : base.rowSpan,
      });
    }
    for (const d of DEFAULT_BENTO.cards) if (!seen.has(d.id)) cards.push({ ...d });
    out.cards = cards;
  }
  return out;
}

// ------------------------------------------------------------------ store

const STORAGE_KEY = 'unidex.bento-settings';

function load(): BentoSettings {
  if (!tunerEnabled) return DEFAULT_BENTO; // visitors always get the shipped grid
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? sanitizeBento(JSON.parse(raw)) : DEFAULT_BENTO;
  } catch {
    return DEFAULT_BENTO;
  }
}

let current = load();
const listeners = new Set<() => void>();

export const bentoSettings = {
  get: () => current,
  set(patch: Partial<BentoSettings>) {
    current = sanitizeBento({ ...current, ...patch });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch {
      /* private mode: keep the change for this page only */
    }
    listeners.forEach((l) => l());
  },
  /** Changes one card. */
  setCard(id: CardId, patch: Partial<Omit<CardSetting, 'id'>>) {
    bentoSettings.set({ cards: current.cards.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
  },
  /** Moves a card one place earlier (-1) or later (1). */
  moveCard(id: CardId, by: -1 | 1) {
    const cards = [...current.cards];
    const i = cards.findIndex((c) => c.id === id);
    const j = i + by;
    if (i < 0 || j < 0 || j >= cards.length) return;
    [cards[i], cards[j]] = [cards[j], cards[i]];
    bentoSettings.set({ cards });
  },
  reset() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    current = DEFAULT_BENTO;
    listeners.forEach((l) => l());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};

export function useBentoSettings(): BentoSettings {
  return useSyncExternalStore(bentoSettings.subscribe, bentoSettings.get, bentoSettings.get);
}
