import { useId, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Check, Info } from '@phosphor-icons/react';
import { cx } from '../../utils/cx';

type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'accent';

const TONES: Record<Tone, string> = {
  neutral: 'bg-surface-2 text-muted border-line',
  success: 'bg-success/12 text-success border-success/20',
  warning: 'bg-warning/12 text-warning border-warning/20',
  danger: 'bg-danger/12 text-danger border-danger/20',
  accent: 'bg-primary-soft text-primary border-primary/20',
};

export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border', TONES[tone], className)}>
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
        'relative inline-block overflow-hidden rounded-lg bg-surface-2 align-middle',
        'after:absolute after:inset-0 after:-translate-x-full after:bg-gradient-to-r after:from-transparent after:via-white/35 dark:after:via-white/10 after:to-transparent after:animate-[shimmer_1.4s_infinite]',
        className ?? 'h-4 w-16',
      )}
    />
  );
}

/** Label/value row used in detail panels. */
export function Row({ label, children, hint }: { label: ReactNode; children: ReactNode; hint?: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-1.5 text-sm">
      <dt className="inline-flex items-center gap-1 font-medium text-muted" title={hint}>
        <span>{label}</span>
        {hint && <Info size={14} aria-hidden className="text-muted/75 cursor-help shrink-0" />}
      </dt>
      <dd className="m-0 font-mono tabular text-right text-ink font-medium">{children}</dd>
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
  const pillId = useId();
  return (
    <div role="tablist" aria-label={label} className="inline-flex rounded-xl bg-surface-2 p-1 border border-line">
      {segments.map((s) => {
        const active = value === s.value;
        return (
          <button
            key={s.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(s.value)}
            className={cx(
              'relative px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap',
              active ? 'text-ink font-semibold' : 'text-muted hover:text-ink',
            )}
          >
            {active && (
              <motion.span
                layoutId={pillId}
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                className="absolute inset-0 rounded-lg bg-surface shadow-soft border border-line/70"
              />
            )}
            <span className="relative z-10">{s.label}</span>
          </button>
        );
      })}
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
    <ol className="flex items-center gap-2 mb-3 text-xs font-medium" aria-label="Transaction steps">
      {steps.map((s, i) => (
        <li key={s.label} className="flex items-center gap-2 min-w-0">
          <span
            className={cx(
              'size-6 rounded-full shrink-0 grid place-items-center border text-[11px] font-semibold',
              s.state === 'done' && 'bg-success text-white border-success',
              s.state === 'active' && 'bg-primary text-on-accent border-primary',
              s.state === 'todo' && 'bg-surface-2 text-muted border-line',
            )}
            aria-hidden
          >
            {s.state === 'done' ? <Check size={12} weight="bold" /> : i + 1}
          </span>
          <span className={cx('truncate', s.state === 'todo' ? 'text-muted' : 'text-ink font-semibold')}>
            {s.label}
            <span className="sr-only"> ({s.state})</span>
          </span>
          {i < steps.length - 1 && <span aria-hidden className="w-6 h-px bg-line shrink-0" />}
        </li>
      ))}
    </ol>
  );
}

/** Headline number tile. Pass value undefined while loading. */
export function Stat({ label, value, hint }: { label: string; value?: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface shadow-card px-5 py-4">
      <p className="m-0 text-xs font-medium text-muted">{label}</p>
      {value === undefined ? (
        <Skeleton className="h-8 w-24 mt-1.5" />
      ) : (
        <p className="m-0 mt-1 font-display font-bold text-2xl tracking-tight tabular text-ink">{value}</p>
      )}
      {hint && <p className="m-0 mt-0.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}
