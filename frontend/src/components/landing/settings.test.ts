import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, PALETTES, RANGES, sanitize, shaderSettings, stopsOf, themeTokens } from './settings';

describe('shader settings', () => {
  it('ships defaults inside their own ranges', () => {
    for (const [key, r] of Object.entries(RANGES)) {
      const v = DEFAULT_SETTINGS[key as keyof typeof RANGES];
      expect(v, key).toBeGreaterThanOrEqual(r.min);
      expect(v, key).toBeLessThanOrEqual(r.max);
    }
    expect(sanitize(DEFAULT_SETTINGS)).toEqual(DEFAULT_SETTINGS);
  });

  it('clamps numbers and drops anything malformed', () => {
    const s = sanitize({
      handsScale: 99,
      particles: -5,
      dotSize: 'big',
      framing: 'elbows',
      palette: 'neon',
      shapeSide: 'up',
      halo: 'yes',
      customStops: ['#fff', 'red'],
    });
    expect(s.handsScale).toBe(RANGES.handsScale.max);
    expect(s.particles).toBe(RANGES.particles.min);
    expect(s.dotSize).toBe(DEFAULT_SETTINGS.dotSize);
    expect(s.framing).toBe(DEFAULT_SETTINGS.framing);
    expect(s.palette).toBe(DEFAULT_SETTINGS.palette);
    expect(s.shapeSide).toBe(DEFAULT_SETTINGS.shapeSide);
    expect(s.halo).toBe(DEFAULT_SETTINGS.halo);
    expect(s.customStops).toEqual(DEFAULT_SETTINGS.customStops);
    expect(sanitize(null)).toEqual(DEFAULT_SETTINGS);
  });

  it('accepts a pasted settings export', () => {
    const exported = { ...DEFAULT_SETTINGS, palette: 'custom', customStops: ['#111111', '#222222', '#333333', '#444444', '#555555'], framing: 'full-reach', shapeSide: 'left' };
    const s = sanitize(JSON.parse(JSON.stringify(exported)));
    expect(s.framing).toBe('full-reach');
    expect(s.shapeSide).toBe('left');
    expect(stopsOf(s)).toEqual(exported.customStops);
  });

  it('reads the scroll-story settings and drops retired ones', () => {
    const s = sanitize({ snap: false, hold: 9, pathWidth: -1, swirl: 2 });
    expect(s.snap).toBe(false);
    expect(s.hold).toBe(RANGES.hold.max);
    expect(sanitize({ travel: 0 }).travel).toBe(RANGES.travel.min);
    expect(s.pathWidth).toBe(RANGES.pathWidth.min);
    expect('swirl' in s).toBe(false);
    expect(sanitize({ snap: 'yes' }).snap).toBe(DEFAULT_SETTINGS.snap);
  });

  it('updates and notifies, then resets', () => {
    let calls = 0;
    const off = shaderSettings.subscribe(() => calls++);
    shaderSettings.set({ dotSize: 3.3, palette: 'hot-fuchsia' });
    expect(shaderSettings.get().dotSize).toBe(3.3);
    expect(stopsOf(shaderSettings.get())).toEqual(PALETTES['hot-fuchsia'].stops);
    shaderSettings.reset();
    expect(shaderSettings.get()).toEqual(DEFAULT_SETTINGS);
    expect(calls).toBe(2);
    off();
  });

  it('keeps index.css in step with the default palette', () => {
    const css = readFileSync(new URL('../../index.css', import.meta.url), 'utf8');
    const light = css.slice(css.indexOf(':root {'), css.indexOf('.dark {'));
    const dark = css.slice(css.indexOf('.dark {'), css.indexOf('@theme inline'));
    const t = themeTokens(stopsOf(DEFAULT_SETTINGS));
    const token = (block: string, name: string) => block.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1].trim().toLowerCase();
    expect(token(light, '--primary')).toBe(t.light['--primary']);
    expect(token(light, '--primary-hover')).toBe(t.light['--primary-hover']);
    expect(token(light, '--series-1')).toBe(t.light['--series-1']);
    expect(token(dark, '--primary')).toBe(t.dark['--primary']);
    expect(token(dark, '--primary-hover')).toBe(t.dark['--primary-hover']);
  });
});
