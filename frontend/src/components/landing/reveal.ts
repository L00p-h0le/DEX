/**
 * GSAP reveals for the swap page. Loaded lazily by SwapPage (its own chunk, like the dot engine).
 *
 * Markup opts in with data attributes:
 * - `data-reveal="hero-title" | "hero-card" | "hero-cta"`: the hero, revealed on load
 * - `data-reveal-section`: a section revealed on scroll; inside it `data-reveal="rule" | "index" |
 *   "eyebrow" | "title" | "body" | "cta" | "extra"`
 *
 * Headlines split into masked lines (the hero title into characters) that rise into place. With
 * reduced motion nothing is split, hidden or animated.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

const EASE = 'expo.out';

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

function revealHero(root: HTMLElement) {
  const title = root.querySelector<HTMLElement>('[data-reveal="hero-title"]');
  if (title) {
    SplitText.create(title, {
      type: 'chars,lines',
      mask: 'lines',
      autoSplit: true,
      onSplit(self) {
        padMasks(self.masks);
        return gsap.from(self.chars, { yPercent: 115, duration: 1.2, ease: EASE, stagger: 0.06, delay: 0.1 });
      },
    });
  }
  // the card only fades: the hands are laid out from its rectangle, so it mustn't move
  gsap.from(root.querySelectorAll('[data-reveal="hero-card"]'), { autoAlpha: 0, duration: 0.9, delay: 0.3, ease: 'power2.out' });
  gsap.from(root.querySelectorAll('[data-reveal="hero-cta"] > *'), { autoAlpha: 0, y: 16, duration: 0.9, ease: EASE, stagger: 0.08, delay: 0.5 });
}

function revealSection(section: HTMLElement) {
  const start = section.dataset.revealSection || 'top 60%';
  // each tween gets its own trigger on the section: replays when you scroll back down through it
  const trigger = () => ({ trigger: section, start, toggleActions: 'play none none reverse' });
  const all = (name: string) => [...section.querySelectorAll<HTMLElement>(`[data-reveal="${name}"]`)];

  const rules = all('rule');
  if (rules.length) gsap.from(rules, { scaleX: 0, transformOrigin: 'left center', duration: 1.2, ease: 'expo.inOut', scrollTrigger: trigger() });

  const labels = [...all('index'), ...all('eyebrow')];
  if (labels.length) gsap.from(labels, { autoAlpha: 0, y: 12, duration: 0.8, ease: EASE, stagger: 0.08, scrollTrigger: trigger() });

  for (const el of all('title')) {
    SplitText.create(el, {
      type: 'lines',
      mask: 'lines',
      autoSplit: true,
      onSplit(self) {
        padMasks(self.masks);
        return gsap.from(self.lines, { yPercent: 115, duration: 1.1, ease: EASE, stagger: 0.08, delay: 0.1, scrollTrigger: trigger() });
      },
    });
  }

  for (const el of all('body')) {
    SplitText.create(el, {
      type: 'lines',
      autoSplit: true,
      onSplit: (self) => gsap.from(self.lines, { autoAlpha: 0, y: 18, duration: 0.9, ease: EASE, stagger: 0.06, delay: 0.3, scrollTrigger: trigger() }),
    });
  }

  const rest = [...all('cta'), ...all('extra')];
  if (rest.length) gsap.from(rest, { autoAlpha: 0, y: 20, duration: 0.9, ease: EASE, stagger: 0.1, delay: 0.5, scrollTrigger: trigger() });
}

/** Starts every reveal under `root`; the returned function undoes them all (splits included). */
export function startReveals(root: HTMLElement): () => void {
  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    revealHero(root);
    root.querySelectorAll<HTMLElement>('[data-reveal-section]').forEach(revealSection);
  });
  // the tweens above already hold their starting state, so the CSS pre-hide can go
  root.querySelectorAll('[data-reveal-pending]').forEach((el) => el.removeAttribute('data-reveal-pending'));
  return () => mm.revert();
}
