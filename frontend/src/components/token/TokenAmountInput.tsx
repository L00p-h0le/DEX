import { formatUnits, type Address } from 'viem';
import { TokenPicker } from './TokenPicker';
import { Skeleton } from '../ui/misc';
import type { Token } from '../../config/deployments';
import { formatAmount, sanitizeAmountInput } from '../../utils/format';
import { cx } from '../../utils/cx';

interface Props {
  label: string;
  amount: string;
  onAmountChange?: (val: string) => void;
  token?: Token;
  onTokenChange: (address: Address) => void;
  otherToken?: string;
  balance?: bigint;
  /** computed output: read-only amount */
  readOnly?: boolean;
  loading?: boolean;
  /** show 50% / MAX shortcuts */
  showShortcuts?: boolean;
}

/** Amount field + token picker, the building block of swap and liquidity forms. */
export function TokenAmountInput({
  label,
  amount,
  onAmountChange,
  token,
  onTokenChange,
  otherToken,
  balance,
  readOnly = false,
  loading = false,
  showShortcuts = true,
}: Props) {
  const inputId = `amount-${label.replace(/\s+/g, '-').toLowerCase()}`;

  const fill = (fraction: bigint) => {
    if (!token || balance === undefined) return;
    onAmountChange?.(formatUnits((balance * fraction) / 100n, token.decimals));
  };

  return (
    <div className={cx('neo-border p-4', readOnly ? 'bg-surface-2' : 'bg-surface')}>
      <div className="flex justify-between items-center mb-2 text-xs font-bold uppercase text-muted">
        <label htmlFor={inputId}>{label}</label>
        {token && balance !== undefined && (
          <span className="flex items-center gap-2">
            <button
              type="button"
              disabled={readOnly}
              onClick={() => fill(100n)}
              className="normal-case font-mono tabular hover:text-ink disabled:hover:text-muted"
              title={readOnly ? undefined : 'Use full balance'}
            >
              Balance: {formatAmount(balance, token.decimals)}
            </button>
            {showShortcuts && !readOnly && balance > 0n && (
              <>
                <button type="button" onClick={() => fill(50n)} className="px-1.5 border-2 border-line bg-surface-2 text-ink hover:bg-primary hover:text-on-accent">
                  50%
                </button>
                <button type="button" onClick={() => fill(100n)} className="px-1.5 border-2 border-line bg-primary text-on-accent">
                  Max
                </button>
              </>
            )}
          </span>
        )}
      </div>

      <div className="flex items-center gap-3">
        {loading ? (
          <Skeleton className="h-10 flex-1" />
        ) : (
          <input
            id={inputId}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
            value={amount}
            readOnly={readOnly}
            onChange={(e) => {
              const v = sanitizeAmountInput(e.target.value);
              if (v !== null) onAmountChange?.(v);
            }}
            className={cx(
              'flex-1 min-w-0 bg-transparent font-display font-extrabold tabular',
              amount.length > 12 ? 'text-lg sm:text-2xl' : amount.length > 7 ? 'text-xl sm:text-3xl' : 'text-3xl',
              ' focus:outline-none placeholder:text-muted/50',
            )}
          />
        )}

        <TokenPicker token={token} onChange={onTokenChange} otherToken={otherToken} />
      </div>

    </div>
  );
}
