import { cx } from '../../utils/cx';

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={cx('inline-block size-4 border-2 border-current border-r-transparent rounded-full animate-spin', className)}
    />
  );
}
