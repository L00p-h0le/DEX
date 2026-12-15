import { cx } from '../../utils/cx';

const PALETTE = ['#BD1F6E', '#7C3AED', '#D97706', '#0D9488', '#DB2777', '#4F46E5', '#059669'];

/** Known tokens keep a hue close to their brand; others derive one from the pink-friendly palette. */
const FIXED: Record<string, string> = { USDC: '#2775CA', WBTC: '#D97706', WETH: '#7C3AED' };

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
