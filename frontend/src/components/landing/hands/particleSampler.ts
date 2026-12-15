import type { SegmentationResult } from './handSegmentation';

export const PARTICLE_FLOATS_PER_VERTEX = 8;
export const MAX_PARTICLES = 18000;

export interface ParticleCloudData {
  /** Interleaved Float32Array: [homeU, homeV, tone, layer, size, alpha, seedX, seedY] */
  vertices: Float32Array;
  count: number;
}

/**
 * Fast, deterministic Mulberry32 PRNG so particle stippling is reproducible and unit-testable.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a motion.dev-inspired pinpoint stipple particle cloud strictly from
 * the isolated hand mask (zero fresco wall, zero knee).
 *
 * Allocates particles across three organic layers:
 * - Contour & internal anatomical crease stipple (~52%): sharpens every finger, palm & outer silhouette
 * - Sculpted body stipple (~38%): importance-sampled by shading so shadows are denser & highlights airy
 * - Atmospheric halo dust (~10%): delicate drifting specks softly orbiting outside the hands' silhouettes
 *
 * Particles are Fisher-Yates shuffled deterministically so drawing any prefix [0..N]
 * cleanly scales density in O(1) without regenerating buffers.
 */
export function sampleHandParticles(
  segmented: SegmentationResult,
  targetCount = MAX_PARTICLES,
  seed = 151205,
): ParticleCloudData {
  const { width, height, rgba } = segmented;
  const totalPixels = width * height;
  const rng = createSeededRng(seed);

  // Extract hand pixel indices and compute anatomical contour/body weights
  const contourIndices: number[] = [];
  const contourWeights: number[] = [];
  const contourIsOuter: Uint8Array = new Uint8Array(totalPixels);
  let contourWeightSum = 0;

  const bodyIndices: number[] = [];
  const bodyWeights: number[] = [];
  let bodyWeightSum = 0;

  const rimIndices: number[] = [];

  for (let y = 1; y < height - 1; y++) {
    const rowOff = y * width;
    for (let x = 1; x < width - 1; x++) {
      const idx = rowOff + x;
      const p = idx * 4;
      const mask = rgba[p] / 255;
      if (mask < 0.14) continue;

      const lum = rgba[p + 1] / 255;
      const rim = rgba[p + 2] / 255;

      // Internal anatomical luminance gradient (finger creases, knuckles, fingernails)
      const lumL = rgba[(idx - 1) * 4 + 1] / 255;
      const lumR = rgba[(idx + 1) * 4 + 1] / 255;
      const lumU = rgba[(idx - width) * 4 + 1] / 255;
      const lumD = rgba[(idx + width) * 4 + 1] / 255;
      const grad = Math.min(1, (Math.abs(lumR - lumL) + Math.abs(lumD - lumU)) * 2.8);

      // Outer silhouette rim candidates: pixels strictly on the boundary next to background
      const maskL = rgba[(idx - 1) * 4] / 255;
      const maskR = rgba[(idx + 1) * 4] / 255;
      const maskU = rgba[(idx - width) * 4] / 255;
      const maskD = rgba[(idx + width) * 4] / 255;
      const isOuterBoundary = mask > 0.35 && (maskL < 0.25 || maskR < 0.25 || maskU < 0.25 || maskD < 0.25);
      if (isOuterBoundary) {
        rimIndices.push(idx);
        contourIsOuter[idx] = 1;
      }

      // Layer 1: Crisp silhouette + dark anatomical crease/palm line stipple
      const outerBoost = isOuterBoundary ? 1.45 : 0.0;
      const cWeight = (rim * 1.85 + grad * 0.95 + outerBoost) * mask;
      if (cWeight > 0.16) {
        contourIndices.push(idx);
        contourWeights.push(cWeight);
        contourWeightSum += cWeight;
      }

      // Layer 2: Sculpted surface stipple (keeps sunlit palm/back-of-hand smoothly legible while shadows stay richer)
      const darkness = 1.0 - lum;
      const bWeight = (0.24 + 0.76 * Math.pow(darkness, 0.95)) * mask;
      if (bWeight > 0.10) {
        bodyIndices.push(idx);
        bodyWeights.push(bWeight);
        bodyWeightSum += bWeight;
      }
    }
  }

  // Guard empty masks safely
  if (bodyIndices.length === 0 || totalPixels === 0) {
    return { vertices: new Float32Array(0), count: 0 };
  }

  const contourCdf = buildCdf(contourWeights, contourWeightSum);
  const bodyCdf = buildCdf(bodyWeights, bodyWeightSum);

  const count = Math.max(100, Math.min(MAX_PARTICLES, Math.floor(targetCount)));
  const contourCount = contourIndices.length > 0 ? Math.floor(count * 0.52) : 0;
  const dustCount = rimIndices.length > 0 ? Math.floor(count * 0.10) : 0;
  const bodyCount = count - contourCount - dustCount;

  const raw = new Float32Array(count * PARTICLE_FLOATS_PER_VERTEX);
  let cursor = 0;

  const writeParticle = (
    u: number,
    v: number,
    tone: number,
    layer: number,
    size: number,
    alpha: number,
  ) => {
    const base = cursor * PARTICLE_FLOATS_PER_VERTEX;
    raw[base] = Math.min(0.999, Math.max(0.001, u));
    raw[base + 1] = Math.min(0.999, Math.max(0.001, v));
    raw[base + 2] = Math.min(1, Math.max(0, tone));
    raw[base + 3] = layer;
    raw[base + 4] = size;
    raw[base + 5] = alpha;
    raw[base + 6] = rng();
    raw[base + 7] = rng();
    cursor++;
  };

  // 1. Sample razor-crisp silhouette outline & anatomical crease particles (sub-pixel precision!)
  for (let i = 0; i < contourCount; i++) {
    const pick = sampleCdfIndex(contourCdf, rng());
    const idx = contourIndices[pick];
    const x = idx % width;
    const y = (idx - x) / width;
    const p = idx * 4;
    const mask = rgba[p] / 255;
    const lum = rgba[p + 1] / 255;
    const isOuter = contourIsOuter[idx] === 1;

    const u = (x + rng()) / width + (rng() - 0.5) * (isOuter ? 0.00022 : 0.00035);
    const v = (y + rng()) / height + (rng() - 0.5) * (isOuter ? 0.00075 : 0.0011);
    const tone = isOuter ? Math.min(0.44, Math.max(0, lum * 0.48)) : Math.max(0, lum * 0.58);
    const size = (isOuter ? 0.90 : 0.85) + rng() * 0.40;
    const alpha = Math.min(1, ((isOuter ? 0.86 : 0.78) + rng() * 0.18) * Math.sqrt(mask));
    writeParticle(u, v, tone, 0.0, size, alpha);
  }

  // 2. Sample sculpted body stipple particles with clean sub-pixel placement
  for (let i = 0; i < bodyCount; i++) {
    const pick = sampleCdfIndex(bodyCdf, rng());
    const idx = bodyIndices[pick];
    const x = idx % width;
    const y = (idx - x) / width;
    const p = idx * 4;
    const mask = rgba[p] / 255;
    const lum = rgba[p + 1] / 255;

    const u = (x + rng()) / width + (rng() - 0.5) * 0.0008;
    const v = (y + rng()) / height + (rng() - 0.5) * 0.0022;
    const tone = Math.min(1, lum * 0.90 + (rng() - 0.5) * 0.06);
    const size = 0.70 + (1 - lum) * 0.40 + rng() * 0.28;
    const alpha = Math.min(1, (0.62 + (1 - lum) * 0.32 + rng() * 0.12) * mask);
    writeParticle(u, v, tone, 0.5, size, alpha);
  }

  // 3. Sample atmospheric halo dust strictly outward along the local exterior normal
  // scaled cleanly to the image's aspect ratio so dust orbits evenly in screen space
  const imgAspect = width / Math.max(1, height);
  for (let i = 0; i < dustCount; i++) {
    const idx = rimIndices[Math.floor(rng() * rimIndices.length)];
    const x = idx % width;
    const y = (idx - x) / width;
    const p = idx * 4;
    const mask = rgba[p] / 255;

    const gx = (rgba[(idx - 1) * 4] - rgba[(idx + 1) * 4]) / 255;
    const gy = (rgba[(idx - width) * 4] - rgba[(idx + width) * 4]) / 255;
    const baseAngle = Math.atan2(gy, gx);
    const angle = baseAngle + (rng() - 0.5) * 1.1;

    const radialV = Math.pow(rng(), 2.5) * 0.06 + 0.006;
    const u = (x + 0.5) / width + (Math.cos(angle) * radialV) / imgAspect;
    const v = (y + 0.5) / height + Math.sin(angle) * radialV;

    const distNorm = Math.min(1, radialV / 0.066);
    const tone = 0.45 + distNorm * 0.48 + (rng() - 0.5) * 0.08;
    const size = 0.55 + (1 - distNorm) * 0.35 + rng() * 0.22;
    const alpha = Math.max(0.14, (1 - distNorm * 0.75) * (0.40 + rng() * 0.35) * Math.sqrt(mask));
    writeParticle(u, v, tone, 1.0, size, alpha);
  }

  // Deterministic Fisher-Yates shuffle across vertex records so any prefix count [0..N]
  // preserves identical proportions of contour, body, and halo dust!
  const tmp = new Float32Array(PARTICLE_FLOATS_PER_VERTEX);
  for (let i = cursor - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    if (i === j) continue;
    const bi = i * PARTICLE_FLOATS_PER_VERTEX;
    const bj = j * PARTICLE_FLOATS_PER_VERTEX;
    for (let k = 0; k < PARTICLE_FLOATS_PER_VERTEX; k++) {
      tmp[k] = raw[bi + k];
      raw[bi + k] = raw[bj + k];
      raw[bj + k] = tmp[k];
    }
  }

  return { vertices: raw, count: cursor };
}

function buildCdf(weights: number[], total: number): Float32Array {
  const cdf = new Float32Array(weights.length);
  const inv = total > 0 ? 1 / total : 1;
  let acc = 0;
  for (let i = 0; i < weights.length; i++) {
    acc += weights[i] * inv;
    cdf[i] = acc;
  }
  if (cdf.length > 0) cdf[cdf.length - 1] = 1;
  return cdf;
}

function sampleCdfIndex(cdf: Float32Array, r: number): number {
  let lo = 0;
  let hi = cdf.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (cdf[mid] < r) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  return lo;
}
