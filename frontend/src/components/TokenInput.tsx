import { Card } from './Card';
import { AddressInput } from './AddressInput';
import { formatAmount, sanitizeAmountInput } from '../utils/format';

interface TokenInputProps {
  label: string;
  amount: string;
  onAmountChange?: (val: string) => void;
  address: string;
  onAddressChange: (val: string) => void;
  /** true for computed outputs */
  readOnly?: boolean;
  balance?: bigint;
  decimals?: number;
  symbol?: string;
  onMax?: () => void;
}

export function TokenInput({
  label,
  amount,
  onAmountChange,
  address,
  onAddressChange,
  readOnly = false,
  balance,
  decimals,
  symbol,
  onMax,
}: TokenInputProps) {
  return (
    <Card className="flex flex-col gap-2 mb-4 bg-[#f3f3f3]">
      <div className="flex justify-between items-center">
        <span className="text-sm font-bold uppercase tracking-widest text-gray-500">{label}</span>
        {balance !== undefined && decimals !== undefined && (
          <span className="text-xs font-bold text-gray-500 uppercase flex items-center gap-2">
            Bal: {formatAmount(balance, decimals)} {symbol}
            {onMax && balance > 0n && (
              <button type="button" onClick={onMax} className="px-1 border-2 border-black bg-neo-primary text-black">
                MAX
              </button>
            )}
          </span>
        )}
      </div>
      <div className="flex gap-4 items-center">
        <input
          type="text"
          inputMode="decimal"
          aria-label={`${label} amount`}
          placeholder="0.0"
          value={amount}
          readOnly={readOnly}
          onChange={(e) => {
            const val = sanitizeAmountInput(e.target.value);
            if (val !== null) onAmountChange?.(val);
          }}
          className={`neo-input flex-1 min-w-0 text-2xl font-bold ${readOnly ? 'bg-gray-50' : 'bg-white'}`}
        />
        <div className="flex-1 min-w-0">
          <AddressInput value={address} onChange={onAddressChange} label={label} />
        </div>
      </div>
    </Card>
  );
}
