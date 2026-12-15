import { describe, expect, it } from 'vitest';
import { readScroll, scene } from './scene.ts';

const VH = 1000;
/** sections stacked from the page top, scrolled by `y` */
function at(heights: number[], y: number) {
  let top = 0;
  return heights.map((h) => {
    const rect = { top: top - y, height: h } as DOMRect;
    top += h;
    return { getBoundingClientRect: () => rect };
  });
}
const H = [1000, 1800, 1800, 1000];

describe('readScroll', () => {
  it('is 0 on the hero, ignoring sections below the fold', () => {
    readScroll(at(H, 0), VH);
    expect(scene.s).toBe(0);
  });

  it('morphs into the next section as it enters, and holds while pinned', () => {
    readScroll(at(H, 375), VH); // section 1 top at 625: entering = 375 / 750
    expect(scene.s).toBeCloseTo(0.5);
    readScroll(at(H, 1200), VH); // section 1 pinned
    expect(scene.s).toBe(1);
    expect(scene.local[1]).toBeCloseTo(200 / 800);
  });

  it('reaches the last section at the end', () => {
    readScroll(at(H, 4600), VH);
    expect(scene.s).toBe(3);
  });
});
