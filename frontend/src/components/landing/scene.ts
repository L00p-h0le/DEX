/**
 * The contract between the landing page's DOM and its dot renderer.
 *
 * Sections are tall DOM blocks marked `data-dot-section`. While the visitor scrolls, `readScroll`
 * turns their positions into one continuous value `s` (0 = hero, 1 = curve, …): the renderer
 * morphs shape floor(s) → ceil(s) by frac(s). `local[i]` is how far section i's pinned area has
 * been scrolled (0..1), used for in-section animation (the pulse along the route, the trade
 * sliding along the curve).
 *
 * State lives in a mutable object rather than React state: it changes every frame, and the
 * renderer reads it in requestAnimationFrame without re-rendering the page.
 */
export const SECTIONS = ['hands', 'curve', 'routing', 'pool', 'oracle', 'shield', 'logo'] as const;
export type SectionId = (typeof SECTIONS)[number];

/** Where a section's shape sits, as fractions of the viewport. */
export interface Anchor {
  x: number;
  y: number;
  w: number;
  h: number;
  /** keep the shape's aspect ratio (true) or stretch it over the box */
  contain: boolean;
}

const FEATURE_DESKTOP: Anchor = { x: 0.5, y: 0.14, w: 0.44, h: 0.72, contain: true };
const FEATURE_MOBILE: Anchor = { x: 0.06, y: 0.12, w: 0.88, h: 0.4, contain: true };

/** Tunable placement of the feature shapes (see settings.ts). */
export interface ShapeTuning {
  size: number;
  side: 'left' | 'right';
}

function scaled(a: Anchor, size: number): Anchor {
  const w = a.w * size;
  const h = a.h * size;
  return { ...a, x: a.x + (a.w - w) / 2, y: a.y + (a.h - h) / 2, w, h };
}

export function anchorFor(id: SectionId, viewportWidth: number, tuning: ShapeTuning = { size: 1, side: 'right' }): Anchor {
  const mobile = viewportWidth < 768;
  if (id === 'hands') return { x: 0, y: mobile ? 0.12 : 0.06, w: 1, h: mobile ? 0.5 : 0.88, contain: false };
  if (id === 'logo') return scaled(mobile ? { x: 0.15, y: 0.08, w: 0.7, h: 0.42, contain: true } : { x: 0.3, y: 0.06, w: 0.4, h: 0.56, contain: true }, tuning.size);
  if (mobile) return scaled(FEATURE_MOBILE, tuning.size);
  return scaled(tuning.side === 'left' ? { ...FEATURE_DESKTOP, x: 1 - FEATURE_DESKTOP.x - FEATURE_DESKTOP.w } : FEATURE_DESKTOP, tuning.size);
}

/** Maps a shape point in [-1, 1]² to viewport CSS px through an anchor. */
export function projectThrough(a: Anchor, w: number, h: number, x: number, y: number): [number, number] {
  let bw = a.w * w;
  let bh = a.h * h;
  let ox = a.x * w;
  let oy = a.y * h;
  if (a.contain) {
    const side = Math.min(bw, bh);
    ox += (bw - side) / 2;
    oy += (bh - side) / 2;
    bw = bh = side;
  }
  return [ox + ((x + 1) / 2) * bw, oy + ((1 - y) / 2) * bh];
}

export const scene = {
  /** continuous section position: 0 = hero … SECTIONS.length - 1 = footer */
  s: 0,
  /** per-section scroll progress through its pinned area */
  local: new Array<number>(SECTIONS.length).fill(0),
  /** 0..1, eased toward `flowTarget`: dots streaming between the hands while a quote is live */
  flow: 0,
  flowTarget: 0,
  /** the tuner's "Preview stream": run the stream without a quote */
  flowPreview: false,
  /** pointer in CSS pixels (or off-screen) */
  pointer: { x: -1e4, y: -1e4 },
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Recomputes `scene.s` and `scene.local` from the section elements' positions. */
export function readScroll(sections: readonly Pick<HTMLElement, 'getBoundingClientRect'>[], viewportHeight: number) {
  let s = 0;
  sections.forEach((el, i) => {
    const rect = el.getBoundingClientRect();
    // morph into section i while its top travels from the bottom of the viewport to 25% down;
    // sections still below the viewport don't count
    const entering = (viewportHeight - rect.top) / (viewportHeight * 0.75);
    if (i > 0 && entering > 0) s = Math.max(s, i - 1 + clamp01(entering));
    const pinned = rect.height - viewportHeight;
    scene.local[i] = pinned > 0 ? clamp01(-rect.top / pinned) : clamp01(-rect.top / rect.height);
  });
  scene.s = s;
}
