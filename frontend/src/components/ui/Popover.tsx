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
          'size-10 grid place-items-center neo-border bg-surface hover:bg-surface-2 transition-colors',
          open && 'bg-primary text-on-accent hover:bg-primary',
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
            'absolute top-full mt-2 z-30 w-[min(88vw,20rem)] bg-surface neo-border shadow-neo-lg p-4',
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
