import { useState } from 'react';
import type { Address } from 'viem';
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
          'shrink-0 flex items-center gap-2 pl-2 pr-3 py-2 neo-border shadow-neo-sm neo-press font-bold',
          token ? 'bg-surface' : 'bg-primary text-on-accent',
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
        <span aria-hidden>▾</span>
      </button>
      <TokenSelectModal open={open} onClose={() => setOpen(false)} onSelect={onChange} otherSelected={otherToken} />
    </>
  );
}
