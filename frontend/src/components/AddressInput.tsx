import { useState } from 'react';
import { isAddress } from 'viem';
import { useDeployment } from '../hooks/useDeployment';
import { useToken } from '../hooks/useToken';
import { shortAddress } from '../utils/format';

interface AddressInputProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  disabled?: boolean;
  label?: string;
}

/**
 * Token picker: quick-select chips for known tokens, or paste any ERC-20 address.
 * (Replaced by a full token-selector modal in Week 2.)
 */
export function AddressInput({ value, onChange, placeholder = 'Token address (0x…)', disabled = false, label }: AddressInputProps) {
  const [editing, setEditing] = useState(false);
  const { deployment } = useDeployment();
  const { token, isLoading, isError } = useToken(value);
  const tokens = deployment?.tokens ?? [];

  const showChip = !editing && isAddress(value);

  return (
    <div className="relative w-full">
      {showChip ? (
        <button
          type="button"
          disabled={disabled}
          aria-label={label ? `${label}: change token` : 'Change token'}
          onClick={() => setEditing(true)}
          className="neo-input w-full text-sm font-bold bg-white flex justify-between items-center text-left disabled:opacity-50"
        >
          <span>{token ? token.symbol : isLoading ? 'Loading…' : isError ? 'Not an ERC-20' : shortAddress(value)}</span>
          <span className="text-xs font-mono text-gray-500">{shortAddress(value)}</span>
        </button>
      ) : (
        <input
          type="text"
          aria-label={label ?? 'Token address'}
          placeholder={placeholder}
          value={value}
          autoFocus={editing}
          onChange={(e) => onChange(e.target.value.trim())}
          onFocus={() => setEditing(true)}
          onBlur={() => setTimeout(() => setEditing(false), 150)}
          disabled={disabled}
          className="neo-input w-full text-sm font-bold bg-white disabled:opacity-50"
        />
      )}
      {editing && !disabled && tokens.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white border-2 border-black z-20 flex flex-wrap gap-2 p-2 neo-shadow">
          {tokens.map((t) => (
            <button
              key={t.address}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange(t.address);
                setEditing(false);
              }}
              className="text-xs font-bold px-2 py-1 bg-gray-100 hover:bg-neo-primary border-2 border-black transition-colors"
            >
              {t.symbol}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
