import type { ReactNode } from 'react';

/** Consistent page title block: eyebrow, title, one-line description, optional actions. */
export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
      <div>
        {eyebrow && <p className="m-0 mb-1.5 text-xs font-semibold uppercase tracking-wider text-primary">{eyebrow}</p>}
        <h1 className="m-0 text-3xl sm:text-4xl font-bold tracking-tight text-ink">{title}</h1>
        {description && <p className="m-0 mt-2 max-w-[65ch] text-sm sm:text-base text-muted leading-relaxed">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2.5">{actions}</div>}
    </div>
  );
}
