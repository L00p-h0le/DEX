import { extractSegmentedHands, type FramingMode } from './handSegmentation';
import { MAX_PARTICLES, PARTICLE_FLOATS_PER_VERTEX, sampleHandParticles, type ParticleCloudData } from './particleSampler';

export type { ParticleCloudData };
export { PARTICLE_FLOATS_PER_VERTEX };

/** The reference artwork: a 3.8:1 panorama of the two reaching hands. */
export const HANDS_IMAGE_URL = '/landing/hands.jpg';
const IMAGE_ASPECT = 3.8;
/** Where the fingertips nearly touch, in image UV. Particles left of SPLIT_U belong to the left hand. */
const TIPS_U = 0.48;
const TIPS_V = 0.5;
const SPLIT_U = 0.48;
const LEFT_TIP = [0.476, 0.53] as const;
const RIGHT_TIP = [0.485, 0.476] as const;

export type Framing = FramingMode;

const clouds = new Map<Framing, Promise<ParticleCloudData>>();

/**
 * Loads the artwork and samples the stipple cloud (the user's segmentation + sampler, unchanged).
 * 'hands-only' keeps the hands and wrists and dissolves the forearms; 'full-reach' keeps the arms.
 * Each framing is sampled once per page load.
 */
export function loadHandCloud(framing: Framing = 'hands-only', url = HANDS_IMAGE_URL): Promise<ParticleCloudData> {
  let cloud = clouds.get(framing);
  if (!cloud) {
    cloud = new Promise<ParticleCloudData>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        try {
          const { segmented } = extractSegmentedHands(img, framing, 950, 250);
          // the seeds creation-in-rose used for each framing
          resolve(sampleHandParticles(segmented, MAX_PARTICLES, framing === 'hands-only' ? 151205 : 151209));
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => reject(new Error('Could not load the hands artwork'));
      img.src = url;
    });
    cloud.catch(() => clouds.delete(framing)); // let a later call retry
    clouds.set(framing, cloud);
  }
  return cloud;
}

/** A box in page coordinates (CSS px, scroll-independent). */
export interface HeroBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * What the hands frame: the swap card on wide screens, or on narrow ones the empty slot above the
 * title (`data-hero-hands`, hidden from md up), where they don't sit behind any text.
 */
export function measureHeroAnchor(): HeroBox | null {
  for (const selector of ['[data-hero-hands]', '[data-hero-card]']) {
    const el = document.querySelector(selector);
    const r = el?.getBoundingClientRect();
    if (r && r.height > 0) return { x: r.left + window.scrollX, y: r.top + window.scrollY, w: r.width, h: r.height };
  }
  return null;
}

export interface HandsLayout {
  /** n × 2 particle positions, page CSS px */
  xy: Float32Array;
  /** the two fingertips, page CSS px: where the swap stream leaves and arrives */
  leftTip: [number, number];
  rightTip: [number, number];
  /** half-height of the stream's arc, px: it flows around the card, not through it */
  arc: number;
}

/**
 * Places the hands around `box`. On wide screens it is the swap card: the hands are pulled apart
 * to flank it, fingertips level with its middle. On narrow ones it is the slot above the title,
 * and the hands sit centred in it, nearly touching.
 */
export interface HandsTuning {
  /** size multiplier */
  scale: number;
  /** extra px between each fingertip and the box */
  gap: number;
  /** vertical offset, fraction of the box's height */
  offsetY: number;
  /** 'full-reach' fits both whole arms between the screen edges and the box */
  framing?: Framing;
}

export function layoutHands(
  cloud: ParticleCloudData,
  n: number,
  viewportWidth: number,
  viewportHeight: number,
  box: HeroBox | null,
  tuning: HandsTuning = { scale: 1, gap: 0, offsetY: 0 },
): HandsLayout {
  const wide = viewportWidth >= 768;
  const b = box ?? { x: viewportWidth / 2 - 200, y: viewportHeight * 0.3, w: 400, h: 420 };
  const cx = b.x + b.w / 2;

  let imgW: number;
  let cy: number;
  let halfGap: number;
  if (wide) {
    imgW = Math.min(viewportWidth * 1.6, viewportHeight * 1.6 * IMAGE_ASPECT * 0.62);
    cy = b.y + b.h * 0.48;
    halfGap = b.w / 2 + Math.max(24, viewportWidth * 0.025);
  } else {
    imgW = viewportWidth * 2.3;
    cy = b.y + b.h / 2;
    halfGap = viewportWidth * 0.04;
  }
  halfGap = Math.max(0, halfGap + (wide ? tuning.gap : tuning.gap / 4));
  const fullReach = tuning.framing === 'full-reach';
  if (fullReach) {
    // the whole panorama, sized so both arms fit between the screen edges and the box
    const room = Math.min((cx - halfGap) / TIPS_U, (viewportWidth - cx - halfGap) / (1 - TIPS_U));
    imgW = Math.max(viewportWidth * 0.5, room);
  }
  imgW *= tuning.scale;
  cy += tuning.offsetY * b.h;
  const imgH = imgW / IMAGE_ASPECT;

  // Each hand moves sideways by its own shift. Cropped framing: away from the fingertip gap by
  // halfGap. Full reach: so the arm's outer end sits just past its screen edge (the image's edges
  // are feathered), whatever the size; Size then changes how far the hands reach toward the box.
  const overscan = imgW * 0.02;
  const leftShift = fullReach ? TIPS_U * imgW - overscan - cx : -halfGap;
  const rightShift = fullReach ? viewportWidth + overscan - cx - (1 - TIPS_U) * imgW : halfGap;
  const place = (u: number, v: number): [number, number] => {
    const shift = u < SPLIT_U ? leftShift : rightShift;
    return [cx + (u - TIPS_U) * imgW + shift, cy + (v - TIPS_V) * imgH];
  };

  const count = Math.min(n, cloud.count);
  const xy = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    // if the cloud is short, reuse its prefix; it's shuffled, so any prefix keeps the mix
    const src = (i < count ? i : i % Math.max(1, count)) * PARTICLE_FLOATS_PER_VERTEX;
    const [x, y] = place(cloud.vertices[src], cloud.vertices[src + 1]);
    xy[i * 2] = x;
    xy[i * 2 + 1] = y;
  }
  return {
    xy,
    leftTip: place(LEFT_TIP[0], LEFT_TIP[1]),
    rightTip: place(RIGHT_TIP[0], RIGHT_TIP[1]),
    arc: wide ? b.h * 0.56 : imgH * 0.25,
  };
}
