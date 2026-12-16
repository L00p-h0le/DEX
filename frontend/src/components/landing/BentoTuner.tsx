import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeSlash } from '@phosphor-icons/react';
import { cx } from '../../utils/cx';
import { BENTO_RANGES, bentoSettings, BUILT_IN_VISUALS, DEFAULT_BENTO, SPAN, useBentoSettings, type BentoSettings, type CardId, type CardVisual } from './bentoSettings';
import { CopyReset, Group, Segmented, Slider, Toggle } from './tuner/TunerControls';

const CARD_NAMES: Record<CardId, string> = {
  curve: 'x · y = k',
  routing: 'Smart routing',
  twap: 'TWAP oracle',
  permit: 'Permit withdrawals',
  flash: 'Flash swaps',
  analytics: 'Live analytics',
  trust: 'Built to be trusted',
};

const EFFECTS: [keyof BentoSettings & ('enableBorderGlow' | 'enableSpotlight' | 'enableStars' | 'enableTilt' | 'enableMagnetism' | 'clickEffect' | 'intro' | 'textAutoHide' | 'disableAnimations'), string][] = [
  ['enableBorderGlow', 'Border glow'],
  ['enableSpotlight', 'Spotlight'],
  ['enableStars', 'Stars'],
  ['enableTilt', 'Tilt'],
  ['enableMagnetism', 'Magnetism'],
  ['clickEffect', 'Click wave'],
  ['intro', 'Intro on scroll-in'],
  ['textAutoHide', 'Clamp long text'],
  ['disableAnimations', 'Turn off all motion'],
];

const VISUAL_OPTIONS: [CardVisual, string][] = [['custom', 'Ours'], ...BUILT_IN_VISUALS.map((v) => [v, `Built-in: ${v}`] as [CardVisual, string]), ['none', 'None']];

/**
 * The bento grid's settings: layout, look, effects, and which cards stay (shown, order, artwork,
 * size). Shown to the site owner only (Tuners.tsx); "Copy settings" exports the JSON to bake in
 * as DEFAULT_BENTO.
 */
export function BentoPanel() {
  const s = useBentoSettings();
  const set = (patch: Partial<BentoSettings>) => bentoSettings.set(patch);
  const json = JSON.stringify(s, null, 2);

  return (
    <>
      <CopyReset json={json} changed={json !== JSON.stringify(DEFAULT_BENTO, null, 2)} onReset={() => bentoSettings.reset()} />

      <Group title="Cards">
        <p className="m-0 mb-2 text-xs text-muted">Show or hide, reorder, pick the artwork and size (columns × rows).</p>
        <ol className="m-0 p-0 list-none flex flex-col gap-1.5">
          {s.cards.map((c, i) => (
            <li key={c.id} className={cx('rounded-lg border px-2 py-1.5', c.show ? 'border-line bg-surface' : 'border-dashed border-line bg-surface-2/40')}>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => bentoSettings.setCard(c.id, { show: !c.show })}
                  aria-pressed={c.show}
                  aria-label={`${c.show ? 'Hide' : 'Show'} ${CARD_NAMES[c.id]}`}
                  className={cx('p-1 rounded-md border-0 bg-transparent cursor-pointer', c.show ? 'text-primary' : 'text-muted')}
                >
                  {c.show ? <Eye size={15} weight="bold" /> : <EyeSlash size={15} />}
                </button>
                <span className={cx('flex-1 min-w-0 truncate text-xs font-semibold', c.show ? 'text-ink' : 'text-muted')}>{CARD_NAMES[c.id]}</span>
                <IconButton label={`Move ${CARD_NAMES[c.id]} up`} disabled={i === 0} onClick={() => bentoSettings.moveCard(c.id, -1)}>
                  <ArrowUp size={13} />
                </IconButton>
                <IconButton label={`Move ${CARD_NAMES[c.id]} down`} disabled={i === s.cards.length - 1} onClick={() => bentoSettings.moveCard(c.id, 1)}>
                  <ArrowDown size={13} />
                </IconButton>
              </div>
              {c.show && (
                <div className="flex items-center gap-1.5 mt-1.5">
                  <select
                    value={c.visual}
                    onChange={(e) => bentoSettings.setCard(c.id, { visual: e.target.value as CardVisual })}
                    aria-label={`Artwork for ${CARD_NAMES[c.id]}`}
                    className="flex-1 min-w-0 rounded-md border border-line bg-surface px-1.5 py-1 text-xs text-ink"
                  >
                    {VISUAL_OPTIONS.map(([v, label]) => (
                      <option key={v} value={v}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <Stepper label="columns" value={c.colSpan} range={SPAN.col} onChange={(colSpan) => bentoSettings.setCard(c.id, { colSpan })} />
                  <span className="text-[10px] text-muted">×</span>
                  <Stepper label="rows" value={c.rowSpan} range={SPAN.row} onChange={(rowSpan) => bentoSettings.setCard(c.id, { rowSpan })} />
                </div>
              )}
            </li>
          ))}
        </ol>
      </Group>

      <Group title="Layout">
        <Slider label="Columns (fewer on narrow screens)" value={s.columns} range={BENTO_RANGES.columns} onChange={(columns) => set({ columns })} />
        <Slider label="Row height (px)" value={s.rowHeight} range={BENTO_RANGES.rowHeight} onChange={(rowHeight) => set({ rowHeight })} />
        <Slider label="Gap (px)" value={s.gap} range={BENTO_RANGES.gap} onChange={(gap) => set({ gap })} />
        <Slider label="Corner radius (px)" value={s.radius} range={BENTO_RANGES.radius} onChange={(radius) => set({ radius })} />
      </Group>

      <Group title="Look">
        <Segmented label="Theme" value={s.theme} options={[['light', 'Light'], ['dark', 'Dark']] as const} onChange={(theme) => set({ theme })} />
        <Segmented label="Glow" value={s.glow} options={[['primary', 'Accent'], ['ink', 'Ink'], ['custom', 'Custom']] as const} onChange={(glow) => set({ glow })} />
        {s.glow === 'custom' && (
          <label className="flex items-center justify-between mb-2 text-xs">
            <span className="text-muted">Glow colour</span>
            <input type="color" value={s.glowCustom} onChange={(e) => set({ glowCustom: e.target.value })} className="w-10 h-7 p-0 border border-line rounded cursor-pointer bg-transparent" />
          </label>
        )}
      </Group>

      <Group title="Effects">
        {EFFECTS.map(([key, label]) => (
          <Toggle key={key} label={label} checked={s[key]} onChange={(v) => set({ [key]: v })} />
        ))}
        {s.enableSpotlight && <Slider label="Light radius (px)" value={s.spotlightRadius} range={BENTO_RANGES.spotlightRadius} onChange={(spotlightRadius) => set({ spotlightRadius })} />}
        {s.enableStars && <Slider label="Stars per card" value={s.particleCount} range={BENTO_RANGES.particleCount} onChange={(particleCount) => set({ particleCount })} />}
      </Group>
    </>
  );
}

function IconButton({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className="p-1 rounded-md border border-line bg-surface text-ink cursor-pointer disabled:opacity-30 disabled:cursor-default">
      {children}
    </button>
  );
}

function Stepper({ label, value, range, onChange }: { label: string; value: number; range: { min: number; max: number }; onChange: (v: number) => void }) {
  return (
    <span className="inline-flex items-center rounded-md border border-line bg-surface text-xs" aria-label={label} role="group">
      <button type="button" aria-label={`Fewer ${label}`} disabled={value <= range.min} onClick={() => onChange(value - 1)} className="px-1.5 py-0.5 border-0 bg-transparent cursor-pointer text-ink disabled:opacity-30">
        −
      </button>
      <span className="w-3 text-center tabular font-semibold text-ink">{value}</span>
      <button type="button" aria-label={`More ${label}`} disabled={value >= range.max} onClick={() => onChange(value + 1)} className="px-1.5 py-0.5 border-0 bg-transparent cursor-pointer text-ink disabled:opacity-30">
        +
      </button>
    </span>
  );
}
