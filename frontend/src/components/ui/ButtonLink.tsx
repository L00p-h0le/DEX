import { Link, type LinkProps } from 'react-router';
import { buttonClasses, type Size, type Variant } from './buttonStyles';

/** A router link styled as a button (navigation, not an action). */
export function ButtonLink({
  variant = 'outline',
  size = 'md',
  fullWidth = false,
  className,
  ...props
}: LinkProps & { variant?: Variant; size?: Size; fullWidth?: boolean }) {
  return <Link className={buttonClasses(variant, size, fullWidth, className)} {...props} />;
}
