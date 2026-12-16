import { useState } from 'react';
import { createPortal } from 'react-dom';
import { GridFour, SlidersHorizontal, Sparkle, X } from '@phosphor-icons/react';
import { cx } from '../../utils/cx';
import { ShaderPanel } from './ShaderTuner';
import { BentoPanel } from './BentoTuner';
import { DEFAULT_SETTINGS, useShaderSettings } from './settings';
import { DEFAULT_BENTO, useBentoSettings } from './bentoSettings';

type PanelId = 'bento' | 'shader';

const PANELS: Record<PanelId, { title: string; label: string }> = {
  bento: { title: 'Bento grid settings', label: 'Bento' },
  shader: { title: 'Shader settings', label: 'Shader' },
};

/**
 * The site owner's settings dock (dev, or ?tune in the URL; never in visitors' critical path): the
 * bento grid's and the hero shader's panels, one open at a time. Each tweaks the page live; "Copy
 * settings" exports the JSON to bake in as the shipped defaults. A dot on a button marks settings
 * that differ from the defaults.
 */
export default function Tuners() {
  const [open, setOpen] = useState<PanelId | null>(null);
  const changed: Record<PanelId, boolean> = {
    bento: JSON.stringify(useBentoSettings()) !== JSON.stringify(DEFAULT_BENTO),
    shader: JSON.stringify(useShaderSettings()) !== JSON.stringify(DEFAULT_SETTINGS),
  };

  // portalled to <body>: fixed positioning breaks inside ScrollSmoother's transformed content
  return createPortal(
    <aside aria-label="Page settings" className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2">
      {open && (
        <div className="w-[min(22rem,calc(100vw-2rem))] max-h-[min(42rem,calc(100dvh-6rem))] overflow-y-auto rounded-2xl border border-line bg-surface/95 backdrop-blur shadow-elevated p-4 text-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="m-0 text-sm font-semibold">{PANELS[open].title}</h2>
            <button type="button" onClick={() => setOpen(null)} aria-label={`Close ${PANELS[open].title.toLowerCase()}`} className="p-1 rounded-md text-muted hover:text-ink bg-transparent border-0 cursor-pointer">
              <X size={16} />
            </button>
          </div>
          {open === 'bento' ? <BentoPanel /> : <ShaderPanel />}
        </div>
      )}
      <div className="flex gap-2">
        {(Object.keys(PANELS) as PanelId[]).map((id) => {
          const Icon = id === 'bento' ? GridFour : SlidersHorizontal;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setOpen((o) => (o === id ? null : id))}
              aria-expanded={open === id}
              className={cx(
                'inline-flex items-center gap-2 rounded-full bg-surface border shadow-elevated px-4 py-2.5 text-sm font-semibold text-ink cursor-pointer hover:border-primary',
                open === id ? 'border-primary' : 'border-line',
              )}
            >
              {open === id ? <Sparkle size={16} weight="fill" className="text-primary" /> : <Icon size={16} />}
              {PANELS[id].label}
              {changed[id] && <span className="w-1.5 h-1.5 rounded-full bg-primary" aria-label="modified" />}
            </button>
          );
        })}
      </div>
    </aside>,
    document.body,
  );
}
