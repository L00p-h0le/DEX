import { cx } from '../../utils/cx';

export type Variant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
export type Size = 'sm' | 'md' | 'lg';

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

/** Shared by <Button> and <ButtonLink> so links that act as buttons look identical. */
export function buttonClasses(variant: Variant = 'primary', size: Size = 'md', fullWidth = false, className?: string) {
  return cx(
    'inline-flex items-center justify-center gap-2 font-display font-bold uppercase tracking-wide cursor-pointer select-none no-underline',
    'disabled:cursor-not-allowed disabled:opacity-60',
    VARIANTS[variant],
    SIZES[size],
    fullWidth && 'w-full',
    className,
  );
}
