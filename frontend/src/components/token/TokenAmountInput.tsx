import type { ReactNode } from 'react';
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
  /** tighter padding and a fixed height, for the swap card */
  compact?: boolean;
  /** shown after the label, e.g. the route's hop tokens */
  labelExtra?: ReactNode;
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
  compact = false,
  labelExtra,
}: Props) {
  const inputId = `amount-${label.replace(/\s+/g, '-').toLowerCase()}`;

  const fill = (fraction: bigint) => {
    if (!token || balance === undefined) return;
    onAmountChange?.(formatUnits((balance * fraction) / 100n, token.decimals));
  };

  return (
    <div
      className={cx(
        'rounded-xl border border-line transition-colors',
        compact ? 'px-3.5 py-3' : 'p-4',
        readOnly ? 'bg-surface-2/40' : 'bg-surface-2/65 focus-within:border-primary focus-within:bg-surface',
      )}
    >
      <div className={cx('flex justify-between items-center gap-3 text-xs font-medium text-muted', compact ? 'h-6 mb-1' : 'mb-2')}>
        <span className="flex min-w-0 shrink-0 items-center gap-2">
          <label htmlFor={inputId} className="whitespace-nowrap">
            {label}
          </label>
          {labelExtra}
        </span>
        {token && balance !== undefined && (
          <span className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              disabled={readOnly}
              onClick={() => fill(100n)}
              className="min-w-0 truncate font-mono tabular hover:text-ink disabled:hover:text-muted transition-colors cursor-pointer disabled:cursor-default"
              title={readOnly ? undefined : 'Use full balance'}
            >
              Balance: {formatAmount(balance, token.decimals)}
            </button>
            {showShortcuts && !readOnly && balance > 0n && (
              <>
                <button
                  type="button"
                  onClick={() => fill(50n)}
                  className="px-2 py-0.5 rounded-md border border-line bg-surface text-ink hover:border-primary/40 hover:text-primary transition-colors cursor-pointer"
                >
                  50%
                </button>
                <button
                  type="button"
                  onClick={() => fill(100n)}
                  className="px-2 py-0.5 rounded-md bg-primary-soft text-primary hover:bg-primary hover:text-on-accent font-semibold transition-colors cursor-pointer"
                >
                  Max
                </button>
              </>
            )}
          </span>
        )}
      </div>

      <div className={cx('flex items-center gap-3', compact && 'h-11')}>
        {loading ? (
          <Skeleton className={cx('flex-1', compact ? 'h-9' : 'h-10')} />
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
              'flex-1 min-w-0 bg-transparent font-display font-bold tracking-tight tabular text-ink',
              compact
                ? amount.length > 12 ? 'text-lg' : amount.length > 8 ? 'text-xl' : 'text-[1.75rem]'
                : amount.length > 12 ? 'text-lg sm:text-2xl' : amount.length > 7 ? 'text-xl sm:text-3xl' : 'text-3xl',
              'focus:outline-none placeholder:text-muted/40',
            )}
          />
        )}

        <TokenPicker token={token} onChange={onTokenChange} otherToken={otherToken} />
      </div>
    </div>
  );
}
