import { describe, expect, it } from 'vitest';
import { layoutHands } from './layout';
import { PARTICLE_FLOATS_PER_VERTEX } from './particleSampler';

// two particles: one at the left fingertip, one at the right
function cloudOf(points: [number, number][]) {
  const vertices = new Float32Array(points.length * PARTICLE_FLOATS_PER_VERTEX);
  points.forEach(([u, v], i) => vertices.set([u, v, 0.5, 0.5, 1, 1, 0.3, 0.7], i * PARTICLE_FLOATS_PER_VERTEX));
  return { vertices, count: points.length };
}

describe('layoutHands', () => {
  const card = { x: 496, y: 200, w: 448, h: 460 };

  it('pulls the hands apart so the fingertips flank the swap card on wide screens', () => {
    const { xy, leftTip, rightTip } = layoutHands(cloudOf([[0.476, 0.53], [0.485, 0.476]]), 2, 1440, 900, card);
    expect(xy[0]).toBeLessThan(card.x);
    expect(xy[2]).toBeGreaterThan(card.x + card.w);
    expect(leftTip[0]).toBeLessThan(card.x);
    expect(rightTip[0]).toBeGreaterThan(card.x + card.w);
    // fingertips sit level with the card's middle
    expect(Math.abs((leftTip[1] + rightTip[1]) / 2 - (card.y + card.h / 2))).toBeLessThan(card.h * 0.1);
  });

  it('centres the hands in their slot on narrow screens, nearly touching', () => {
    const slot = { x: 16, y: 100, w: 358, h: 148 };
    const { leftTip, rightTip } = layoutHands(cloudOf([[0.4, 0.5]]), 1, 390, 844, slot);
    expect(Math.abs((leftTip[1] + rightTip[1]) / 2 - (slot.y + slot.h / 2))).toBeLessThan(slot.h * 0.1);
    expect(rightTip[0] - leftTip[0]).toBeLessThan(slot.w / 4);
  });

  it('runs both whole arms to the screen edges with the full-reach framing, at any size', () => {
    const edges = cloudOf([[0, 0.5], [1, 0.5]]); // the panorama's far left and far right
    const tuning = { scale: 1, gap: 0, offsetY: 0 };
    const crop = layoutHands(edges, 2, 1920, 966, card, tuning).xy;
    expect(crop[0]).toBeLessThan(0); // hand + wrist: zoomed in, arms run off screen
    for (const scale of [0.6, 1, 1.4]) {
      const { xy, leftTip, rightTip } = layoutHands(edges, 2, 1920, 966, { ...card, x: 736 }, { ...tuning, scale, framing: 'full-reach' });
      // the arms' outer ends sit just past the edges (the artwork feathers there)
      expect(xy[0]).toBeLessThan(0);
      expect(xy[0]).toBeGreaterThan(-60);
      expect(xy[2]).toBeGreaterThan(1920);
      expect(xy[2]).toBeLessThan(1980);
      if (scale <= 1) {
        // the fingertips stay clear of the card
        expect(leftTip[0]).toBeLessThanOrEqual(736);
        expect(rightTip[0]).toBeGreaterThanOrEqual(736 + card.w);
      }
    }
  });

  it('fills every slot from a shorter cloud, all finite', () => {
    const { xy } = layoutHands(cloudOf([[0.3, 0.4], [0.7, 0.6]]), 5, 1280, 800, null);
    expect(xy).toHaveLength(10);
    expect([...xy].every(Number.isFinite)).toBe(true);
    expect(xy[4]).toBe(xy[0]);
  });
});
