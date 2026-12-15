/**
 * Target dot shapes for the landing page's dot field. Pure maths, no DOM, deterministic (seeded),
 * so they're unit-tested and identical on every load.
 *
 * Every shape is exactly `n` points in a normalised box: x, y ∈ [-1, 1] (y up), z a small depth
 * jitter. The renderer maps the box onto each section's anchor rectangle.
 * - `param`: position along the shape's main path (0..1), or -1 when the point isn't on it.
 *   The shader runs pulses along it (the trade sliding on the curve, the routing pulse).
 * - `accent`: 0..1 emphasis (the winning route, the TWAP line, the price-impact segment).
 */
export interface DotShape {
  positions: Float32Array; // n × 3
  param: Float32Array; // n
  accent: Float32Array; // n
}

export type Rng = () => number;

/** Small, fast, seedable PRNG (mulberry32). */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Standard normal (Box–Muller). */
function gauss(rng: Rng): number {
  const u = Math.max(rng(), 1e-9);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

type Pt = [x: number, y: number, param: number, accent: number];

class Builder {
  private pts: Pt[] = [];
  readonly n: number;
  readonly rng: Rng;
  constructor(n: number, rng: Rng) {
    this.n = n;
    this.rng = rng;
  }

  /** How many of the n points a part gets. */
  share(fraction: number): number {
    return Math.round(this.n * fraction);
  }

  add(x: number, y: number, param = -1, accent = 0) {
    this.pts.push([x, y, param, accent]);
  }

  /** `count` points along a polyline, with gaussian thickness. param runs 0..1 along it when `withParam`. */
  stroke(path: readonly (readonly [number, number])[], count: number, width: number, opts: { withParam?: boolean; accent?: number } = {}) {
    const lens: number[] = [];
    let total = 0;
    for (let i = 1; i < path.length; i++) {
      total += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
      lens.push(total);
    }
    for (let k = 0; k < count; k++) {
      const d = this.rng() * total;
      let i = lens.findIndex((l) => l >= d);
      if (i < 0) i = lens.length - 1;
      const start = i === 0 ? 0 : lens[i - 1];
      const seg = lens[i] - start || 1;
      const f = (d - start) / seg;
      const [x0, y0] = path[i];
      const [x1, y1] = path[i + 1];
      // offset perpendicular to the segment
      const len = Math.hypot(x1 - x0, y1 - y0) || 1;
      const nx = -(y1 - y0) / len;
      const ny = (x1 - x0) / len;
      const off = gauss(this.rng) * width;
      this.add(x0 + (x1 - x0) * f + nx * off, y0 + (y1 - y0) * f + ny * off, opts.withParam ? d / total : -1, opts.accent ?? 0);
    }
  }

  /** `count` points in a disc, denser at the centre. */
  disc(cx: number, cy: number, r: number, count: number, accent = 0) {
    for (let k = 0; k < count; k++) {
      const rr = r * Math.sqrt(this.rng()) ** 1.3;
      const a = this.rng() * Math.PI * 2;
      this.add(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, -1, accent);
    }
  }

  /** `count` points uniformly inside a polygon (rejection sampling in its bounding box). */
  fill(poly: readonly (readonly [number, number])[], count: number, accent = 0) {
    const xs = poly.map((p) => p[0]);
    const ys = poly.map((p) => p[1]);
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    let placed = 0;
    for (let guard = 0; placed < count && guard < count * 50; guard++) {
      const x = minX + this.rng() * (maxX - minX);
      const y = minY + this.rng() * (maxY - minY);
      if (pointInPolygon(x, y, poly)) {
        this.add(x, y, -1, accent);
        placed++;
      }
    }
  }

  /** Scattered background points over the whole box. */
  scatter(count: number, spread = 1) {
    for (let k = 0; k < count; k++) this.add((this.rng() * 2 - 1) * spread, (this.rng() * 2 - 1) * spread);
  }

  build(): DotShape {
    const { n, rng } = this;
    // exact count: trim randomly, or pad by duplicating random points (they overlap, which reads as density)
    while (this.pts.length > n) this.pts.splice(Math.floor(rng() * this.pts.length), 1);
    while (this.pts.length < n) this.pts.push([...this.pts[Math.floor(rng() * this.pts.length)]] as Pt);
    const positions = new Float32Array(n * 3);
    const param = new Float32Array(n);
    const accent = new Float32Array(n);
    this.pts.forEach(([x, y, p, a], i) => {
      positions[i * 3] = clamp(x);
      positions[i * 3 + 1] = clamp(y);
      positions[i * 3 + 2] = gauss(rng) * 0.08;
      param[i] = p;
      accent[i] = a;
    });
    return { positions, param, accent };
  }
}

const clamp = (v: number) => Math.min(1, Math.max(-1, v));

export function pointInPolygon(x: number, y: number, poly: readonly (readonly [number, number])[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Samples a function into a polyline. */
function curve(fn: (t: number) => [number, number], steps = 120): [number, number][] {
  return Array.from({ length: steps + 1 }, (_, i) => fn(i / steps));
}

// ── Shapes ────────────────────────────────────────────────────────────────────────────────────

/** x·y = k: the curve, faint axes, and the price-impact segment of a trade highlighted. */
export function hyperbolaShape(n: number, seed = 1): DotShape {
  const b = new Builder(n, mulberry32(seed));
  // x·y = k in a [0.12, 1] × [0.12, 1] quadrant, mapped to [-0.85, 0.85]
  const k = 0.12;
  const map = (v: number) => -0.85 + ((v - 0.12) / 0.88) * 1.7;
  const xy = (t: number): [number, number] => {
    const x = 0.12 + t * 0.88;
    return [map(x), map(Math.min(1, k / x))];
  };
  const path = curve(xy).filter(([, y]) => y >= -0.85 && y <= 0.85);
  b.stroke(path, b.share(0.62), 0.018, { withParam: true });
  // the trade: from x = 0.3 to x = 0.5 on the curve, emphasised
  const seg = curve((t) => xy((0.3 - 0.12 + t * 0.2) / 0.88), 30);
  b.stroke(seg, b.share(0.12), 0.03, { accent: 1 });
  // axes
  b.stroke([[-0.9, -0.9], [0.95, -0.9]], b.share(0.1), 0.006);
  b.stroke([[-0.9, -0.9], [-0.9, 0.95]], b.share(0.1), 0.006);
  b.scatter(b.share(0.06), 1);
  return b.build();
}

/** Token graph: USDC, WETH, WBTC nodes; direct edge USDC–WBTC; winning route USDC → WETH → WBTC. */
export function routingShape(n: number, seed = 2): DotShape {
  const b = new Builder(n, mulberry32(seed));
  const usdc: [number, number] = [-0.72, -0.45];
  const weth: [number, number] = [0, 0.62];
  const wbtc: [number, number] = [0.72, -0.45];
  for (const node of [usdc, weth, wbtc]) b.disc(node[0], node[1], 0.17, b.share(0.15));
  b.stroke([usdc, wbtc], b.share(0.12), 0.012); // direct (loses)
  b.stroke([usdc, weth, wbtc], b.share(0.32), 0.014, { withParam: true, accent: 1 }); // best route
  b.scatter(b.share(0.11), 1);
  return b.build();
}

/** Two token piles flowing into one pool ring; the flow carries `param` for the drip animation. */
export function poolShape(n: number, seed = 3): DotShape {
  const b = new Builder(n, mulberry32(seed));
  // ring
  const ring = b.share(0.55);
  for (let k = 0; k < ring; k++) {
    const a = b.rng() * Math.PI * 2;
    const r = 0.42 + gauss(b.rng) * 0.035;
    b.add(Math.cos(a) * r, Math.sin(a) * r * 0.92 + 0.05);
  }
  b.disc(-0.78, -0.62, 0.18, b.share(0.12));
  b.disc(0.78, -0.62, 0.18, b.share(0.12));
  // two inflows, accented
  b.stroke(curve((t) => [-0.7 + t * 0.4, -0.5 + Math.sin(t * Math.PI) * 0.15 + t * 0.35], 40), b.share(0.08), 0.02, { withParam: true, accent: 1 });
  b.stroke(curve((t) => [0.7 - t * 0.4, -0.5 + Math.sin(t * Math.PI) * 0.15 + t * 0.35], 40), b.share(0.08), 0.02, { withParam: true, accent: 1 });
  b.scatter(b.share(0.05), 1);
  return b.build();
}

/** A jagged spot-price line and the smooth TWAP below it (accented). */
export function oracleShape(n: number, seed = 4): DotShape {
  const rng = mulberry32(seed);
  const b = new Builder(n, rng);
  const steps = 90;
  const walk: number[] = [];
  let v = 0;
  for (let i = 0; i <= steps; i++) {
    v += gauss(rng) * 0.09 + (i === 55 ? 0.55 : 0) + (i === 58 ? -0.5 : 0); // one manipulation spike
    v *= 0.94;
    walk.push(v);
  }
  const window = 18;
  const twap = walk.map((_, i) => {
    const from = Math.max(0, i - window);
    const slice = walk.slice(from, i + 1);
    return slice.reduce((s, x) => s + x, 0) / slice.length;
  });
  const toPath = (ys: number[], yOff: number, scale: number) =>
    ys.map((y, i) => [-0.95 + (i / steps) * 1.9, yOff + y * scale] as [number, number]);
  b.stroke(toPath(walk, 0.25, 0.55), b.share(0.5), 0.01, { withParam: true });
  b.stroke(toPath(twap, -0.35, 0.55), b.share(0.38), 0.012, { withParam: true, accent: 1 });
  b.scatter(b.share(0.12), 1);
  return b.build();
}

/** A filled shield with a bright outline. */
export function shieldShape(n: number, seed = 5): DotShape {
  const b = new Builder(n, mulberry32(seed));
  const outline: [number, number][] = [
    [0, 0.88],
    ...curve((t) => [t * 0.72, 0.88 - t * 0.1 - Math.sin(t * Math.PI * 0.5) * 0.08], 16).slice(1),
    ...curve((t) => [0.72 - t * t * 0.72, 0.7 - t * 1.62 + Math.sin(t * Math.PI) * 0.05], 30).slice(1),
  ];
  const mirrored = [...outline, ...outline.slice(1, -1).reverse().map(([x, y]) => [-x, y] as [number, number])];
  b.fill(mirrored, b.share(0.5));
  b.stroke([...mirrored, mirrored[0]], b.share(0.38), 0.012, { withParam: true, accent: 1 });
  b.scatter(b.share(0.12), 1);
  return b.build();
}

/** The UNIDEX mark: a rounded square around a "U", with stars loosening around it. */
export function logoShape(n: number, seed = 6): DotShape {
  const b = new Builder(n, mulberry32(seed));
  const r = 0.16;
  const s = 0.5;
  const corner = (cx: number, cy: number, a0: number) => curve((t) => [cx + Math.cos(a0 + t * Math.PI * 0.5) * r, cy + Math.sin(a0 + t * Math.PI * 0.5) * r], 8);
  const square = [
    ...corner(s - r, s - r, 0),
    ...corner(-s + r, s - r, Math.PI * 0.5),
    ...corner(-s + r, -s + r, Math.PI),
    ...corner(s - r, -s + r, Math.PI * 1.5),
  ];
  b.stroke([...square, square[0]], b.share(0.32), 0.012);
  const u = [
    [-0.2, 0.28],
    [-0.2, -0.06],
    ...curve((t) => [-Math.cos(t * Math.PI) * 0.2, -0.06 - Math.sin(t * Math.PI) * 0.2], 20).slice(1),
    [0.2, 0.28],
  ] as [number, number][];
  b.stroke(u, b.share(0.3), 0.025, { withParam: true, accent: 1 });
  b.scatter(b.share(0.38), 1);
  return b.build();
}

/** Parametric shapes in section order (the hero's hands come from the user's shader). */
export const SHAPE_BUILDERS = {
  curve: hyperbolaShape,
  routing: routingShape,
  pool: poolShape,
  oracle: oracleShape,
  shield: shieldShape,
  logo: logoShape,
} as const;
