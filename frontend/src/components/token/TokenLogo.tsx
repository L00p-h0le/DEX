import { cx } from '../../utils/cx';

const PALETTE = ['#ff90e8', '#7df9ff', '#ffb347', '#e2ff3b', '#c4b5fd', '#86efac', '#fda4af'];

/** Known tokens get fixed brand-neutral colors; others derive one from their address. */
const FIXED: Record<string, string> = { USDC: '#7df9ff', WBTC: '#ffb347', WETH: '#c4b5fd' };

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
        'inline-grid place-items-center shrink-0 overflow-hidden rounded-full border-2 border-line text-[#141414] font-display font-black leading-none tracking-tighter',
        size === 'sm' && 'size-5 text-[6px]',
        size === 'md' && 'size-7 text-[8px]',
        size === 'lg' && 'size-10 text-[11px]',
      )}
    >
      {symbol.slice(0, size === 'lg' ? 4 : 3)}
    </span>
  );
}
