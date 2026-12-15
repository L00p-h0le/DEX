export type FramingMode = 'hands-only' | 'full-reach';

/**
 * Classifies whether an RGB pixel (0..1) from the clean panoramic reference artwork
 * belongs to warm human skin (hand/arm) versus the cool-neutral pale stone background
 * (including faint neutral gray plaster cracks).
 */
export function isWarmSkinPixel(r: number, g: number, b: number): boolean {
  const rg = r - g;
  const rb = r - b;
  const gb = g - b;
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;

  // Skin always has warm red dominance over green and blue
  if (r <= g || r <= b) return false;

  // Neutral stone wall & pale gray plaster cracks have very low red-over-green & red-over-blue spread
  const warmth = rb * 0.65 + rg * 1.35;

  // Crisp primary warm skin detection (covers sunlit peach highlights through rich sienna midtones)
  if (warmth > 0.175 && rb > 0.135 && rg > 0.048) {
    return true;
  }

  // Deep burnt-umber shadow creases under palm, fingers, and fingernails
  if (lum < 0.56 && rb > 0.095 && rg > 0.036 && gb >= -0.02) {
    return true;
  }

  // Sunlit bright rosy highlights on top edge of knuckles and wrists
  if (lum > 0.72 && rg > 0.068 && rb > 0.145) {
    return true;
  }

  return false;
}

/**
 * Smoothstep helper (pure, GLSL-equivalent).
 */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0 || 1e-6)));
  return t * t * (3 - 2 * t);
}

/**
 * Computes graceful wrist-focus feathering for the 1900x500 panoramic hands image:
 * - In 'hands-only' mode, focuses squarely on the two reaching hands (u ~ 0.24..0.72),
 *   softly dissolving the outer forearms into airy pinpoint stipple.
 * - In 'full-reach' mode, preserves the full sweeping forearms across the frame.
 */
export function computeWristFeather(u: number, _v: number, framingMode: FramingMode): number {
  if (framingMode === 'full-reach') {
    const leftEdge = smoothstep(0.0, 0.03, u);
    const rightEdge = 1 - smoothstep(0.97, 1.0, u);
    return leftEdge * rightEdge;
  }

  // Adam's hand wrist starts around u ~ 0.26; God's hand wrist ends around u ~ 0.68
  const leftMask = smoothstep(0.18, 0.285, u);
  const rightMask = 1 - smoothstep(0.665, 0.77, u);
  return leftMask * rightMask;
}

export interface SegmentationResult {
  width: number;
  height: number;
  /**
   * RGBA buffer ready for WebGL texture upload & pinpoint particle sampling:
   * - R: isolated hand alpha mask [0..255]
   * - G: anatomically enhanced hand luminance [0..255]
   * - B: combined crisp outer silhouette outline + dark anatomical crease lines [0..255]
   * - A: 255
   */
  rgba: Uint8ClampedArray;
  handPixelFraction: number;
}

/**
 * Pure, pixel-accurate hand isolation pipeline tailored to the clean pale-stone panoramic reference:
 * 1. Separates warm skin pixels from the cool-neutral pale stone background & gray hairline cracks.
 * 2. Keeps ONLY major connected components (the two hands/arms), discarding any tiny stray speckles.
 * 3. Fills micro specular holes completely enclosed inside the hands (via background border flood fill)
 *    while preserving every true negative-space gap between fingers!
 * 4. Computes razor-sharp outer silhouette outline + multi-scale dark anatomical creases (knuckles,
 *    palm arch, thumb, fingernails) into channel B, and per-hand contrast-balanced shading into channel G.
 */
export function segmentHandsMask(
  srcRgba: Uint8ClampedArray,
  width: number,
  height: number,
  framingMode: FramingMode,
): SegmentationResult {
  const total = width * height;
  const rawSkin = new Uint8Array(total);
  const lumRaw = new Float32Array(total);

  // Pass 1: Chromatic skin classification & raw luminance
  for (let i = 0; i < total; i++) {
    const p = i * 4;
    const r = srcRgba[p] / 255;
    const g = srcRgba[p + 1] / 255;
    const b = srcRgba[p + 2] / 255;
    lumRaw[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    if (isWarmSkinPixel(r, g, b)) {
      rawSkin[i] = 1;
    }
  }

  // Pass 2: Connected-component labeling — retain only large hand/arm components (> 0.8% of pixels)
  const compLabel = new Int32Array(total);
  const queue = new Int32Array(total);
  const keepLabel = new Uint8Array(total + 1);
  let nextLabel = 1;
  const minComponentPixels = Math.max(24, Math.floor(total * 0.008));

  for (let i = 0; i < total; i++) {
    if (rawSkin[i] === 0 || compLabel[i] !== 0) continue;

    const label = nextLabel++;
    let qHead = 0;
    let qTail = 0;
    compLabel[i] = label;
    queue[qTail++] = i;

    while (qHead < qTail) {
      const curr = queue[qHead++];
      const cx = curr % width;
      const cy = (curr - cx) / width;

      if (cx > 0 && rawSkin[curr - 1] === 1 && compLabel[curr - 1] === 0) {
        compLabel[curr - 1] = label;
        queue[qTail++] = curr - 1;
      }
      if (cx < width - 1 && rawSkin[curr + 1] === 1 && compLabel[curr + 1] === 0) {
        compLabel[curr + 1] = label;
        queue[qTail++] = curr + 1;
      }
      if (cy > 0 && rawSkin[curr - width] === 1 && compLabel[curr - width] === 0) {
        compLabel[curr - width] = label;
        queue[qTail++] = curr - width;
      }
      if (cy < height - 1 && rawSkin[curr + width] === 1 && compLabel[curr + width] === 0) {
        compLabel[curr + width] = label;
        queue[qTail++] = curr + width;
      }
    }

    if (qTail >= minComponentPixels && label < keepLabel.length) {
      keepLabel[label] = 1;
    }
  }

  const cleanSkin = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    if (compLabel[i] > 0 && keepLabel[compLabel[i]] === 1) {
      cleanSkin[i] = 1;
    }
  }

  // Pass 3: Border-connected background flood fill so tiny enclosed bright highlights inside
  // fingernails/wrists become solid skin while every open gap between fingers stays crisp background!
  const outerBg = new Uint8Array(total);
  let qHead = 0;
  let qTail = 0;

  for (let x = 0; x < width; x++) {
    const topIdx = x;
    if (cleanSkin[topIdx] === 0 && outerBg[topIdx] === 0) {
      outerBg[topIdx] = 1;
      queue[qTail++] = topIdx;
    }
    const botIdx = (height - 1) * width + x;
    if (cleanSkin[botIdx] === 0 && outerBg[botIdx] === 0) {
      outerBg[botIdx] = 1;
      queue[qTail++] = botIdx;
    }
  }
  for (let y = 1; y < height - 1; y++) {
    const leftIdx = y * width;
    if (cleanSkin[leftIdx] === 0 && outerBg[leftIdx] === 0) {
      outerBg[leftIdx] = 1;
      queue[qTail++] = leftIdx;
    }
    const rightIdx = y * width + (width - 1);
    if (cleanSkin[rightIdx] === 0 && outerBg[rightIdx] === 0) {
      outerBg[rightIdx] = 1;
      queue[qTail++] = rightIdx;
    }
  }

  while (qHead < qTail) {
    const curr = queue[qHead++];
    const cx = curr % width;
    const cy = (curr - cx) / width;

    if (cx > 0 && cleanSkin[curr - 1] === 0 && outerBg[curr - 1] === 0) {
      outerBg[curr - 1] = 1;
      queue[qTail++] = curr - 1;
    }
    if (cx < width - 1 && cleanSkin[curr + 1] === 0 && outerBg[curr + 1] === 0) {
      outerBg[curr + 1] = 1;
      queue[qTail++] = curr + 1;
    }
    if (cy > 0 && cleanSkin[curr - width] === 0 && outerBg[curr - width] === 0) {
      outerBg[curr - width] = 1;
      queue[qTail++] = curr - width;
    }
    if (cy < height - 1 && cleanSkin[curr + width] === 0 && outerBg[curr + width] === 0) {
      outerBg[curr + width] = 1;
      queue[qTail++] = curr + width;
    }
  }

  // Pass 4: Crisp binary hand mask + gentle 1px anti-aliasing blur
  const maskA = new Float32Array(total);
  const maskB = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    maskA[i] = outerBg[i] === 0 ? 1.0 : 0.0;
  }

  separableBoxBlur(maskA, maskB, width, height, 1);

  // Per-hand luminance normalization (left of center = Adam, right of center = God)
  const histLeft = new Uint32Array(256);
  const histRight = new Uint32Array(256);
  let countLeft = 0;
  let countRight = 0;
  const splitX = Math.floor(width * 0.48);

  for (let y = 0; y < height; y++) {
    const rowOff = y * width;
    for (let x = 0; x < width; x++) {
      const idx = rowOff + x;
      if (maskB[idx] < 0.5) continue;
      const bin = Math.min(255, Math.max(0, Math.round(lumRaw[idx] * 255)));
      if (x < splitX) {
        histLeft[bin]++;
        countLeft++;
      } else {
        histRight[bin]++;
        countRight++;
      }
    }
  }

  const [leftLo, leftHi] = histogramBounds(histLeft, countLeft, 0.03, 0.96, 0.16, 0.85);
  const [rightLo, rightHi] = histogramBounds(histRight, countRight, 0.03, 0.96, 0.16, 0.86);

  // Compute slightly wider blurred mask for clean 2px outer outline band
  const maskWide = new Float32Array(total);
  separableBoxBlur(maskB, maskWide, width, height, Math.max(2, Math.round(width / 340)));

  // Local luminance neighborhood for dark anatomical crease & fingernail ridge detection
  const lumLocal = new Float32Array(total);
  separableBoxBlur(lumRaw, lumLocal, width, height, Math.max(2, Math.round(width / 200)));

  // Pass 5: Assemble RGBA channels
  const out = new Uint8ClampedArray(total * 4);
  let handPixelSum = 0;

  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    const rowOff = y * width;
    for (let x = 0; x < width; x++) {
      const idx = rowOff + x;
      const u = (x + 0.5) / width;

      const feather = computeWristFeather(u, v, framingMode);
      const rawAlpha = smoothstep(0.22, 0.78, maskB[idx]) * feather;
      handPixelSum += rawAlpha;

      const isLeft = x < splitX;
      const lo = isLeft ? leftLo : rightLo;
      const hi = isLeft ? leftHi : rightHi;
      const normLum = Math.min(1, Math.max(0, (lumRaw[idx] - lo) / Math.max(0.08, hi - lo)));

      // Crisp local unsharp contrast brings out palm folds, tendons, and fingernails
      const localDelta = lumRaw[idx] - lumLocal[idx];
      const enhancedLum = Math.min(1, Math.max(0, normLum + localDelta * 1.25));
      const sculptedLum = Math.min(
        1,
        Math.max(0, 0.52 * enhancedLum + 0.48 * smoothstep(0.05, 0.95, enhancedLum)),
      );

      // Clean silhouette outline + dark internal anatomical creases
      const outerOutline = Math.min(1, Math.max(0, (rawAlpha - maskWide[idx] * feather) * 4.4));
      const darkCrease =
        Math.min(1, Math.max(0, (lumLocal[idx] - lumRaw[idx] - 0.014) * 6.8)) * rawAlpha;
      const structureLine = Math.min(1, Math.max(outerOutline, darkCrease * 0.9));

      const p = idx * 4;
      out[p] = Math.round(rawAlpha * 255);
      out[p + 1] = Math.round(sculptedLum * 255);
      out[p + 2] = Math.round(structureLine * 255);
      out[p + 3] = 255;
    }
  }

  return {
    width,
    height,
    rgba: out,
    handPixelFraction: total > 0 ? handPixelSum / total : 0,
  };
}

function histogramBounds(
  hist: Uint32Array,
  count: number,
  loPct: number,
  hiPct: number,
  fallbackLo: number,
  fallbackHi: number,
): [number, number] {
  if (count < 16) return [fallbackLo, fallbackHi];
  const loTarget = count * loPct;
  const hiTarget = count * hiPct;
  let acc = 0;
  let lo = fallbackLo;
  let hi = fallbackHi;
  let foundLo = false;
  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (!foundLo && acc >= loTarget) {
      lo = i / 255;
      foundLo = true;
    }
    if (acc >= hiTarget) {
      hi = i / 255;
      break;
    }
  }
  if (hi - lo < 0.15) return [fallbackLo, fallbackHi];
  return [lo, hi];
}

function separableBoxBlur(
  src: Float32Array,
  dst: Float32Array,
  width: number,
  height: number,
  radius: number,
): void {
  const temp = new Float32Array(width * height);
  const windowSize = radius * 2 + 1;

  for (let y = 0; y < height; y++) {
    const rowOff = y * width;
    let sum = 0;
    for (let dx = -radius; dx <= radius; dx++) {
      const sx = Math.min(width - 1, Math.max(0, dx));
      sum += src[rowOff + sx];
    }
    temp[rowOff] = sum / windowSize;
    for (let x = 1; x < width; x++) {
      const addX = Math.min(width - 1, x + radius);
      const subX = Math.max(0, x - radius - 1);
      sum += src[rowOff + addX] - src[rowOff + subX];
      temp[rowOff + x] = sum / windowSize;
    }
  }

  for (let x = 0; x < width; x++) {
    let sum = 0;
    for (let dy = -radius; dy <= radius; dy++) {
      const sy = Math.min(height - 1, Math.max(0, dy));
      sum += temp[sy * width + x];
    }
    dst[x] = sum / windowSize;
    for (let y = 1; y < height; y++) {
      const addY = Math.min(height - 1, y + radius);
      const subY = Math.max(0, y - radius - 1);
      sum += temp[addY * width + x] - temp[subY * width + x];
      dst[y * width + x] = sum / windowSize;
    }
  }
}

/**
 * Browser helper: extracts both the raw SegmentationResult (for pinpoint particle sampling)
 * and a ready-to-upload mask canvas matching the natural aspect ratio of the reference image.
 */
export function extractSegmentedHands(
  image: HTMLImageElement,
  framingMode: FramingMode,
  targetWidth = 950,
  targetHeight = 250,
): { segmented: SegmentationResult; maskCanvas: HTMLCanvasElement } {
  const workCanvas = document.createElement('canvas');
  workCanvas.width = targetWidth;
  workCanvas.height = targetHeight;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return {
      segmented: {
        width: targetWidth,
        height: targetHeight,
        rgba: new Uint8ClampedArray(targetWidth * targetHeight * 4),
        handPixelFraction: 0,
      },
      maskCanvas: workCanvas,
    };
  }

  ctx.drawImage(image, 0, 0, targetWidth, targetHeight);
  const srcData = ctx.getImageData(0, 0, targetWidth, targetHeight);
  const segmented = segmentHandsMask(srcData.data, targetWidth, targetHeight, framingMode);

  const outImageData = new ImageData(
    new Uint8ClampedArray(segmented.rgba),
    targetWidth,
    targetHeight,
  );
  ctx.putImageData(outImageData, 0, 0);
  return { segmented, maskCanvas: workCanvas };
}
