import { cx } from '../../utils/cx';

export type Variant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
export type Size = 'sm' | 'md' | 'lg';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-primary text-on-accent hover:bg-primary-hover shadow-soft border border-transparent',
  secondary: 'bg-surface-2 text-muted border border-line',
  outline: 'bg-surface text-ink border border-line hover:border-line-strong hover:bg-surface-2/60 shadow-soft',
  danger: 'bg-danger text-white hover:opacity-90 shadow-soft border border-transparent',
  ghost: 'bg-transparent text-muted hover:text-ink hover:bg-surface-2 border border-transparent',
};

const SIZES: Record<Size, string> = {
  sm: 'px-3 py-1.5 text-xs rounded-lg',
  md: 'px-4 py-2.5 text-sm rounded-xl',
  lg: 'px-5 py-3.5 text-base rounded-xl',
};

/** Shared by <Button> and <ButtonLink> so links that act as buttons look identical. */
export function buttonClasses(variant: Variant = 'primary', size: Size = 'md', fullWidth = false, className?: string) {
  return cx(
    'inline-flex items-center justify-center gap-2 font-display font-semibold tracking-tight cursor-pointer select-none no-underline whitespace-nowrap',
    'transition-all duration-200 ease-[cubic-bezier(0.32,0.72,0,1)]',
    'active:scale-[0.98] disabled:active:scale-100 disabled:cursor-not-allowed disabled:opacity-50',
    VARIANTS[variant],
    SIZES[size],
    fullWidth && 'w-full',
    className,
  );
}
