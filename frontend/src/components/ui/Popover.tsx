import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { cx } from '../../utils/cx';

interface PopoverProps {
  /** accessible label of the trigger button */
  label: string;
  trigger: ReactNode;
  children: ReactNode;
  align?: 'left' | 'right';
  className?: string;
}

/** Click-to-open panel; closes on outside click and Escape. */
export function Popover({ label, trigger, children, align = 'right', className }: PopoverProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className={cx(
          'size-9 rounded-xl grid place-items-center border border-line bg-surface text-muted hover:text-ink hover:bg-surface-2 hover:border-line-strong transition-colors cursor-pointer',
          open && 'bg-primary-soft border-primary/40 text-primary hover:bg-primary-soft hover:text-primary',
        )}
      >
        {trigger}
      </button>
      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label={label}
          className={cx(
            'absolute top-full mt-2 z-30 w-[min(88vw,20rem)] rounded-2xl bg-surface border border-line shadow-elevated p-4',
            align === 'right' ? 'right-0' : 'left-0',
            className,
          )}
        >
          {children}
        </div>
      )}
    </div>
  );
}
