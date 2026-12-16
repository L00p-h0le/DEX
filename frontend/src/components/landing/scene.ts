/**
 * What the landing page's dot renderer needs from the page: where the page is scrolled to.
 *
 * The dots form the hands around the hero card. They're laid out in page pixels (hands/layout.ts)
 * and shifted by the scroll, so they scroll away with the hero. While GSAP's ScrollSmoother runs
 * (story.ts) the page on screen lags the native scroll position, so the smoothed value is published
 * here and the renderers follow it.
 *
 * State lives in a mutable object rather than React state: it changes every frame, and the
 * renderer reads it in requestAnimationFrame without re-rendering the page.
 */
export const scene = {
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

/** Scrolls the page smoothly to the element with `id` (an in-page link that works with ScrollSmoother). */
export function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  // the element's place in the page: its position on screen plus how far the page is scrolled
  scrollPageTo(Math.max(0, el.getBoundingClientRect().top + currentScrollY()));
}
