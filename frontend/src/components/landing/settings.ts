/**
 * Shader settings: everything about the dot field's look that's a matter of taste.
 *
 * DEFAULT_SETTINGS is what ships. The tuner panel (ShaderTuner, shown in dev or with ?tune in
 * the URL) edits a copy kept in localStorage; "Copy settings" exports it as JSON so the values
 * can be baked back into DEFAULT_SETTINGS and the theme tokens in index.css.
 *
 * The renderers read `shaderSettings.get()` every frame, so changes apply live.
 */
import { useSyncExternalStore } from 'react';

export type PaletteId = 'rose-quartz' | 'hot-fuchsia' | 'sakura-silk' | 'velvet-magenta' | 'custom';
/** From creation-in-rose: hands with the wrist, forearms fading out; or the full reaching arms. */
export type Framing = 'hands-only' | 'full-reach';
export type Stops = [string, string, string, string, string];

/** The four palettes from creation-in-rose, deepest shadow → brightest highlight. */
export const PALETTES: Record<Exclude<PaletteId, 'custom'>, { name: string; stops: Stops }> = {
  'rose-quartz': { name: 'Rose Quartz', stops: ['#7a1045', '#bd1f6e', '#eb4798', '#f77dba', '#faa9d2'] },
  'hot-fuchsia': { name: 'Hot Fuchsia', stops: ['#6b0943', '#b81174', '#f2249c', '#ff62bc', '#ff9fd6'] },
  'sakura-silk': { name: 'Sakura Silk', stops: ['#87234b', '#c24476', '#e872a1', '#f598be', '#f9bdd6'] },
  'velvet-magenta': { name: 'Velvet Berry', stops: ['#5e0c43', '#9e1871', '#d9349c', '#f268be', '#f9a2d8'] },
};

export interface ShaderSettings {
  palette: PaletteId;
  customStops: Stops;
  /** particles on desktop; mobile uses half */
  particles: number;
  /** dot size in CSS px */
  dotSize: number;
  ambient: boolean;
  /** drift amplitude multiplier */
  drift: number;
  /** size flicker, 0..1 */
  twinkle: number;
  framing: Framing;
  /** hands size multiplier */
  handsScale: number;
  /** extra space between the fingertips and the card, CSS px */
  handsGap: number;
  /** vertical offset of the hands, fraction of the card's height (negative = up) */
  handsOffsetY: number;
  /** show the halo dust around the hands */
  halo: boolean;
  /** how spread out departures are between shapes: the length of the ribbon, 0..0.8 */
  stagger: number;
  /** thickness of the ribbon the dots travel in, viewport fraction */
  pathWidth: number;
  /** how far the ribbon swings across the page (1 = the coded path) */
  pathSweep: number;
  /** how much scrolling each dot transition takes (scroll units, ~0.9 viewport heights each) */
  travel: number;
  /** how long each feature holds, formed, before the dots travel on (same scroll units) */
  hold: number;
  /** ease the scroll to the nearest held feature when it stops mid-transition */
  snap: boolean;
  /** brightness of the pulse running along each shape */
  pulse: number;
  /** feature shape size multiplier */
  shapeSize: number;
  /** which side of the text the feature shapes sit on (desktop) */
  shapeSide: 'right' | 'left';
}

export const DEFAULT_SETTINGS: ShaderSettings = {
  palette: 'rose-quartz',
  customStops: [...PALETTES['rose-quartz'].stops],
  particles: 12000,
  dotSize: 2.5,
  ambient: true,
  drift: 1,
  twinkle: 1,
  framing: 'hands-only',
  handsScale: 1,
  handsGap: 0,
  handsOffsetY: 0,
  halo: true,
  stagger: 0.45,
  pathWidth: 0.035,
  pathSweep: 1,
  travel: 1.8,
  hold: 1,
  snap: true,
  pulse: 1,
  shapeSize: 1,
  shapeSide: 'right',
};

type NumericKey = { [K in keyof ShaderSettings]: ShaderSettings[K] extends number ? K : never }[keyof ShaderSettings];

/** Ranges for every numeric setting: used by the tuner's sliders and to clamp stored values. */
export const RANGES: Record<NumericKey, { min: number; max: number; step: number }> = {
  particles: { min: 2000, max: 18000, step: 500 },
  dotSize: { min: 1.5, max: 4.5, step: 0.1 },
  drift: { min: 0, max: 3, step: 0.1 },
  twinkle: { min: 0, max: 1, step: 0.05 },
  handsScale: { min: 0.6, max: 1.6, step: 0.05 },
  handsGap: { min: -120, max: 200, step: 4 },
  handsOffsetY: { min: -0.4, max: 0.4, step: 0.01 },
  stagger: { min: 0, max: 0.8, step: 0.05 },
  pathWidth: { min: 0, max: 0.12, step: 0.005 },
  pathSweep: { min: 0, max: 1.6, step: 0.05 },
  travel: { min: 0.8, max: 3.5, step: 0.1 },
  hold: { min: 0.4, max: 2.5, step: 0.1 },
  pulse: { min: 0, max: 2, step: 0.1 },
  shapeSize: { min: 0.6, max: 1.3, step: 0.05 },
};

const HEX = /^#[0-9a-f]{6}$/i;

/** Merges untrusted input (localStorage, a pasted JSON) over the defaults, clamping everything. */
export function sanitize(input: unknown): ShaderSettings {
  const src = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const out: ShaderSettings = { ...DEFAULT_SETTINGS, customStops: [...DEFAULT_SETTINGS.customStops] };
  for (const [key, range] of Object.entries(RANGES) as [NumericKey, (typeof RANGES)[NumericKey]][]) {
    const v = src[key];
    if (typeof v === 'number' && Number.isFinite(v)) out[key] = Math.min(range.max, Math.max(range.min, v));
  }
  if (typeof src.palette === 'string' && (src.palette === 'custom' || src.palette in PALETTES)) out.palette = src.palette as PaletteId;
  if (src.framing === 'hands-only' || src.framing === 'full-reach') out.framing = src.framing;
  if (src.shapeSide === 'left' || src.shapeSide === 'right') out.shapeSide = src.shapeSide;
  for (const key of ['ambient', 'halo', 'snap'] as const) if (typeof src[key] === 'boolean') out[key] = src[key];
  if (Array.isArray(src.customStops) && src.customStops.length === 5 && src.customStops.every((c) => typeof c === 'string' && HEX.test(c))) {
    out.customStops = src.customStops.map((c: string) => c.toLowerCase()) as Stops;
  }
  return out;
}

export function stopsOf(s: ShaderSettings): Stops {
  return s.palette === 'custom' ? s.customStops : PALETTES[s.palette].stops;
}

export function hexToRgb(hex: string): [number, number, number] {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

/**
 * The site's accent tokens, derived from a palette. index.css holds these values for the default
 * palette; the tuner overrides them live so the whole site recolours with the dots.
 */
export function themeTokens(stops: Stops) {
  const rgb = (hex: string, a: number) => `rgb(${hexToRgb(hex).join(' ')} / ${a})`;
  return {
    light: {
      '--primary': stops[1],
      '--primary-hover': stops[0],
      '--primary-soft': rgb(stops[2], 0.1),
      '--series-1': stops[1],
      '--shadow-elevated': `0 4px 12px ${rgb(stops[0], 0.06)}, 0 24px 48px -16px ${rgb(stops[1], 0.18)}`,
    },
    dark: {
      '--primary': stops[3],
      '--primary-hover': stops[4],
      '--primary-soft': rgb(stops[3], 0.14),
      '--series-1': stops[3],
    },
  };
}

// ------------------------------------------------------------------ store

const STORAGE_KEY = 'unidex.shader-settings';
const TUNE_KEY = 'unidex.tune';

/** The tuner is for the site's owner: local dev, or ?tune in the URL (remembered for the tab). */
export const tunerEnabled: boolean = (() => {
  if (typeof window === 'undefined') return false;
  try {
    if (new URLSearchParams(window.location.search).has('tune')) sessionStorage.setItem(TUNE_KEY, '1');
    return import.meta.env.DEV || sessionStorage.getItem(TUNE_KEY) === '1';
  } catch {
    return import.meta.env.DEV;
  }
})();

function load(): ShaderSettings {
  if (!tunerEnabled) return DEFAULT_SETTINGS; // visitors always get the shipped look
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? sanitize(JSON.parse(raw)) : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

let current = load();
const listeners = new Set<() => void>();

function applyTheme(s: ShaderSettings) {
  if (typeof document === 'undefined') return;
  const id = 'shader-theme';
  let style = document.getElementById(id);
  const isDefault = s.palette === DEFAULT_SETTINGS.palette && (s.palette !== 'custom' || s.customStops.join() === DEFAULT_SETTINGS.customStops.join());
  if (isDefault) return style?.remove();
  if (!style) {
    style = document.createElement('style');
    style.id = id;
    document.head.appendChild(style);
  }
  const t = themeTokens(stopsOf(s));
  const block = (vars: Record<string, string>) => Object.entries(vars).map(([k, v]) => `${k}: ${v};`).join(' ');
  style.textContent = `:root { ${block(t.light)} } .dark { ${block(t.dark)} }`;
}

export const shaderSettings = {
  get: () => current,
  set(patch: Partial<ShaderSettings>) {
    current = sanitize({ ...current, ...patch });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch {
      /* private mode: keep the change for this page only */
    }
    applyTheme(current);
    listeners.forEach((l) => l());
  },
  reset() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    current = DEFAULT_SETTINGS;
    applyTheme(current);
    listeners.forEach((l) => l());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

applyTheme(current);

export function useShaderSettings(): ShaderSettings {
  return useSyncExternalStore(shaderSettings.subscribe, shaderSettings.get, shaderSettings.get);
}
