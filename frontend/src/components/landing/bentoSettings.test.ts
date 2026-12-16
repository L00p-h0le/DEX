import { describe, expect, it } from 'vitest';
import { BENTO_RANGES, bentoSettings, CARD_IDS, DEFAULT_BENTO, sanitizeBento, SPAN } from './bentoSettings';

describe('bento settings', () => {
  it('ships defaults inside their own ranges, with every card once', () => {
    for (const [key, r] of Object.entries(BENTO_RANGES)) {
      const v = DEFAULT_BENTO[key as keyof typeof BENTO_RANGES];
      expect(v, key).toBeGreaterThanOrEqual(r.min);
      expect(v, key).toBeLessThanOrEqual(r.max);
    }
    expect(DEFAULT_BENTO.cards.map((c) => c.id).sort()).toEqual([...CARD_IDS].sort());
    expect(sanitizeBento(DEFAULT_BENTO)).toEqual(DEFAULT_BENTO);
  });

  it('clamps numbers and drops anything malformed', () => {
    const s = sanitizeBento({ columns: 40, gap: -3, rowHeight: 'tall', theme: 'neon', glow: 'red', glowCustom: 'pink', enableTilt: 'yes', swirl: 1 });
    expect(s.columns).toBe(BENTO_RANGES.columns.max);
    expect(s.gap).toBe(BENTO_RANGES.gap.min);
    expect(s.rowHeight).toBe(DEFAULT_BENTO.rowHeight);
    expect(s.theme).toBe(DEFAULT_BENTO.theme);
    expect(s.glow).toBe(DEFAULT_BENTO.glow);
    expect(s.glowCustom).toBe(DEFAULT_BENTO.glowCustom);
    expect(s.enableTilt).toBe(DEFAULT_BENTO.enableTilt);
    expect('swirl' in s).toBe(false);
    expect(sanitizeBento(null)).toEqual(DEFAULT_BENTO);
  });

  it('keeps a stored card order, dedupes, clamps spans and restores missing cards', () => {
    const s = sanitizeBento({
      cards: [
        { id: 'trust', show: false, visual: 'automation', colSpan: 9, rowSpan: 0 },
        { id: 'trust', show: true },
        { id: 'curve', visual: 'sparkles' },
        { id: 'nope' },
      ],
    });
    expect(s.cards.map((c) => c.id)).toEqual(['trust', 'curve', ...DEFAULT_BENTO.cards.map((c) => c.id).filter((id) => id !== 'trust' && id !== 'curve')]);
    expect(s.cards[0]).toEqual({ id: 'trust', show: false, visual: 'automation', colSpan: SPAN.col.max, rowSpan: SPAN.row.min });
    expect(s.cards[1].visual).toBe('custom');
  });

  it('edits, moves and resets cards', () => {
    let calls = 0;
    const off = bentoSettings.subscribe(() => calls++);
    bentoSettings.setCard('flash', { show: false });
    expect(bentoSettings.get().cards.find((c) => c.id === 'flash')?.show).toBe(false);
    bentoSettings.moveCard('routing', -1);
    expect(bentoSettings.get().cards[0].id).toBe('routing');
    bentoSettings.moveCard('routing', -1); // already first: no change
    expect(bentoSettings.get().cards[0].id).toBe('routing');
    bentoSettings.reset();
    expect(bentoSettings.get()).toEqual(DEFAULT_BENTO);
    expect(calls).toBe(3);
    off();
  });
});
