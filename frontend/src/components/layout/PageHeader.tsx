import type { ReactNode } from 'react';

/** Consistent page title block: eyebrow, title, one-line description, optional actions. */
export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div>
        {eyebrow && <p className="m-0 mb-1 text-xs font-bold uppercase tracking-widest text-muted">{eyebrow}</p>}
        <h1 className="m-0 text-4xl sm:text-5xl uppercase">{title}</h1>
        {description && <p className="m-0 mt-2 max-w-prose text-muted">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
