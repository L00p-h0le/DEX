import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from '@phosphor-icons/react';
import { cx } from '../../utils/cx';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  className?: string;
}

/**
 * Accessible modal built on the native <dialog> element: focus trapping, Escape to close,
 * top-layer rendering and inert background come from the browser.
 */
export function Modal({ open, onClose, title, children, className }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // click on the backdrop (the dialog element itself, outside the content box) closes
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={cx(
        'app-dialog bg-surface text-ink border border-line rounded-2xl shadow-elevated p-0 m-auto w-[min(92vw,28rem)] max-h-[85vh]',
        className,
      )}
    >
      {open && (
        <div className="flex flex-col max-h-[85vh]">
          <header className="flex items-center justify-between px-5 py-4 border-b border-line">
            <h2 id={titleId} className="text-lg font-semibold tracking-tight m-0">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="size-8 rounded-lg grid place-items-center text-muted hover:text-ink hover:bg-surface-2 transition-colors cursor-pointer"
            >
              <X size={18} weight="bold" aria-hidden />
            </button>
          </header>
          <div className="overflow-y-auto">{children}</div>
        </div>
      )}
    </dialog>
  );
}
