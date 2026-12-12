import { useState } from 'react';
import type { Address } from 'viem';
import { CaretDown } from '@phosphor-icons/react';
import type { Token } from '../../config/deployments';
import { TokenSelectModal } from './TokenSelectModal';
import { TokenLogo } from './TokenLogo';
import { cx } from '../../utils/cx';

/** Token button that opens the selector modal. */
export function TokenPicker({
  token,
  onChange,
  otherToken,
  label = 'Select token',
}: {
  token?: Token;
  onChange: (address: Address) => void;
  otherToken?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={token ? `${label}: ${token.symbol}` : label}
        className={cx(
          'shrink-0 flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-full font-semibold text-sm shadow-soft transition-all duration-200 cursor-pointer active:scale-[0.98]',
          token
            ? 'bg-surface border border-line hover:border-line-strong text-ink'
            : 'bg-primary hover:bg-primary-hover text-on-accent border border-transparent',
        )}
      >
        {token ? (
          <>
            <TokenLogo symbol={token.symbol} address={token.address} />
            {token.symbol}
          </>
        ) : (
          <span className="pl-1">{label}</span>
        )}
        <CaretDown size={14} weight="bold" aria-hidden className={token ? 'text-muted' : 'text-on-accent/80'} />
      </button>
      <TokenSelectModal open={open} onClose={() => setOpen(false)} onSelect={onChange} otherSelected={otherToken} />
    </>
  );
}
