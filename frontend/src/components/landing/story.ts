/**
 * The swap page's scroll story, in GSAP. Loaded lazily by SwapPage (its own chunk).
 *
 * - ScrollSmoother glides #smooth-content (AppLayout) with inertia. Its smoothed position is
 *   published as `scene.scrollY`, so the dot renderers keep the hands on the card.
 * - The hero reveals on load: "Swap" rises in by character, then the card fades in (it must not
 *   move: the hands are laid out from its rectangle) and the buttons rise.
 * - The stage ([data-stage]) is pinned and played as one scroll-scrubbed timeline. For each panel:
 *   the dots travel along their ribbon into its shape (`scene.s`), the text rises in, the panel
 *   holds (the pulse runs along the shape, `scene.local`), then the text leaves. The transition
 *   and hold lengths and snapping come from the shader settings; changing them rebuilds the stage.
 *
 * Everything runs under prefers-reduced-motion: no-preference. With reduced motion the stage
 * panels stay plain stacked sections and nothing is hidden.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollSmoother } from 'gsap/ScrollSmoother';
import { SplitText } from 'gsap/SplitText';
import { scene, SECTIONS, type SectionId } from './scene';
import { shaderSettings } from './settings';

gsap.registerPlugin(ScrollTrigger, ScrollSmoother, SplitText);

const MOTION = '(prefers-reduced-motion: no-preference)';
/** how far `scene.s` gets (hero → first feature) while the stage scrolls up into place */
const ENTER = 0.45;
/**
 * How far through a transition (dot progress) a panel's text starts to arrive. The ribbon sweeps
 * through the text column mid-flight and its last dots leave late (stagger): at 0.9 about nine in
 * ten dots have landed and the rest are a few pixels out, so the shape reads as formed when the
 * text comes in, not as a stream passing under it.
 */
const TEXT_AT = 0.9;
/** seconds the scrubbed animations take to catch up with the scroll: higher is softer */
const SCRUB = 1.6;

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
  // CSS smooth scrolling (index.css, for in-page links) would turn every scroll GSAP sets (the
  // smoother's, the snap glide's) into a native smooth-scroll that restarts each frame and barely moves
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

// --------------------------------------------------------------------- stage

/**
 * A panel's text arriving: index, headline lines (masked), then description, CTA and extras.
 * Starting states are set up front (not from() tweens, which only render their start once they
 * begin), so nothing shows before its turn.
 */
function textIn(panel: HTMLElement): gsap.core.Timeline {
  const part = (name: string) => [...panel.querySelectorAll<HTMLElement>(`[data-part="${name}"]`)];
  const tl = gsap.timeline();
  // a card holding the copy (the footer's call to action) rises in first, its copy just after
  const card = part('card');
  const lead = card.length ? 0.15 : 0;
  if (card.length) {
    gsap.set(card, { autoAlpha: 0, y: 48 });
    tl.to(card, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out' }, 0);
  }
  const index = part('index');
  if (index.length) {
    gsap.set(index, { autoAlpha: 0, y: 14 });
    tl.to(index, { autoAlpha: 1, y: 0, duration: 0.25, ease: 'power2.out' }, lead);
  }
  for (const title of part('title')) {
    const split = SplitText.create(title, { type: 'lines', mask: 'lines' });
    padMasks(split.masks);
    gsap.set(split.lines, { yPercent: 115 });
    tl.to(split.lines, { yPercent: 0, duration: 0.45, stagger: 0.06, ease: 'power3.out' }, lead + 0.02);
  }
  const rest = [...part('desc'), ...part('cta'), ...part('extra')];
  if (rest.length) {
    gsap.set(rest, { autoAlpha: 0, y: 24 });
    tl.to(rest, { autoAlpha: 1, y: 0, duration: 0.35, stagger: 0.06, ease: 'power2.out' }, lead + 0.15);
  }
  return tl;
}

function buildStage(root: HTMLElement): gsap.Context | undefined {
  const stage = root.querySelector<HTMLElement>('[data-stage]');
  if (!stage) return undefined;
  const panels = [...stage.querySelectorAll<HTMLElement>('[data-stage-panel]')];
  const { travel: travelLength, hold, snap } = shaderSettings.get();

  return gsap.context(() => {
    scene.driven = true;
    // one viewport-sized stage, the panels layered in it, each hidden until its turn
    gsap.set(stage, { position: 'relative', height: '100dvh' });
    gsap.set(panels, { position: 'absolute', inset: 0, minHeight: 0, autoAlpha: 0 });

    // Two scrubbed animations move the dots: the stage scrolling in (0 → ENTER) and the pinned
    // timeline (ENTER → the footer). They must not both write `scene.s`: the scroll-in's scrub kept
    // re-rendering ENTER while the timeline played, so the dots sat mid-ribbon under the first
    // feature's text. Each drives its own proxy; the timeline's wins once its playhead has moved
    // (not by value: ScrollTrigger's refresh renders the timeline to its end and back, which can
    // leave the proxy holding a later section while the playhead sits at 0).
    const tl = gsap.timeline({ defaults: { ease: 'none' } });
    const enter = { s: 0 };
    const played = { s: ENTER };
    const compose = () => void (scene.s = tl.time() > 0 ? played.s : enter.s);
    compose();

    // hero → first feature: the ribbon starts while the stage scrolls up into place
    const entering = gsap.fromTo(
      enter,
      { s: 0 },
      {
        s: ENTER,
        ease: 'none',
        immediateRender: false,
        onUpdate: compose,
        scrollTrigger: { trigger: stage, start: 'top bottom', end: 'top top', scrub: SCRUB },
      },
    );

    panels.forEach((panel, k) => {
      const id = panel.dataset.dotSection as SectionId;
      const index = SECTIONS.indexOf(id);
      const start = tl.duration();
      // the first transition began while the stage scrolled in (ENTER), so only its rest is here
      const travel = (k === 0 ? 1 - ENTER : 1) * travelLength;
      // the dots travel into this panel's shape (the shader eases each dot along the ribbon). The
      // start is explicit: a plain to() would take whatever `s` held when it first rendered.
      const from = k === 0 ? ENTER : SECTIONS.indexOf(panels[k - 1].dataset.dotSection as SectionId);
      tl.fromTo(played, { s: from }, { s: index, duration: travel, immediateRender: false, onUpdate: compose }, start);
      // the text arrives once the ribbon's tail has passed (TEXT_AT of the dots' progress; the first
      // transition's progress starts at ENTER, so map it onto the part played here)
      const textAt = start + travel * (k === 0 ? (TEXT_AT - ENTER) / (1 - ENTER) : TEXT_AT);
      tl.set(panel, { autoAlpha: 1 }, textAt);
      tl.add(textIn(panel), textAt);
      // hold: the shape stays formed and its pulse runs; snapping aims at the middle of the hold
      const holdAt = start + travel + 0.1;
      const pulse = { v: 0 };
      tl.fromTo(pulse, { v: 0 }, { v: 1, duration: hold, immediateRender: false, onUpdate: () => void (scene.local[index] = pulse.v) }, holdAt);
      tl.addLabel(`hold-${id}`, holdAt + hold / 2);
      // the text leaves before the dots travel on (the footer stays)
      if (k < panels.length - 1) {
        const inner = panel.querySelector('[data-panel-inner]') ?? panel;
        tl.to(inner, { y: -40, autoAlpha: 0, duration: 0.4, ease: 'power2.in' }, holdAt + hold);
        tl.set(panel, { autoAlpha: 0 }, holdAt + hold + 0.4);
      }
    });

    const trigger = ScrollTrigger.create({
      animation: tl,
      trigger: stage,
      start: 'top top',
      // about 0.9 viewport heights of scrolling per timeline unit
      end: () => `+=${tl.duration() * window.innerHeight * 0.9}`,
      pin: true,
      scrub: SCRUB,
      invalidateOnRefresh: true,
      onRefresh: compose,
    });

    // Snapping: once scrolling stops mid-transition, glide on to the next resting place in the
    // direction of travel, slow in and slow out; scrolling again takes over at once. The resting
    // places are each feature's hold and, before the stage, the hero (the last position before the
    // stage starts to rise, so a hero taller than the screen still scrolls freely). Done by hand:
    // ScrollTrigger's own `snap` gives up whenever the smoother nudges the scroll position, so it
    // stopped short and snapped a second time.
    let glide: gsap.core.Tween | undefined;
    const stopGlide = () => {
      glide?.kill();
      glide = undefined;
    };
    const glideTo = (y: number) => {
      stopGlide();
      const at = { y: window.scrollY };
      if (Math.abs(y - at.y) < 2) return;
      const viewports = Math.abs(y - at.y) / window.innerHeight;
      glide = gsap.to(at, {
        y,
        duration: gsap.utils.clamp(1.2, 2.6, 0.8 + viewports),
        ease: 'sine.inOut',
        onUpdate: () => window.scrollTo(0, at.y),
        onComplete: () => void (glide = undefined),
      });
    };
    const INPUTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
    // the direction of the visitor's last scroll, from the real scroll position (ScrollTrigger's
    // follows the smoothed one, which is still catching up when the visitor turns back)
    let direction = 1;
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y !== lastY) direction = y > lastY ? 1 : -1;
      lastY = y;
    };
    const holds = Object.values(tl.labels).sort((a, b) => a - b);
    /** The resting places, as scroll positions: the hero, then each feature's hold. */
    const stops = () => {
      const span = trigger.end - trigger.start;
      return [Math.max(0, entering.scrollTrigger?.start ?? 0), ...holds.map((t) => trigger.start + (span * t) / tl.duration())];
    };
    /** Glides to the next resting place ahead (`way` 1 or -1), or to the nearest one (0). */
    const settle = (way: number) => {
      // where the visitor is heading (the real scroll position), not where the smoothed view is yet
      const y = window.scrollY;
      const at = stops();
      if (glide || y <= at[0] || y >= trigger.end) return;
      const near = 0.03 * window.innerHeight;
      if (at.some((p) => Math.abs(p - y) < near)) return;
      const target =
        way > 0
          ? at.find((p) => p > y)
          : way < 0
            ? [...at].reverse().find((p) => p < y)
            : at.reduce((best, p) => (Math.abs(p - y) < Math.abs(best - y) ? p : best));
      if (target !== undefined) glideTo(target);
    };
    const onScrollEnd = () => settle(direction);
    if (snap) {
      ScrollTrigger.addEventListener('scrollEnd', onScrollEnd);
      for (const e of INPUTS) window.addEventListener(e, stopGlide, { passive: true });
      window.addEventListener('scroll', onScroll, { passive: true });
      // A page that starts mid-transition (the browser restored an old position, the layout
      // changed under it) has no scroll to end: settle once the stage has been measured, or the
      // dots would sit frozen in the ribbon with no text.
      gsap.delayedCall(0.25, () => settle(0));
    }

    return () => {
      ScrollTrigger.removeEventListener('scrollEnd', onScrollEnd);
      for (const e of INPUTS) window.removeEventListener(e, stopGlide);
      window.removeEventListener('scroll', onScroll);
      stopGlide();
      scene.driven = false;
      scene.local.fill(0);
    };
  }, root);
}

// --------------------------------------------------------------------- start

/** Starts the story under `root`; the returned function undoes all of it. */
export function startStory(root: HTMLElement): () => void {
  if (!window.matchMedia(MOTION).matches) {
    releasePending(root);
    return () => {};
  }
  let disposed = false;
  let hero: gsap.Context | undefined;
  let stage: gsap.Context | undefined;
  // A reload would put the scroll back where it was, but that position belongs to the page before
  // the stage was pinned (the pin adds many screens of scroll): it lands somewhere arbitrary in the
  // story. Reloads start at the hero, its intro playing, instead.
  const restoration = history.scrollRestoration;
  history.scrollRestoration = 'manual';
  const stopSmoother = startSmoother();

  // split the hero only once the display font is in, so its lines can't re-break mid-animation
  const fontsReady = Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 1200))]);
  void fontsReady.then(() => {
    if (disposed) return;
    hero = revealHero(root);
    stage = buildStage(root);
    ScrollTrigger.refresh();
  });

  // the transition and hold lengths and snapping shape the timeline: rebuild when they change
  let key = '';
  const keyOf = () => {
    const { travel, hold, snap } = shaderSettings.get();
    return `${travel}:${hold}:${snap}`;
  };
  key = keyOf();
  const rebuild = () => {
    if (!stage || disposed) return;
    stage.revert();
    stage = buildStage(root);
    ScrollTrigger.refresh();
  };
  const unsubscribe = shaderSettings.subscribe(() => {
    const next = keyOf();
    if (next !== key) {
      key = next;
      rebuild();
    }
  });
  // split lines depend on the width: rebuild after a width change settles
  let width = window.innerWidth;
  let timer = 0;
  const onResize = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (window.innerWidth !== width) {
        width = window.innerWidth;
        rebuild();
      }
    }, 250);
  };
  window.addEventListener('resize', onResize);

  return () => {
    disposed = true;
    window.clearTimeout(timer);
    window.removeEventListener('resize', onResize);
    unsubscribe();
    stage?.revert();
    hero?.revert();
    stopSmoother();
    history.scrollRestoration = restoration;
    releasePending(root);
  };
}
