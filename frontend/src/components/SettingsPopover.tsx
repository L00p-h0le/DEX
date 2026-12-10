import { useState } from 'react';
import { Popover } from './ui/Popover';
import { slippageWarning, useSettings } from '../hooks/useSettings';
import { cx } from '../utils/cx';

const PRESETS = [10, 50, 100]; // bps

/** Gear-icon popover for slippage tolerance and transaction deadline (persisted). */
export function SettingsPopover() {
  const { slippageBps, deadlineMinutes, setSettings } = useSettings();
  const isPreset = PRESETS.includes(slippageBps);
  const [custom, setCustom] = useState(isPreset ? '' : (slippageBps / 100).toString());
  const warning = slippageWarning(slippageBps);

  const onCustom = (raw: string) => {
    const v = raw.replace(',', '.');
    if (!/^\d*\.?\d{0,2}$/.test(v)) return;
    setCustom(v);
    const pct = Number(v);
    if (v !== '' && pct > 0 && pct <= 50) setSettings({ slippageBps: Math.round(pct * 100) });
  };

  return (
    <Popover
      label="Transaction settings"
      trigger={
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
        </svg>
      }
    >
      <h3 className="text-sm uppercase m-0 mb-3">Settings</h3>

      <fieldset className="border-0 p-0 m-0 mb-4">
        <legend className="text-xs font-bold uppercase text-muted mb-2" title="Your transaction reverts if the price moves against you by more than this.">
          Slippage tolerance ⓘ
        </legend>
        <div className="flex gap-2">
          {PRESETS.map((bps) => (
            <button
              key={bps}
              type="button"
              aria-pressed={slippageBps === bps}
              onClick={() => {
                setCustom('');
                setSettings({ slippageBps: bps });
              }}
              className={cx(
                'flex-1 py-1.5 border-2 border-line text-sm font-bold',
                slippageBps === bps ? 'bg-ink text-bg' : 'bg-surface hover:bg-surface-2',
              )}
            >
              {bps / 100}%
            </button>
          ))}
          <label className={cx('flex-1 flex items-center border-2 border-line px-2', !isPreset && 'bg-primary text-on-accent')}>
            <span className="sr-only">Custom slippage percent</span>
            <input
              inputMode="decimal"
              placeholder="0.00"
              value={custom}
              onChange={(e) => onCustom(e.target.value)}
              className="w-full bg-transparent text-sm font-bold focus:outline-none placeholder:text-muted"
            />
            <span className="text-sm font-bold">%</span>
          </label>
        </div>
        {warning && (
          <p role="status" className={cx('text-xs font-bold mt-2 mb-0', warning.tone === 'danger' ? 'text-danger' : 'text-warning')}>
            {warning.text}
          </p>
        )}
      </fieldset>

      <label className="flex items-center justify-between gap-3 text-xs font-bold uppercase text-muted" title="Your transaction reverts if it's still pending after this long.">
        Deadline ⓘ
        <span className="flex items-center gap-2 text-ink">
          <input
            type="number"
            min={1}
            max={180}
            value={deadlineMinutes}
            onChange={(e) => setSettings({ deadlineMinutes: Math.min(180, Math.max(1, Number(e.target.value) || 1)) })}
            className="w-16 border-2 border-line bg-surface px-2 py-1 text-sm font-bold"
          />
          minutes
        </span>
      </label>
    </Popover>
  );
}
