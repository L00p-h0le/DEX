import type { HTMLAttributes } from 'react';
import { cx } from '../../utils/cx';

export type Accent = 'none' | 'pink' | 'cyan' | 'orange' | 'primary' | 'violet';

const ACCENT_BAR: Record<Accent, string> = {
  none: '',
  pink: 'before:bg-pink',
  cyan: 'before:bg-cyan',
  orange: 'before:bg-orange',
  primary: 'before:bg-primary',
  violet: 'before:bg-violet',
};

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** colored strip along the top edge — one accent per page */
  accent?: Accent;
  elevation?: 'flat' | 'raised' | 'lifted';
  padded?: boolean;
}

export function Card({ accent = 'none', elevation = 'raised', padded = true, className, children, ...props }: CardProps) {
  return (
    <div
      className={cx(
        'relative bg-surface neo-border',
        elevation === 'raised' && 'shadow-neo',
        elevation === 'lifted' && 'shadow-neo-lg',
        accent !== 'none' && 'pt-3 before:absolute before:inset-x-0 before:top-0 before:h-3 before:border-b-[3px] before:border-line',
        ACCENT_BAR[accent],
        padded && 'p-4 sm:p-6',
        accent !== 'none' && padded && 'pt-7 sm:pt-9',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
