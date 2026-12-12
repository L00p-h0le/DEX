import { useState } from 'react';
import { GearSix, Info } from '@phosphor-icons/react';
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
    <Popover label="Transaction settings" trigger={<GearSix size={18} weight="regular" aria-hidden />}>
      <h3 className="text-sm font-semibold text-ink m-0 mb-3">Settings</h3>

      <fieldset className="border-0 p-0 m-0 mb-4">
        <legend
          className="flex items-center gap-1 text-xs font-medium text-muted mb-2"
          title="Your transaction reverts if the price moves against you by more than this."
        >
          <span>Slippage tolerance</span>
          <Info size={13} aria-hidden className="text-muted/80" />
        </legend>
        <div className="flex gap-1.5">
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
                'flex-1 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer',
                slippageBps === bps
                  ? 'bg-primary text-on-accent border-primary'
                  : 'bg-surface-2/60 border-line text-ink hover:bg-surface-2',
              )}
            >
              {bps / 100}%
            </button>
          ))}
          <label
            className={cx(
              'flex-1 flex items-center rounded-lg border px-2 transition-colors',
              !isPreset ? 'border-primary bg-primary-soft text-primary' : 'border-line bg-surface-2/60 text-ink',
            )}
          >
            <span className="sr-only">Custom slippage percent</span>
            <input
              inputMode="decimal"
              placeholder="0.00"
              value={custom}
              onChange={(e) => onCustom(e.target.value)}
              className="w-full bg-transparent text-xs font-mono font-semibold focus:outline-none placeholder:text-muted/60"
            />
            <span className="text-xs font-semibold">%</span>
          </label>
        </div>
        {warning && (
          <p role="status" className={cx('text-xs font-medium mt-2 mb-0', warning.tone === 'danger' ? 'text-danger' : 'text-warning')}>
            {warning.text}
          </p>
        )}
      </fieldset>

      <label
        className="flex items-center justify-between gap-3 text-xs font-medium text-muted"
        title="Your transaction reverts if it's still pending after this long."
      >
        <span className="inline-flex items-center gap-1">
          Deadline
          <Info size={13} aria-hidden className="text-muted/80" />
        </span>
        <span className="flex items-center gap-2 text-ink">
          <input
            type="number"
            min={1}
            max={180}
            value={deadlineMinutes}
            onChange={(e) => setSettings({ deadlineMinutes: Math.min(180, Math.max(1, Number(e.target.value) || 1)) })}
            className="w-16 rounded-lg border border-line bg-surface-2/60 px-2.5 py-1 text-xs font-mono font-semibold text-ink focus:outline-none focus:border-primary"
          />
          <span className="text-xs text-muted">minutes</span>
        </span>
      </label>
    </Popover>
  );
}
