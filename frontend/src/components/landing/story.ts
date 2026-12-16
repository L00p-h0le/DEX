/**
 * The swap page's motion, in GSAP. Loaded lazily by SwapPage (its own chunk).
 *
 * - ScrollSmoother glides #smooth-content (AppLayout) with inertia. Its smoothed position is
 *   published as `scene.scrollY`, so the dot renderers keep the hands on the card.
 * - The hero reveals on load: "Swap" rises in by character, then the card fades in (it must not
 *   move: the hands are laid out from its rectangle) and the buttons rise.
 * - Each section heading ([data-reveal-section]) rises in once, as it scrolls into view.
 *
 * Everything runs under prefers-reduced-motion: no-preference; otherwise nothing is hidden.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollSmoother } from 'gsap/ScrollSmoother';
import { SplitText } from 'gsap/SplitText';
import { scene } from './scene';

gsap.registerPlugin(ScrollTrigger, ScrollSmoother, SplitText);

const MOTION = '(prefers-reduced-motion: no-preference)';

/**
 * Masks clip at the line box. Swiss leading (< 1) puts descenders and accents outside it, and
 * negative tracking lets the last glyph overhang the line's width. Pad the masks on every side and
 * cancel the padding with negative margins: same layout, no clipping.
 */
function padMasks(masks: Element[]) {
  for (const m of masks) {
    const s = (m as HTMLElement).style;
    s.padding = '0.14em 0.12em';
    s.margin = '-0.14em -0.12em';
  }
}

function releasePending(root: HTMLElement) {
  root.querySelectorAll('[data-reveal-pending]').forEach((el) => el.removeAttribute('data-reveal-pending'));
}

// ------------------------------------------------------------------ smoother

function startSmoother(): () => void {
  const wrapper = document.getElementById('smooth-wrapper');
  const content = document.getElementById('smooth-content');
  if (!wrapper || !content) return () => {};
  // CSS smooth scrolling (index.css, for in-page links) would turn every scroll GSAP sets into a
  // native smooth-scroll that restarts each frame and barely moves
  const html = document.documentElement;
  const scrollBehavior = html.style.scrollBehavior;
  html.style.scrollBehavior = 'auto';
  const smoother = ScrollSmoother.create({ wrapper, content, smooth: 1.1, smoothTouch: 0.1 });
  // the content is translated by minus the smoothed scroll: that's where things are on screen
  const sync = () => {
    scene.scrollY = -(gsap.getProperty(content, 'y') as number) || 0;
  };
  gsap.ticker.add(sync);
  sync();
  scene.scrollTo = (y) => smoother.scrollTo(y, true);
  return () => {
    gsap.ticker.remove(sync);
    scene.scrollY = null;
    scene.scrollTo = null;
    smoother.kill();
    html.style.scrollBehavior = scrollBehavior;
  };
}

// ---------------------------------------------------------------------- hero

function revealHero(root: HTMLElement): gsap.Context {
  return gsap.context(() => {
    const title = root.querySelector<HTMLElement>('[data-reveal="hero-title"]');
    const card = root.querySelector<HTMLElement>('[data-reveal="hero-card"]');
    const cta = root.querySelector<HTMLElement>('[data-reveal="hero-cta"]');
    // Starting states are set explicitly before the CSS pre-hide is released: a from() tween placed
    // later in a timeline doesn't render its start until it begins, which let the card and buttons
    // flash visible for a moment.
    const chars = title ? SplitText.create(title, { type: 'chars,lines', mask: 'lines' }) : undefined;
    if (chars) padMasks(chars.masks);
    if (chars) gsap.set(chars.chars, { yPercent: 115 });
    if (card) gsap.set(card, { autoAlpha: 0 });
    const buttons = cta ? [...cta.children] : [];
    // the buttons carry a CSS colour/opacity transition, which would ease gsap.set's opacity 0 in
    // over ~200ms (a visible flash): switch it off until the reveal is done
    if (buttons.length) gsap.set(buttons, { autoAlpha: 0, y: 16, transition: 'none' });

    const tl = gsap.timeline({ delay: 0.05 });
    if (chars) tl.to(chars.chars, { yPercent: 0, duration: 1.2, ease: 'expo.out', stagger: 0.06 }, 0);
    if (card) tl.to(card, { autoAlpha: 1, duration: 1, ease: 'power2.out' }, 0.25);
    if (buttons.length) tl.to(buttons, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'expo.out', stagger: 0.08, clearProps: 'transition' }, 0.45);
    // the tweens now hold the starting state, so the CSS pre-hide can go
    releasePending(root);
  }, root);
}

// ------------------------------------------------------------------ sections

/** Section headings: the eyebrow fades up, the headline's lines rise out of their masks. Once. */
function revealSections(root: HTMLElement): gsap.Context {
  return gsap.context(() => {
    for (const block of root.querySelectorAll<HTMLElement>('[data-reveal-section]')) {
      const eyebrow = block.querySelector<HTMLElement>('[data-reveal="eyebrow"]');
      const title = block.querySelector<HTMLElement>('[data-reveal="title"]');
      const lines = title ? SplitText.create(title, { type: 'lines', mask: 'lines' }) : undefined;
      if (lines) padMasks(lines.masks);
      const tl = gsap.timeline({ scrollTrigger: { trigger: block, start: 'top 85%', once: true } });
      if (eyebrow) tl.from(eyebrow, { autoAlpha: 0, y: 12, duration: 0.5, ease: 'power2.out' }, 0);
      if (lines) tl.from(lines.lines, { yPercent: 115, duration: 1, ease: 'expo.out', stagger: 0.08 }, 0.05);
    }
  }, root);
}

// --------------------------------------------------------------------- start

/** Starts the motion under `root`; the returned function undoes all of it. */
export function startStory(root: HTMLElement): () => void {
  if (!window.matchMedia(MOTION).matches) {
    releasePending(root);
    return () => {};
  }
  let disposed = false;
  let hero: gsap.Context | undefined;
  let sections: gsap.Context | undefined;
  const stopSmoother = startSmoother();

  // split text only once the display font is in, so its lines can't re-break mid-animation
  const fontsReady = Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 1200))]);
  void fontsReady.then(() => {
    if (disposed) return;
    hero = revealHero(root);
    sections = revealSections(root);
    ScrollTrigger.refresh();
  });

  return () => {
    disposed = true;
    sections?.revert();
    hero?.revert();
    stopSmoother();
    releasePending(root);
  };
}
