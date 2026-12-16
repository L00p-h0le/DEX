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

/**
 * A section can mark the space its shape should fill with `[data-dot-slot="<id>"]` (the footer
 * does: the mark sits in the space above its card, whatever the card's height). Measured against
 * its section, so the anchor doesn't move while the section scrolls by. Null when there's no slot,
 * or it's too small to draw in.
 */
export function measureSlot(id: SectionId, viewportWidth: number, viewportHeight: number, tuning: ShapeTuning = { size: 1, side: 'right' }): Anchor | null {
  if (typeof document === 'undefined') return null;
  const slot = document.querySelector<HTMLElement>(`[data-dot-slot="${id}"]`);
  const section = slot?.closest<HTMLElement>('[data-dot-section]');
  if (!slot || !section) return null;
  const r = slot.getBoundingClientRect();
  const s = section.getBoundingClientRect();
  if (r.height < 48 || r.width < 48) return null;
  // a margin inside the slot, so the mark doesn't touch the card or the top of the screen
  return scaled({ x: r.left / viewportWidth, y: (r.top - s.top) / viewportHeight, w: r.width / viewportWidth, h: r.height / viewportHeight, contain: true }, 0.82 * tuning.size);
}

/** Where section `id`'s shape goes: its slot when it marks one, else its fixed anchor. */
export function placeShape(id: SectionId, viewportWidth: number, viewportHeight: number, tuning?: ShapeTuning): Anchor {
  return measureSlot(id, viewportWidth, viewportHeight, tuning) ?? anchorFor(id, viewportWidth, tuning);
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
  /** per-section progress through its held (formed) phase, 0..1: drives the pulse along shapes */
  local: new Array<number>(SECTIONS.length).fill(0),
  /** true while the GSAP story drives `s`/`local` (then renderers skip `readScroll`) */
  driven: false,
  /** the smoothed scroll position while ScrollSmoother runs (else null: use window.scrollY) */
  scrollY: null as number | null,
  /** ScrollSmoother's scrollTo while it runs */
  scrollTo: null as ((y: number) => void) | null,
};

/** The page's visual scroll position: ScrollSmoother's smoothed value when it runs. */
export function currentScrollY(): number {
  return scene.scrollY ?? window.scrollY;
}

/** Scrolls the page smoothly, through ScrollSmoother when it runs. */
export function scrollPageTo(y: number) {
  if (scene.scrollTo) scene.scrollTo(y);
  else window.scrollTo({ top: y, behavior: 'smooth' });
}

type Point = [number, number];

/**
 * The ribbon's path into each section (index = destination section): two Bézier control points
 * in viewport UV (0..1, y down; outside 0..1 is fine). The dots leave the previous shape, gather
 * into a ribbon that sweeps across the page along this curve, and pour into the next shape. The
 * feature text sits on the left and is hidden while the dots travel, so the paths may cross it.
 */
const PATHS: Partial<Record<SectionId, [Point, Point]>> = {
  // from the hands (scrolled away above the viewport): a dive down the left, curling right
  curve: [[0.12, 0.3], [0.22, 1.08]],
  // a loop out through the left half
  routing: [[0.04, 0.02], [0.08, 0.98]],
  // an S across the page
  pool: [[0.18, 1.12], [0.34, -0.16]],
  // a low swing left, then up
  oracle: [[0.02, 0.8], [0.42, -0.04]],
  // a high arc left, then down
  shield: [[0.14, -0.12], [0.04, 1.12]],
  // up from below into the mark
  logo: [[0.1, 1.08], [0.22, -0.06]],
};

/** The control points into section `to`, mirrored when the shapes sit on the left. */
export function pathInto(to: SectionId, side: 'left' | 'right' = 'right'): [Point, Point] {
  const p = PATHS[to] ?? [[0.5, 0.5], [0.5, 0.5]];
  return side === 'left' ? [[1 - p[0][0], p[0][1]], [1 - p[1][0], p[1][1]]] : p;
}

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
