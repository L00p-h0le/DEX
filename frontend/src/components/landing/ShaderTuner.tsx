import { useEffect, useState, type ReactNode } from 'react';
import { ArrowCounterClockwise, Check, Copy, SlidersHorizontal, Sparkle, X } from '@phosphor-icons/react';
import { cx } from '../../utils/cx';
import { scene } from './scene';
import {
  DEFAULT_SETTINGS,
  PALETTES,
  RANGES,
  shaderSettings,
  stopsOf,
  useShaderSettings,
  type Framing,
  type PaletteId,
  type ShaderSettings,
  type Stops,
} from './settings';

type SliderKey = keyof typeof RANGES;

const GROUPS: { title: string; sliders: [SliderKey, string][]; toggles?: [keyof ShaderSettings & ('ambient' | 'halo'), string][] }[] = [
  { title: 'Dots', sliders: [['particles', 'Particles (mobile: half)'], ['dotSize', 'Dot size'], ['drift', 'Drift'], ['twinkle', 'Twinkle']], toggles: [['ambient', 'Ambient motion']] },
  { title: 'Hands', sliders: [['handsScale', 'Size'], ['handsGap', 'Gap around the card (px)'], ['handsOffsetY', 'Vertical offset']], toggles: [['halo', 'Halo dust']] },
  { title: 'Swap stream', sliders: [['streamShare', 'Share of dots'], ['streamSpeed', 'Speed'], ['streamArc', 'Arc height']] },
  { title: 'Scroll morph', sliders: [['stagger', 'Stagger'], ['swirl', 'Swirl'], ['pulse', 'Pulse along shapes'], ['shapeSize', 'Shape size']] },
];

/**
 * The shader's settings panel. Only the site owner sees it (dev, or ?tune in the URL): tweak the
 * look live, then "Copy settings" and hand the JSON over to be baked in as the defaults.
 */
export default function ShaderTuner() {
  const s = useShaderSettings();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    scene.flowPreview = preview;
    return () => {
      scene.flowPreview = false;
    };
  }, [preview]);

  const set = (patch: Partial<ShaderSettings>) => shaderSettings.set(patch);
  const json = JSON.stringify(s, null, 2);
  const changed = json !== JSON.stringify(DEFAULT_SETTINGS, null, 2);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(json);
    } catch {
      window.prompt('Copy these settings:', JSON.stringify(s));
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const pickPalette = (palette: PaletteId) =>
    // switching to custom starts from the palette on screen
    set(palette === 'custom' && s.palette !== 'custom' ? { palette, customStops: [...stopsOf(s)] as Stops } : { palette });

  return (
    <aside aria-label="Shader settings" className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2">
      {open && (
        <div className="w-[min(22rem,calc(100vw-2rem))] max-h-[min(42rem,calc(100dvh-6rem))] overflow-y-auto rounded-2xl border border-line bg-surface/95 backdrop-blur shadow-elevated p-4 text-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="m-0 text-sm font-semibold">Shader settings</h2>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close shader settings" className="p-1 rounded-md text-muted hover:text-ink bg-transparent border-0 cursor-pointer">
              <X size={16} />
            </button>
          </div>

          <div className="flex gap-2 mb-4">
            <button type="button" onClick={copy} className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary text-on-accent font-semibold px-3 py-2 border-0 cursor-pointer hover:bg-primary-hover">
              {copied ? <Check size={15} weight="bold" /> : <Copy size={15} />}
              {copied ? 'Copied' : 'Copy settings'}
            </button>
            <button type="button" onClick={() => shaderSettings.reset()} disabled={!changed} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-ink cursor-pointer disabled:opacity-40 disabled:cursor-default">
              <ArrowCounterClockwise size={15} />
              Reset
            </button>
          </div>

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
              {g.title === 'Hands' && (
                <div className="grid grid-cols-2 gap-1.5 mb-3">
                  {([['hands-only', 'Hand + wrist'], ['full-reach', 'Full arm']] as [Framing, string][]).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => set({ framing: id })}
                      aria-pressed={s.framing === id}
                      className={cx('rounded-lg border px-2 py-1.5 text-xs cursor-pointer', s.framing === id ? 'border-primary bg-primary-soft text-primary font-semibold' : 'border-line bg-surface text-ink')}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
              {g.title === 'Swap stream' && (
                <Toggle label="Preview stream (no quote needed)" checked={preview} onChange={setPreview} />
              )}
              {g.toggles?.map(([key, label]) => (
                <Toggle key={key} label={label} checked={s[key]} onChange={(v) => set({ [key]: v })} />
              ))}
              {g.sliders.map(([key, label]) => (
                <Slider key={key} label={label} value={s[key]} range={RANGES[key]} onChange={(v) => set({ [key]: v })} />
              ))}
              {g.title === 'Scroll morph' && (
                <div className="flex items-center justify-between mt-2 text-xs">
                  <span className="text-muted">Shapes sit (desktop)</span>
                  <div className="flex gap-1">
                    {(['left', 'right'] as const).map((side) => (
                      <button
                        key={side}
                        type="button"
                        onClick={() => set({ shapeSide: side })}
                        aria-pressed={s.shapeSide === side}
                        className={cx('rounded-md border px-2 py-1 cursor-pointer capitalize', s.shapeSide === side ? 'border-primary bg-primary-soft text-primary font-semibold' : 'border-line bg-surface text-ink')}
                      >
                        {side}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </Group>
          ))}
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline-flex items-center gap-2 rounded-full bg-surface border border-line shadow-elevated px-4 py-2.5 text-sm font-semibold text-ink cursor-pointer hover:border-primary"
      >
        {open ? <Sparkle size={16} weight="fill" className="text-primary" /> : <SlidersHorizontal size={16} />}
        Shader
        {changed && <span className="w-1.5 h-1.5 rounded-full bg-primary" aria-label="modified" />}
      </button>
    </aside>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="m-0 mb-4 p-0 border-0">
      <legend className="p-0 mb-2 text-[11px] font-semibold tracking-[0.14em] uppercase text-primary">{title}</legend>
      {children}
    </fieldset>
  );
}

function Slider({ label, value, range, onChange }: { label: string; value: number; range: { min: number; max: number; step: number }; onChange: (v: number) => void }) {
  const decimals = range.step >= 1 ? 0 : range.step >= 0.1 ? 1 : 2;
  return (
    <label className="block mb-2">
      <span className="flex justify-between text-xs mb-1">
        <span className="text-muted">{label}</span>
        <span className="tabular font-medium text-ink">{value.toFixed(decimals)}</span>
      </span>
      <input type="range" min={range.min} max={range.max} step={range.step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[var(--primary)]" />
    </label>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between mb-2 text-xs cursor-pointer">
      <span className="text-muted">{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-[var(--primary)] w-4 h-4" />
    </label>
  );
}
