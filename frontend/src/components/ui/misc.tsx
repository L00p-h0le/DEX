import type { ReactNode } from 'react';
import { cx } from '../../utils/cx';

type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'accent';

const TONES: Record<Tone, string> = {
  neutral: 'bg-surface-2 text-ink',
  success: 'bg-success text-white',
  warning: 'bg-warning text-white',
  danger: 'bg-danger text-white',
  accent: 'bg-primary text-on-accent',
};

export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1 px-2 py-0.5 text-xs font-bold uppercase border-2 border-line', TONES[tone], className)}>
      {children}
    </span>
  );
}

/** Loading placeholder that keeps layout stable. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cx(
        'relative inline-block overflow-hidden bg-surface-2 border-2 border-line/20 align-middle',
        'after:absolute after:inset-0 after:-translate-x-full after:bg-gradient-to-r after:from-transparent after:via-white/40 after:to-transparent after:animate-[shimmer_1.2s_infinite]',
        className ?? 'h-4 w-16',
      )}
    />
  );
}

/** Label/value row used in detail panels. */
export function Row({ label, children, hint }: { label: ReactNode; children: ReactNode; hint?: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-1 text-sm">
      <dt className="font-bold uppercase text-muted" title={hint}>
        {label}
        {hint && <span aria-hidden className="ml-1 cursor-help">ⓘ</span>}
      </dt>
      <dd className="m-0 font-mono tabular text-right">{children}</dd>
    </div>
  );
}

interface Segment<T extends string> {
  value: T;
  label: ReactNode;
}

/** Tab-like segmented control. */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  segments,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  segments: readonly Segment<T>[];
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex neo-border bg-surface">
      {segments.map((s, i) => (
        <button
          key={s.value}
          type="button"
          role="tab"
          aria-selected={value === s.value}
          onClick={() => onChange(s.value)}
          className={cx(
            'px-4 py-1.5 text-sm font-bold uppercase transition-colors',
            i > 0 && 'border-l-[3px] border-line',
            value === s.value ? 'bg-ink text-bg' : 'hover:bg-surface-2',
          )}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}

export interface Step {
  label: string;
  state: 'done' | 'active' | 'todo';
}

/** Multi-transaction progress (e.g. 1. Approve → 2. Swap). */
export function Stepper({ steps }: { steps: Step[] }) {
  if (steps.length < 2) return null;
  return (
    <ol className="flex items-center gap-2 mb-3 text-xs font-bold uppercase" aria-label="Transaction steps">
      {steps.map((s, i) => (
        <li key={s.label} className="flex items-center gap-2 min-w-0">
          <span
            className={cx(
              'size-6 shrink-0 grid place-items-center border-2 border-line',
              s.state === 'done' && 'bg-success text-white',
              s.state === 'active' && 'bg-primary text-on-accent',
              s.state === 'todo' && 'bg-surface text-muted',
            )}
            aria-hidden
          >
            {s.state === 'done' ? '✓' : i + 1}
          </span>
          <span className={cx('truncate', s.state === 'todo' && 'text-muted')}>
            {s.label}
            <span className="sr-only"> ({s.state})</span>
          </span>
          {i < steps.length - 1 && <span aria-hidden className="w-6 h-[3px] bg-line shrink-0" />}
        </li>
      ))}
    </ol>
  );
}

/** Headline number tile. Pass value undefined while loading. */
export function Stat({ label, value, hint }: { label: string; value?: string; hint?: string }) {
  return (
    <div className="neo-border bg-surface shadow-neo-sm px-4 py-3">
      <p className="m-0 text-xs font-bold uppercase text-muted">{label}</p>
      {value === undefined ? (
        <Skeleton className="h-8 w-24 mt-1" />
      ) : (
        <p className="m-0 mt-1 font-display font-black text-2xl tabular">{value}</p>
      )}
      {hint && <p className="m-0 text-xs text-muted">{hint}</p>}
    </div>
  );
}
