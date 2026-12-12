import type { HTMLAttributes } from 'react';
import { cx } from '../../utils/cx';

export type CardVariant = 'default' | 'bezel' | 'subtle';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  padded?: boolean;
  innerClassName?: string;
}

export function Card({ variant = 'default', padded = true, innerClassName, className, children, ...props }: CardProps) {
  if (variant === 'bezel') {
    return (
      <div
        className={cx('rounded-[22px] bg-surface-2/80 border border-line p-1.5 shadow-elevated', className)}
        {...props}
      >
        <div
          className={cx(
            'rounded-[16px] bg-surface border border-line/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]',
            padded && 'p-5 sm:p-6',
            innerClassName,
          )}
        >
          {children}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cx(
        'rounded-2xl border border-line',
        variant === 'default' && 'bg-surface shadow-card',
        variant === 'subtle' && 'bg-surface-2/60',
        padded && 'p-5 sm:p-6',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
