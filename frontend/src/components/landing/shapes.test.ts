import { describe, expect, it } from 'vitest';
import { mulberry32, pointInPolygon, SHAPE_BUILDERS } from './shapes.ts';

describe('landing dot shapes', () => {
  for (const [name, build] of Object.entries(SHAPE_BUILDERS)) {
    it(`${name}: exactly n finite points inside the unit box`, () => {
      for (const n of [500, 6000]) {
        const s = build(n);
        expect(s.positions.length).toBe(n * 3);
        expect(s.param.length).toBe(n);
        expect(s.accent.length).toBe(n);
        for (let i = 0; i < n; i++) {
          const [x, y] = [s.positions[i * 3], s.positions[i * 3 + 1]];
          expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
          expect(Math.abs(x) <= 1 && Math.abs(y) <= 1).toBe(true);
          expect(s.param[i] === -1 || (s.param[i] >= 0 && s.param[i] <= 1)).toBe(true);
        }
      }
    });

    it(`${name}: deterministic for a seed`, () => {
      expect(build(800)).toEqual(build(800));
    });
  }

  it('routing highlights the winning path and parameterises it end to end', () => {
    const s = SHAPE_BUILDERS.routing(4000);
    const onPath = Array.from(s.param).filter((p) => p >= 0);
    expect(onPath.length).toBeGreaterThan(1000);
    expect(Math.min(...onPath)).toBeLessThan(0.05);
    expect(Math.max(...onPath)).toBeGreaterThan(0.95);
  });

  it('point-in-polygon and the PRNG behave', () => {
    const square = [[0, 0], [1, 0], [1, 1], [0, 1]] as const;
    expect(pointInPolygon(0.5, 0.5, square)).toBe(true);
    expect(pointInPolygon(1.5, 0.5, square)).toBe(false);
    const r = mulberry32(42);
    const xs = Array.from({ length: 1000 }, r);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThan(1);
  });
});
