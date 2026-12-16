import { useState, type ReactNode } from 'react';
import { ArrowCounterClockwise, Check, Copy } from '@phosphor-icons/react';
import { cx } from '../../../utils/cx';

/** Shared building blocks of the owner's settings panels (Tuners.tsx). */

export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="m-0 mb-4 p-0 border-0">
      <legend className="p-0 mb-2 text-[11px] font-semibold tracking-[0.14em] uppercase text-primary">{title}</legend>
      {children}
    </fieldset>
  );
}

export function Slider({ label, value, range, onChange }: { label: string; value: number; range: { min: number; max: number; step: number }; onChange: (v: number) => void }) {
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

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between mb-2 text-xs cursor-pointer">
      <span className="text-muted">{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-[var(--primary)] w-4 h-4" />
    </label>
  );
}

/** A row of mutually exclusive buttons. */
export function Segmented<T extends string>({ label, value, options, onChange }: { label?: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <div className="flex items-center justify-between gap-2 mb-2 text-xs">
      {label && <span className="text-muted">{label}</span>}
      <div className={cx('flex gap-1', !label && 'w-full')}>
        {options.map(([id, text]) => (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-pressed={value === id}
            className={cx(
              'rounded-md border px-2 py-1 cursor-pointer',
              !label && 'flex-1',
              value === id ? 'border-primary bg-primary-soft text-primary font-semibold' : 'border-line bg-surface text-ink',
            )}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

/** "Copy settings" (the JSON to bake in as defaults) and "Reset". */
export function CopyReset({ json, changed, onReset }: { json: string; changed: boolean; onReset: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(json);
    } catch {
      window.prompt('Copy these settings:', json);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };
  return (
    <div className="flex gap-2 mb-4">
      <button type="button" onClick={copy} className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary text-on-accent font-semibold px-3 py-2 border-0 cursor-pointer hover:bg-primary-hover">
        {copied ? <Check size={15} weight="bold" /> : <Copy size={15} />}
        {copied ? 'Copied' : 'Copy settings'}
      </button>
      <button type="button" onClick={onReset} disabled={!changed} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-ink cursor-pointer disabled:opacity-40 disabled:cursor-default">
        <ArrowCounterClockwise size={15} />
        Reset
      </button>
    </div>
  );
}
