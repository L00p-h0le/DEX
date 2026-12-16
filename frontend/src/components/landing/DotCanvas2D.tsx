import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { SHAPE_BUILDERS, type DotShape } from './shapes';
import { currentScrollY, placeShape, projectThrough, readScroll, scene, SECTIONS, type SectionId } from './scene';
import { layoutHands, measureHeroAnchor, PARTICLE_FLOATS_PER_VERTEX, type HandsLayout, type ParticleCloudData } from './hands/layout';
import { hexToRgb, shaderSettings, stopsOf } from './settings';

/**
 * Canvas 2D dot renderer: the fallback when WebGL is unavailable, and the renderer under
 * prefers-reduced-motion (shapes crossfade in place instead of flying, and nothing drifts).
 * It draws the same shapes as the WebGL field, through the same anchors and hands layout.
 *
 * `cloud` is the sampled hands; until it has loaded, the hero is empty.
 */
export function DotCanvas2D({ cloud, reducedMotion }: { cloud?: ParticleCloudData; reducedMotion: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const n = window.innerWidth < 768 ? 2500 : 6000;
    const shapes: Partial<Record<SectionId, DotShape>> = {};
    for (const [id, build] of Object.entries(SHAPE_BUILDERS)) shapes[id as SectionId] = build(n);
    // a stable per-dot random for drift
    const rand = Float32Array.from({ length: n }, (_, i) => ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1);
    let stops = stopsOf(shaderSettings.get()).map(hexToRgb);
    const fill = (tone: number, alpha: number) => {
      const [r, g, b] = stops[Math.min(4, Math.max(0, Math.round(tone * 4)))];
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    };

    let w = 0;
    let h = 0;
    let hands: HandsLayout | null = null;
    let handsKey = '';
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const syncHands = () => {
      if (!cloud) return;
      const anchor = measureHeroAnchor();
      const { handsScale, handsGap, handsOffsetY, framing } = shaderSettings.get();
      const tuning = { scale: handsScale, gap: handsGap, offsetY: handsOffsetY, framing };
      const key = `${w}x${h}:${anchor ? [anchor.x, anchor.y, anchor.w, anchor.h].map(Math.round).join(',') : '-'}:${Object.values(tuning).join(',')}`;
      if (key !== handsKey) {
        handsKey = key;
        hands = layoutHands(cloud, n, w, h, anchor, tuning);
      }
    };

    const drift = (i: number, t: number): [number, number] =>
      reducedMotion ? [0, 0] : [Math.sin(t * 0.6 + rand[i] * 20) * 1.5, Math.cos(t * 0.5 + rand[i] * 17) * 1.5];

    const drawHands = (alpha: number, t: number) => {
      if (!hands || !cloud || alpha <= 0) return;
      const count = Math.min(n, cloud.count);
      const dy = -currentScrollY();
      const halo = shaderSettings.get().halo;
      for (let i = 0; i < count; i++) {
        const v = i * PARTICLE_FLOATS_PER_VERTEX;
        if (!halo && cloud.vertices[v + 3] > 0.75) continue;
        const [jx, jy] = drift(i, t);
        const size = 1.1 + cloud.vertices[v + 4] * 0.9;
        ctx.fillStyle = fill(cloud.vertices[v + 2], cloud.vertices[v + 5] * alpha);
        ctx.fillRect(hands.xy[i * 2] + jx - size / 2, hands.xy[i * 2 + 1] + dy + jy - size / 2, size, size);
      }
    };

    const drawShape = (id: SectionId, alpha: number, t: number, local: number) => {
      if (id === 'hands') return drawHands(alpha, t);
      const shape = shapes[id];
      if (!shape || alpha <= 0) return;
      const st = shaderSettings.get();
      const anchor = placeShape(id, w, h, { size: st.shapeSize, side: st.shapeSide });
      for (let i = 0; i < n; i++) {
        const [x, y] = projectThrough(anchor, w, h, shape.positions[i * 3], shape.positions[i * 3 + 1]);
        const [jx, jy] = drift(i, t);
        const p = shape.param[i];
        // a pulse travelling along the shape's path as the section scrolls
        const pulse = p >= 0 ? Math.max(0, 1 - Math.abs(p - local) * 8) * st.pulse : 0;
        const a = shape.accent[i];
        ctx.fillStyle = fill(0.5 - a * 0.25 - pulse * 0.25 + rand[i] * 0.35, Math.min(1, (0.4 + a * 0.4 + pulse * 0.6) * alpha));
        const size = 1.2 + a * 0.6 + pulse * 1.4;
        ctx.fillRect(x + jx - size / 2, y + jy - size / 2, size, size);
      }
    };

    let raf = 0;
    const frame = (ms: number) => {
      const t = ms / 1000;
      if (!scene.driven) readScroll(Array.from(document.querySelectorAll<HTMLElement>('[data-dot-section]')), h);
      stops = stopsOf(shaderSettings.get()).map(hexToRgb);
      syncHands();
      ctx.clearRect(0, 0, w, h);
      const from = Math.floor(scene.s);
      const to = Math.min(SECTIONS.length - 1, from + 1);
      const f = scene.s - from;
      // crossfade between neighbouring shapes; the WebGL field morphs positions instead
      drawShape(SECTIONS[from], 1 - f, t, scene.local[from]);
      if (to !== from) drawShape(SECTIONS[to], f, t, scene.local[to]);
      raf = reducedMotion ? 0 : requestAnimationFrame(frame);
    };
    const redraw = () => {
      if (reducedMotion) frame(0);
    };
    window.addEventListener('scroll', redraw, { passive: true });
    window.addEventListener('resize', redraw);
    const unsubscribe = shaderSettings.subscribe(redraw);
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('resize', redraw);
      window.removeEventListener('scroll', redraw);
      unsubscribe();
    };
  }, [cloud, reducedMotion]);

  // portalled to <body>: fixed positioning breaks inside ScrollSmoother's transformed content
  return createPortal(<canvas ref={ref} aria-hidden className="fixed inset-0 -z-10 pointer-events-none w-full h-full" />, document.body);
}
