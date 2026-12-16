import { cx } from '../../utils/cx';
import { DEFAULT_SETTINGS, PALETTES, RANGES, shaderSettings, stopsOf, useShaderSettings, type Framing, type PaletteId, type ShaderSettings, type Stops } from './settings';
import { CopyReset, Group, Segmented, Slider, Toggle } from './tuner/TunerControls';

type SliderKey = keyof typeof RANGES;

const GROUPS: { title: string; sliders: [SliderKey, string][]; toggles?: [keyof ShaderSettings & ('ambient' | 'halo'), string][] }[] = [
  { title: 'Dots', sliders: [['particles', 'Particles (mobile: half)'], ['dotSize', 'Dot size'], ['drift', 'Drift'], ['twinkle', 'Twinkle']], toggles: [['ambient', 'Ambient motion']] },
  { title: 'Hands', sliders: [['handsScale', 'Size'], ['handsGap', 'Gap around the card (px)'], ['handsOffsetY', 'Vertical offset']], toggles: [['halo', 'Halo dust']] },
];

const FRAMINGS: [Framing, string][] = [
  ['hands-only', 'Hand + wrist'],
  ['full-reach', 'Full arm'],
];

/**
 * The hero shader's settings: the dot hands' palette, dots and framing. Shown to the site owner
 * only (Tuners.tsx): tweak the look live, then "Copy settings" and hand the JSON over to be baked
 * in as the defaults.
 */
export function ShaderPanel() {
  const s = useShaderSettings();
  const set = (patch: Partial<ShaderSettings>) => shaderSettings.set(patch);
  const json = JSON.stringify(s, null, 2);

  const pickPalette = (palette: PaletteId) =>
    // switching to custom starts from the palette on screen
    set(palette === 'custom' && s.palette !== 'custom' ? { palette, customStops: [...stopsOf(s)] as Stops } : { palette });

  return (
    <>
      <CopyReset json={json} changed={json !== JSON.stringify(DEFAULT_SETTINGS, null, 2)} onReset={() => shaderSettings.reset()} />

      <Group title="Colour">
        <div className="grid grid-cols-2 gap-1.5">
          {[...(Object.keys(PALETTES) as Exclude<PaletteId, 'custom'>[]), 'custom' as const].map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => pickPalette(id)}
              aria-pressed={s.palette === id}
              className={cx('flex items-center gap-2 rounded-lg border px-2 py-1.5 text-xs text-left cursor-pointer bg-surface', s.palette === id ? 'border-primary ring-1 ring-primary' : 'border-line')}
            >
              <span className="flex shrink-0">
                {(id === 'custom' ? s.customStops : PALETTES[id].stops).map((c, i) => (
                  <span key={i} className="w-2.5 h-4 first:rounded-l last:rounded-r" style={{ background: c }} />
                ))}
              </span>
              {id === 'custom' ? 'Custom' : PALETTES[id].name}
            </button>
          ))}
        </div>
        {s.palette === 'custom' && (
          <div className="flex justify-between mt-2">
            {s.customStops.map((c, i) => (
              <label key={i} className="flex flex-col items-center gap-1 text-[10px] text-muted">
                <input
                  type="color"
                  value={c}
                  onChange={(e) => set({ customStops: s.customStops.map((x, j) => (j === i ? e.target.value : x)) as Stops })}
                  className="w-10 h-8 p-0 border border-line rounded cursor-pointer bg-transparent"
                />
                {['shadow', 'deep', 'mid', 'light', 'glow'][i]}
              </label>
            ))}
          </div>
        )}
        <p className="m-0 mt-2 text-xs text-muted">The palette also recolours the whole site.</p>
      </Group>

      {GROUPS.map((g) => (
        <Group key={g.title} title={g.title}>
          {g.title === 'Hands' && <Segmented value={s.framing} options={FRAMINGS} onChange={(framing) => set({ framing })} />}
          {g.toggles?.map(([key, label]) => (
            <Toggle key={key} label={label} checked={s[key]} onChange={(v) => set({ [key]: v })} />
          ))}
          {g.sliders.map(([key, label]) => (
            <Slider key={key} label={label} value={s[key]} range={RANGES[key]} onChange={(v) => set({ [key]: v })} />
          ))}
        </Group>
      ))}
    </>
  );
}
