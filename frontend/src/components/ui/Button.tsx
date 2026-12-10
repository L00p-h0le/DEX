import type { ButtonHTMLAttributes } from 'react';
import { cx } from '../../utils/cx';
import { Spinner } from './Spinner';

type Variant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
type Size = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
  loading?: boolean;
}

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-primary text-on-accent neo-border shadow-neo neo-press',
  secondary: 'bg-surface-2 text-muted neo-border',
  outline: 'bg-surface text-ink neo-border shadow-neo neo-press',
  danger: 'bg-danger text-white neo-border shadow-neo neo-press',
  ghost: 'bg-transparent text-ink hover:bg-surface-2 border-2 border-transparent',
};

const SIZES: Record<Size, string> = {
  sm: 'px-3 py-1 text-sm',
  md: 'px-5 py-2.5 text-base',
  lg: 'px-6 py-4 text-lg',
};

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  loading = false,
  disabled,
  className,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        'inline-flex items-center justify-center gap-2 font-display font-bold uppercase tracking-wide cursor-pointer select-none',
        'disabled:cursor-not-allowed disabled:opacity-60',
        VARIANTS[variant],
        SIZES[size],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}
