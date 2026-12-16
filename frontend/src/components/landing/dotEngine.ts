/**
 * WebGL dot field for the landing page.
 *
 * Built on the creation-in-rose PinkHandsShaderEngine: the same pinpoint dots, organic drift and
 * 5-stop pink gradient (the cursor and click effects are left out). What it adds:
 *
 * - Morphing along a ribbon. Every particle has a `from` and a `to` position (plus
 *   `param`/`accent` for the section shape). `uProgress` moves it between them along a cubic
 *   Bézier through the transition's control points (`pathInto` in scene.ts), each dot slightly
 *   offset and leaving on its own delay: the shape unravels into one ribbon that sweeps across the
 *   page and pours into the next shape. The pair is the two sections around `scene.s`.
 * - An intro: on load the hands assemble out of a scattered cloud (`uIntro`).
 * - A pulse that runs along each shape's `param` as its section scrolls (the trade sliding along
 *   the curve, the route lighting up).
 * - A transparent canvas, so the page's light or dark background shows through.
 */
import { SHAPE_BUILDERS, type DotShape } from './shapes';
import { currentScrollY, pathInto, placeShape, projectThrough, readScroll, scene, SECTIONS, type Anchor, type SectionId } from './scene';
import { layoutHands, measureHeroAnchor, PARTICLE_FLOATS_PER_VERTEX, type HandsLayout, type ParticleCloudData } from './hands/layout';
import { hexToRgb, shaderSettings, stopsOf } from './settings';

const VERTEX_SHADER = `
precision highp float;

attribute vec4 aFrom;  // (x, y) viewport UV, param (-1 = none), accent
attribute vec4 aTo;
attribute vec4 aLook;  // tone, layer (0 contour, .5 body, 1 halo), size, alpha
attribute vec2 aSeed;

uniform vec2 uResolution;
uniform float uDpr;
uniform float uTime;
uniform float uPointSize;
uniform float uProgress;
uniform vec2 uShiftFrom;
uniform vec2 uShiftTo;
uniform float uLocalFrom;
uniform float uLocalTo;
uniform float uHeroFrom;   // 1 when the "from" shape is the hands
uniform float uHeroTo;     // 1 when the "to" shape is the hands
uniform float uDark;
uniform float uStagger;
uniform vec2 uPathC1;
uniform vec2 uPathC2;
uniform float uPathWidth;
uniform float uPathSweep;
uniform float uIntro;
uniform float uPulse;
uniform float uDrift;
uniform float uTwinkle;
uniform float uHalo;

uniform float uAmbient;

uniform vec3 uStop0;
uniform vec3 uStop1;
uniform vec3 uStop2;
uniform vec3 uStop3;
uniform vec3 uStop4;

varying vec3 vColor;
varying float vAlpha;

vec3 samplePinkGradient(float t) {
  float s = clamp(t, 0.0, 1.0) * 4.0;
  if (s < 1.0) return mix(uStop0, uStop1, s);
  if (s < 2.0) return mix(uStop1, uStop2, s - 1.0);
  if (s < 3.0) return mix(uStop2, uStop3, s - 2.0);
  return mix(uStop3, uStop4, s - 3.0);
}

float pulseAt(float param, float local) {
  return param < 0.0 ? 0.0 : max(0.0, 1.0 - abs(param - local) * 8.0);
}

void main() {
  float aspect = uResolution.x / max(1.0, uResolution.y);
  float phase = aSeed.x * 6.2831853 + aSeed.y * 12.56637;
  float layer = aLook.y;

  // Morph: each dot leaves on its own delay and eases (sine in-out: a gentle start, a soft landing)
  // along the ribbon
  float delay = aSeed.x * uStagger;
  float lin = clamp((uProgress - delay) / max(0.001, 1.0 - uStagger), 0.0, 1.0);
  float k = 0.5 - 0.5 * cos(3.14159265 * lin);
  float flight = sin(3.14159265 * k);
  vec2 from = aFrom.xy + uShiftFrom;
  vec2 to = aTo.xy + uShiftTo;

  // The ribbon: a cubic Bézier from -> to through the transition's control points. The shared
  // control points gather every dot into one stream; a small per-dot offset gives it thickness.
  vec2 mid = 0.5 * (from + to);
  vec2 jit = (vec2(fract(aSeed.y * 91.7), fract(aSeed.x * 53.3)) - 0.5) * 2.0 * uPathWidth;
  jit.x /= aspect;
  vec2 c1 = mid + (uPathC1 - mid) * uPathSweep + jit;
  vec2 c2 = mid + (uPathC2 - mid) * uPathSweep - jit.yx;
  float r = 1.0 - k;
  vec2 pos = r * r * r * from + 3.0 * r * r * k * c1 + 3.0 * r * k * k * c2 + k * k * k * to;
  // a gentle wave travelling along the ribbon while it flies
  vec2 tangent = normalize(c2 - c1 + vec2(1e-5));
  vec2 normal = vec2(-tangent.y, tangent.x);
  pos += normal * sin(k * 11.0 - uTime * 1.6 + phase * 0.15) * 0.007 * flight;

  // Intro: the dots gather from a scattered cloud on load
  float ik = clamp((uIntro - aSeed.y * 0.35) / 0.65, 0.0, 1.0);
  ik = ik * ik * (3.0 - 2.0 * ik);
  vec2 scatter = vec2(fract(aSeed.x * 17.31 + aSeed.y * 3.7), fract(aSeed.y * 29.13 + aSeed.x * 5.1));
  pos = mix(scatter, pos, ik);

  // Organic micro-orbit drift
  float orbitSpeed = mix(0.65, 1.35, aSeed.y);
  float driftAmp = mix(0.0014, 0.0068, layer) * uAmbient * uDrift;
  pos += vec2(
    cos(uTime * orbitSpeed + phase) / aspect,
    sin(uTime * orbitSpeed * 0.87 + phase * 1.3)
  ) * driftAmp;

  gl_Position = vec4(pos.x * 2.0 - 1.0, 1.0 - pos.y * 2.0, 0.0, 1.0);

  // Section shapes: accents glow, and a pulse runs along the shape's path with scroll
  float accent = mix(aFrom.w, aTo.w, k);
  float pulse = mix(pulseAt(aFrom.z, uLocalFrom), pulseAt(aTo.z, uLocalTo), k);
  float energy = accent * 0.35 + pulse * 0.9 * uPulse + flight * 0.25;

  float e = clamp(energy, 0.0, 1.2);
  float tw = 0.12 * uTwinkle * uAmbient;
  float twinkle = 1.0 - tw + tw * sin(uTime * 2.8 + phase * 3.0);
  float pxSize = uPointSize * aLook.z * uDpr * (1.0 + e * 0.42) * twinkle;
  gl_PointSize = clamp(pxSize, 1.35 * uDpr, 12.0 * uDpr);

  // On a dark page the deepest stops would vanish: lift the tone range
  float tone = mix(aLook.x, 0.3 + aLook.x * 0.7, uDark);
  vec3 baseCol = samplePinkGradient(tone);
  vec3 activeCol = mix(uStop2, uStop1, clamp(e - 0.35, 0.0, 0.65));
  vColor = mix(baseCol, activeCol, clamp(e * 0.72, 0.0, 0.82));
  vAlpha = clamp(aLook.w + e * 0.25, 0.14, 1.0) * (0.2 + 0.8 * ik);
  // halo dust off: hide it while it's part of the hands (feature shapes keep their texture)
  float handsWeight = mix(uHeroFrom, uHeroTo, k);
  if (layer > 0.75) vAlpha *= 1.0 - handsWeight * (1.0 - uHalo);
}
`;

const FRAGMENT_SHADER = `
precision highp float;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 d = gl_PointCoord - vec2(0.5);
  float r = length(d);
  if (r > 0.5) discard;
  float a = vAlpha * (1.0 - smoothstep(0.28, 0.5, r));
  gl_FragColor = vec4(vColor * a, a); // premultiplied: the canvas composites over the page
}
`;

const UNIFORMS = [
  'uResolution', 'uDpr', 'uTime', 'uPointSize', 'uProgress', 'uShiftFrom', 'uShiftTo', 'uLocalFrom', 'uLocalTo',
  'uHeroFrom', 'uDark',
  'uAmbient', 'uStop0', 'uStop1', 'uStop2', 'uStop3', 'uStop4',
  'uHeroTo', 'uStagger', 'uPathC1', 'uPathC2', 'uPathWidth', 'uPathSweep', 'uIntro', 'uPulse', 'uDrift', 'uTwinkle', 'uHalo',
] as const;
type UniformName = (typeof UNIFORMS)[number];

function detectSoftwareWebGL(gl: WebGLRenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
    const vendor = String(gl.getParameter(ext ? ext.UNMASKED_VENDOR_WEBGL : gl.VENDOR) || '');
    return /swiftshader|llvmpipe|software|microsoft basic render|subzero/i.test(`${vendor} ${renderer}`);
  } catch {
    return false;
  }
}

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Failed to create WebGL shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compilation failed: ${log}`);
  }
  return shader;
}

function link(gl: WebGLRenderingContext): WebGLProgram {
  const vs = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  const program = gl.createProgram();
  if (!program) throw new Error('Failed to create WebGL program');
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'Program link failed');
  return program;
}

export interface DotEngineOptions {
  /** particles on a GPU; software renderers get fewer */
  count: number;
  onError?: (message: string) => void;
}

export class DotEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGLRenderingContext;
  private readonly program: WebGLProgram;
  private readonly u: Record<UniformName, WebGLUniformLocation | null>;
  private readonly attrs: { from: number; to: number; look: number; seed: number };
  private readonly lookBuffer: WebGLBuffer;
  private readonly fromBuffer: WebGLBuffer;
  private readonly toBuffer: WebGLBuffer;
  private readonly onError?: (message: string) => void;

  private readonly n: number;
  private readonly cloud: ParticleCloudData;
  private readonly shapes: Partial<Record<SectionId, DotShape>> = {};
  private readonly fromData: Float32Array;
  private readonly toData: Float32Array;
  private hands: HandsLayout | null = null;
  private handsKey = '';
  /** what's uploaded in the from/to slots: `${section}@${viewport}` */
  private slotKeys = ['', ''];

  private readonly reducedMotion: boolean;
  private readonly dpr: number;
  private width = 1;
  private height = 1;
  private raf = 0;
  private disposed = false;
  private readonly start = performance.now();
  /** when the first frame drew: the intro (dots gathering) runs from here */
  private introStart = -1;

  constructor(canvas: HTMLCanvasElement, cloud: ParticleCloudData, options: DotEngineOptions) {
    this.canvas = canvas;
    this.cloud = cloud;
    this.onError = options.onError;
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL is unavailable in this browser.');
    this.gl = gl;

    const software = detectSoftwareWebGL(gl);
    this.n = Math.min(software ? 3000 : options.count, cloud.count);
    this.dpr = software ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    this.program = link(gl);
    this.u = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(this.program, name)])) as Record<UniformName, WebGLUniformLocation | null>;
    this.attrs = {
      from: gl.getAttribLocation(this.program, 'aFrom'),
      to: gl.getAttribLocation(this.program, 'aTo'),
      look: gl.getAttribLocation(this.program, 'aLook'),
      seed: gl.getAttribLocation(this.program, 'aSeed'),
    };

    // look + seed come from the hand cloud and never change: every dot keeps its tone and size
    const look = new Float32Array(this.n * 6);
    for (let i = 0; i < this.n; i++) {
      const src = i * PARTICLE_FLOATS_PER_VERTEX;
      look.set(cloud.vertices.subarray(src + 2, src + 8), i * 6);
    }
    this.lookBuffer = this.buffer(look, gl.STATIC_DRAW);
    this.fromData = new Float32Array(this.n * 4);
    this.toData = new Float32Array(this.n * 4);
    this.fromBuffer = this.buffer(this.fromData, gl.DYNAMIC_DRAW);
    this.toBuffer = this.buffer(this.toData, gl.DYNAMIC_DRAW);

    for (const [id, build] of Object.entries(SHAPE_BUILDERS)) this.shapes[id as SectionId] = build(this.n);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    canvas.addEventListener('webglcontextlost', this.onContextLost);
    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.resize();
    this.raf = requestAnimationFrame(this.frame);
  }

  private buffer(data: Float32Array, usage: number): WebGLBuffer {
    const buf = this.gl.createBuffer();
    if (!buf) throw new Error('Failed to create WebGL buffer');
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buf);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, data, usage);
    return buf;
  }

  private readonly resize = () => {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  };

  private readonly onVisibility = () => {
    cancelAnimationFrame(this.raf);
    if (!document.hidden && !this.disposed) {
      this.raf = requestAnimationFrame(this.frame);
    }
  };

  private readonly onContextLost = (e: Event) => {
    e.preventDefault();
    this.dispose();
    this.onError?.('WebGL context lost');
  };

  private seconds(now = performance.now()) {
    return (now - this.start) / 1000;
  }

  /** Re-lays out the hands when the viewport or the hero card moves. */
  private syncHands() {
    const anchor = measureHeroAnchor();
    const { handsScale, handsGap, handsOffsetY, framing } = shaderSettings.get();
    const tuning = { scale: handsScale, gap: handsGap, offsetY: handsOffsetY, framing };
    const key = `${this.width}x${this.height}:${anchor ? [anchor.x, anchor.y, anchor.w, anchor.h].map(Math.round).join(',') : '-'}:${Object.values(tuning).join(',')}`;
    if (key === this.handsKey) return;
    this.handsKey = key;
    this.hands = layoutHands(this.cloud, this.n, this.width, this.height, anchor, tuning);
    this.slotKeys = ['', '']; // force re-upload of any slot holding the hands
  }

  /** Writes section `id`'s target positions (viewport UV) into a slot, placed through `a`. */
  private fill(id: SectionId, out: Float32Array, a: Anchor) {
    const { width: w, height: h, n } = this;
    if (id === 'hands') {
      const xy = this.hands?.xy;
      // hands are in page px; the uShift uniform scrolls them with the page
      for (let i = 0; i < n; i++) {
        out[i * 4] = xy ? xy[i * 2] / w : 0.5;
        out[i * 4 + 1] = xy ? xy[i * 2 + 1] / h : 0.5;
        out[i * 4 + 2] = -1;
        out[i * 4 + 3] = 0;
      }
      return;
    }
    const shape = this.shapes[id]!;
    for (let i = 0; i < n; i++) {
      const [px, py] = projectThrough(a, w, h, shape.positions[i * 3], shape.positions[i * 3 + 1]);
      out[i * 4] = px / w;
      out[i * 4 + 1] = py / h;
      out[i * 4 + 2] = shape.param[i];
      out[i * 4 + 3] = shape.accent[i];
    }
  }

  private upload(slot: 0 | 1, id: SectionId) {
    const { shapeSize, shapeSide } = shaderSettings.get();
    // a shape placed by a DOM slot (the footer's mark) moves with the layout: the anchor is in the key
    const a = placeShape(id, this.width, this.height, { size: shapeSize, side: shapeSide });
    const key = `${id}@${this.width}x${this.height}:${[a.x, a.y, a.w, a.h].map((v) => v.toFixed(4)).join(',')}`;
    if (this.slotKeys[slot] === key) return;
    this.slotKeys[slot] = key;
    const data = slot === 0 ? this.fromData : this.toData;
    this.fill(id, data, a);
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, slot === 0 ? this.fromBuffer : this.toBuffer);
    this.gl.bufferSubData(this.gl.ARRAY_BUFFER, 0, data);
  }

  private readonly frame = (now: number) => {
    if (this.disposed) return;
    const gl = this.gl;
    const t = this.seconds(now);

    // the GSAP story drives the scene when it runs; otherwise follow the sections' positions
    if (!scene.driven) readScroll(Array.from(document.querySelectorAll<HTMLElement>('[data-dot-section]')), this.height);
    this.syncHands();
    const st = shaderSettings.get();

    const from = Math.min(SECTIONS.length - 1, Math.floor(scene.s));
    const to = Math.min(SECTIONS.length - 1, from + 1);
    this.upload(0, SECTIONS[from]);
    this.upload(1, SECTIONS[to]);

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.program);

    const bind = (buf: WebGLBuffer, loc: number, size: number, stride: number, offset: number) => {
      if (loc < 0) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
    };
    bind(this.fromBuffer, this.attrs.from, 4, 0, 0);
    bind(this.toBuffer, this.attrs.to, 4, 0, 0);
    bind(this.lookBuffer, this.attrs.look, 4, 24, 0);
    bind(this.lookBuffer, this.attrs.seed, 2, 24, 16);

    const u = this.u;
    const scrollShift = -currentScrollY() / this.height;
    if (this.introStart < 0) this.introStart = t;
    const intro = this.reducedMotion ? 1 : Math.min(1, (t - this.introStart) / 1.6);
    const [c1, c2] = pathInto(SECTIONS[to], st.shapeSide);

    gl.uniform2f(u.uResolution, this.canvas.width, this.canvas.height);
    gl.uniform1f(u.uDpr, this.dpr);
    gl.uniform1f(u.uTime, t);
    gl.uniform1f(u.uPointSize, st.dotSize * Math.min(1, Math.max(0.75, this.width / 760)));
    gl.uniform1f(u.uProgress, from === to ? 1 : scene.s - from);
    gl.uniform2f(u.uShiftFrom, 0, SECTIONS[from] === 'hands' ? scrollShift : 0);
    gl.uniform2f(u.uShiftTo, 0, SECTIONS[to] === 'hands' ? scrollShift : 0);
    gl.uniform1f(u.uLocalFrom, scene.local[from]);
    gl.uniform1f(u.uLocalTo, scene.local[to]);
    gl.uniform1f(u.uHeroFrom, SECTIONS[from] === 'hands' ? 1 : 0);
    gl.uniform1f(u.uHeroTo, SECTIONS[to] === 'hands' ? 1 : 0);
    gl.uniform1f(u.uDark, document.documentElement.classList.contains('dark') ? 1 : 0);

    gl.uniform1f(u.uAmbient, this.reducedMotion || !st.ambient ? 0 : 1);
    gl.uniform1f(u.uStagger, st.stagger);
    gl.uniform2f(u.uPathC1, c1[0], c1[1]);
    gl.uniform2f(u.uPathC2, c2[0], c2[1]);
    gl.uniform1f(u.uPathWidth, st.pathWidth);
    gl.uniform1f(u.uPathSweep, st.pathSweep);
    gl.uniform1f(u.uIntro, intro);
    gl.uniform1f(u.uPulse, st.pulse);
    gl.uniform1f(u.uDrift, st.drift);
    gl.uniform1f(u.uTwinkle, st.twinkle);
    gl.uniform1f(u.uHalo, st.halo ? 1 : 0);
    stopsOf(st).forEach((hex, i) => gl.uniform3fv(u[`uStop${i}` as UniformName], hexToRgb(hex).map((c) => c / 255)));

    gl.drawArrays(gl.POINTS, 0, this.n);
    // the canvas starts transparent (see DotBackdrop) and fades in once something is drawn
    if (this.canvas.style.opacity !== '1') this.canvas.style.opacity = '1';
    this.raf = requestAnimationFrame(this.frame);
  };

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    window.removeEventListener('resize', this.resize);
    document.removeEventListener('visibilitychange', this.onVisibility);
    const gl = this.gl;
    if (!gl.isContextLost()) {
      gl.deleteBuffer(this.lookBuffer);
      gl.deleteBuffer(this.fromBuffer);
      gl.deleteBuffer(this.toBuffer);
      gl.deleteProgram(this.program);
    }
  }
}
