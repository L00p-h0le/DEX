import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DotCanvas2D } from './DotCanvas2D';
import { DotEngine } from './dotEngine';
import { useShaderSettings } from './settings';
import { loadHandCloud, type ParticleCloudData } from './hands/layout';

/**
 * The landing page's fixed dot field. Loaded lazily, so the hero card is usable before the
 * artwork is sampled. Runs the WebGL engine when it can, and the Canvas 2D renderer under
 * prefers-reduced-motion or when WebGL fails.
 */
export default function DotBackdrop({ reducedMotion }: { reducedMotion: boolean }) {
  const [cloud, setCloud] = useState<ParticleCloudData>();
  const [webglFailed, setWebglFailed] = useState(false);
  const ref = useRef<HTMLCanvasElement>(null);
  const useWebgl = !reducedMotion && !webglFailed;
  // the particle count sizes the GPU buffers and the framing picks the cloud: either rebuilds the engine
  const { particles, framing } = useShaderSettings();

  useEffect(() => {
    let live = true;
    loadHandCloud(framing)
      .then((c) => live && setCloud(c))
      .catch((err) => console.warn('[landing] hands artwork:', err));
    return () => {
      live = false;
    };
  }, [framing]);

  useEffect(() => {
    const canvas = ref.current;
    if (!useWebgl || !cloud || !canvas) return;
    let engine: DotEngine | undefined;
    try {
      engine = new DotEngine(canvas, cloud, {
        count: window.innerWidth < 768 ? Math.round(particles / 2) : particles,
        onError: () => setWebglFailed(true),
      });
    } catch (err) {
      console.warn('[landing] WebGL dot field unavailable, using 2D:', err);
      // reported after the effect, like a context loss, rather than as a render cascade
      queueMicrotask(() => setWebglFailed(true));
    }
    return () => engine?.dispose();
  }, [useWebgl, cloud, particles]);

  if (!useWebgl) return <DotCanvas2D cloud={cloud} reducedMotion={reducedMotion} />;
  // Keyed so a fresh canvas replaces one whose context was lost. It starts transparent and the
  // engine fades it in after its first frame. Portalled to <body>: fixed positioning breaks inside
  // ScrollSmoother's transformed content.
  return createPortal(
    <canvas
      ref={ref}
      key="webgl"
      aria-hidden
      data-dot-renderer="webgl"
      className="fixed inset-0 -z-10 pointer-events-none w-full h-full opacity-0 transition-opacity duration-700 ease-out"
    />,
    document.body,
  );
}
