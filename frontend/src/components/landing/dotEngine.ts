/**
 * WebGL dot field for the swap page's hero.
 *
 * Built on the creation-in-rose PinkHandsShaderEngine: the same pinpoint dots, organic drift and
 * 5-stop pink gradient (the cursor and click effects are left out). The dots form two hands reaching
 * for the swap card; they're laid out around the card (hands/layout.ts) and scroll away with it.
 * What it adds:
 *
 * - An intro: on load the hands assemble out of a scattered cloud (`uIntro`).
 * - A transparent canvas, so the page's light or dark background shows through.
 */
import { currentScrollY } from './scene';
import { layoutHands, measureHeroAnchor, PARTICLE_FLOATS_PER_VERTEX, type HandsLayout, type ParticleCloudData } from './hands/layout';
import { hexToRgb, shaderSettings, stopsOf } from './settings';

const VERTEX_SHADER = `
precision highp float;

attribute vec2 aPos;   // the hand's dot, viewport UV at scroll 0
attribute vec4 aLook;  // tone, layer (0 contour, .5 body, 1 halo), size, alpha
attribute vec2 aSeed;

uniform vec2 uResolution;
uniform float uDpr;
uniform float uTime;
uniform float uPointSize;
uniform float uShift;      // the page's scroll, in viewport heights (the hands scroll with the hero)
uniform float uDark;
uniform float uIntro;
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

void main() {
  float aspect = uResolution.x / max(1.0, uResolution.y);
  float phase = aSeed.x * 6.2831853 + aSeed.y * 12.56637;
  float layer = aLook.y;
  vec2 pos = aPos + vec2(0.0, uShift);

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

  float tw = 0.12 * uTwinkle * uAmbient;
  float twinkle = 1.0 - tw + tw * sin(uTime * 2.8 + phase * 3.0);
  gl_PointSize = clamp(uPointSize * aLook.z * uDpr * twinkle, 1.35 * uDpr, 12.0 * uDpr);

  // On a dark page the deepest stops would vanish: lift the tone range
  float tone = mix(aLook.x, 0.3 + aLook.x * 0.7, uDark);
  vColor = samplePinkGradient(tone);
  vAlpha = clamp(aLook.w, 0.14, 1.0) * (0.2 + 0.8 * ik);
  // halo dust, when it's off
  if (layer > 0.75) vAlpha *= uHalo;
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
  'uResolution', 'uDpr', 'uTime', 'uPointSize', 'uShift', 'uDark', 'uIntro', 'uDrift', 'uTwinkle', 'uHalo', 'uAmbient',
  'uStop0', 'uStop1', 'uStop2', 'uStop3', 'uStop4',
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
  private readonly attrs: { pos: number; look: number; seed: number };
  private readonly lookBuffer: WebGLBuffer;
  private readonly posBuffer: WebGLBuffer;
  private readonly onError?: (message: string) => void;

  private readonly n: number;
  private readonly cloud: ParticleCloudData;
  private readonly posData: Float32Array;
  private hands: HandsLayout | null = null;
  private handsKey = '';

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
      pos: gl.getAttribLocation(this.program, 'aPos'),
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
    this.posData = new Float32Array(this.n * 2);
    this.posBuffer = this.buffer(this.posData, gl.DYNAMIC_DRAW);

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

  /** Re-lays out the hands when the viewport, the hero card or the hands settings change. */
  private syncHands() {
    const anchor = measureHeroAnchor();
    const { handsScale, handsGap, handsOffsetY, framing } = shaderSettings.get();
    const tuning = { scale: handsScale, gap: handsGap, offsetY: handsOffsetY, framing };
    const key = `${this.width}x${this.height}:${anchor ? [anchor.x, anchor.y, anchor.w, anchor.h].map(Math.round).join(',') : '-'}:${Object.values(tuning).join(',')}`;
    if (key === this.handsKey) return;
    this.handsKey = key;
    this.hands = layoutHands(this.cloud, this.n, this.width, this.height, anchor, tuning);
    // hands are laid out in page px: store them as viewport UV at scroll 0 (uShift scrolls them)
    const xy = this.hands.xy;
    for (let i = 0; i < this.n; i++) {
      this.posData[i * 2] = xy[i * 2] / this.width;
      this.posData[i * 2 + 1] = xy[i * 2 + 1] / this.height;
    }
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.posBuffer);
    this.gl.bufferSubData(this.gl.ARRAY_BUFFER, 0, this.posData);
  }

  private readonly frame = (now: number) => {
    if (this.disposed) return;
    const gl = this.gl;
    const t = this.seconds(now);
    this.syncHands();
    const st = shaderSettings.get();

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.program);

    const bind = (buf: WebGLBuffer, loc: number, size: number, stride: number, offset: number) => {
      if (loc < 0) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
    };
    bind(this.posBuffer, this.attrs.pos, 2, 0, 0);
    bind(this.lookBuffer, this.attrs.look, 4, 24, 0);
    bind(this.lookBuffer, this.attrs.seed, 2, 24, 16);

    const u = this.u;
    if (this.introStart < 0) this.introStart = t;
    const intro = this.reducedMotion ? 1 : Math.min(1, (t - this.introStart) / 1.6);

    gl.uniform2f(u.uResolution, this.canvas.width, this.canvas.height);
    gl.uniform1f(u.uDpr, this.dpr);
    gl.uniform1f(u.uTime, t);
    gl.uniform1f(u.uPointSize, st.dotSize * Math.min(1, Math.max(0.75, this.width / 760)));
    gl.uniform1f(u.uShift, -currentScrollY() / this.height);
    gl.uniform1f(u.uDark, document.documentElement.classList.contains('dark') ? 1 : 0);
    gl.uniform1f(u.uIntro, intro);
    gl.uniform1f(u.uAmbient, this.reducedMotion || !st.ambient ? 0 : 1);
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
      gl.deleteBuffer(this.posBuffer);
      gl.deleteProgram(this.program);
    }
  }
}
