import { cx } from '../../utils/cx';

const PALETTE = ['#2563EB', '#0D9488', '#4F46E5', '#D97706', '#059669', '#0284C7', '#7C3AED'];

/** Known tokens get fixed curated fintech hues; others derive one from their address. */
const FIXED: Record<string, string> = { USDC: '#2563EB', WBTC: '#D97706', WETH: '#4F46E5' };

function colorFor(symbol: string, address: string) {
  if (FIXED[symbol]) return FIXED[symbol];
  const n = parseInt(address.slice(2, 8), 16) || 0;
  return PALETTE[n % PALETTE.length];
}

/** Generated badge-style token logo (no third-party image hosting). */
export function TokenLogo({ symbol, address, size = 'md' }: { symbol: string; address: string; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span
      aria-hidden
      style={{ backgroundColor: colorFor(symbol, address) }}
      className={cx(
        'inline-grid place-items-center shrink-0 overflow-hidden rounded-full ring-1 ring-inset ring-black/10 dark:ring-white/15 text-white font-display font-bold leading-none tracking-tight',
        size === 'sm' && 'size-5 text-[6px]',
        size === 'md' && 'size-7 text-[8px]',
        size === 'lg' && 'size-10 text-[11px]',
      )}
    >
      {symbol.slice(0, size === 'lg' ? 4 : 3)}
    </span>
  );
}
