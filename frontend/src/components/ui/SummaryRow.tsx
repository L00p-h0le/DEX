import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CaretDown, X } from '@phosphor-icons/react';
import { cx } from '../../utils/cx';

/*
 * Pieces for the compact, fixed-size form cards (swap, liquidity): one fixed-height summary row
 * whose details open as a panel over the card, so the card never changes size.
 */

const TONES = {
  default: 'border-line bg-surface-2/40',
  muted: 'border-line/70 bg-surface-2/25',
  warning: 'border-warning/40 bg-warning/10',
  danger: 'border-danger/40 bg-danger/10',
} as const;

/** A single 40px line: a summary on the left, usually a <DetailsToggle> on the right. */
export function SummaryRow({ tone = 'default', children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return <div className={cx('flex h-10 items-center justify-between gap-3 rounded-xl border px-3.5', TONES[tone])}>{children}</div>;
}

/** The summary row's "Show details" button: optional extra content, then a caret. */
export function DetailsToggle({ open, onToggle, children }: { open: boolean; onToggle: () => void; children?: ReactNode }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className="flex shrink-0 items-center gap-2 text-xs font-medium whitespace-nowrap cursor-pointer text-muted hover:text-ink transition-colors"
    >
      {children}
      <motion.span aria-hidden animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }} className="inline-flex">
        <CaretDown size={14} weight="bold" />
      </motion.span>
      <span className="sr-only">{open ? 'Hide' : 'Show'} details</span>
    </button>
  );
}

/**
 * Covers the card's inner panel (its nearest positioned ancestor) with a titled, scrolling panel.
 * Escape or the close button dismisses it.
 */
export function OverlayPanel({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.section
          aria-label={title}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.18, ease: [0.32, 0.72, 0, 1] }}
          onKeyDown={(e) => e.key === 'Escape' && onClose()}
          className="absolute inset-0 z-20 flex flex-col rounded-[16px] bg-surface"
        >
          <div className="flex items-center justify-between px-4 pt-3.5 pb-1">
            <h2 className="m-0 text-sm font-semibold text-ink">{title}</h2>
            <button
              type="button"
              autoFocus
              aria-label="Close details"
              onClick={onClose}
              className="size-8 rounded-lg grid place-items-center text-muted hover:text-ink hover:bg-surface-2 transition-colors cursor-pointer"
            >
              <X size={16} weight="bold" aria-hidden />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">{children}</div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}

/**
 * Class for a button that shows its step ("1/2") from `data-step`. It is CSS generated content,
 * so the button's text stays just its label.
 */
export const STEP_BADGE =
  'after:ml-1 after:rounded-full after:bg-black/15 after:px-2 after:py-0.5 after:font-mono after:text-[11px] after:leading-none after:content-[attr(data-step)]';
