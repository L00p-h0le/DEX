import { useMemo, useState } from 'react';
import { erc20Abi, isAddress, type Address } from 'viem';
import { useConnection, useReadContracts } from 'wagmi';
import { MagnifyingGlass } from '@phosphor-icons/react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Badge } from '../ui/misc';
import { TokenLogo } from './TokenLogo';
import { importToken, useTokenList, type ListedToken } from '../../hooks/useTokenList';
import { useToken } from '../../hooks/useToken';
import { formatAmount, shortAddress } from '../../utils/format';
import { cx } from '../../utils/cx';

interface Props {
  open: boolean;
  onClose: () => void;
  onSelect: (address: Address) => void;
  /** token selected on the other side (shown disabled) */
  otherSelected?: string;
}

export function TokenSelectModal({ open, onClose, onSelect, otherSelected }: Props) {
  const [query, setQuery] = useState('');
  const { address: account } = useConnection();
  const { chainId, tokens } = useTokenList();

  const q = query.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      tokens.filter(
        (t) => !q || t.symbol.toLowerCase().includes(q) || t.name.toLowerCase().includes(q) || t.address.toLowerCase() === q,
      ),
    [tokens, q],
  );

  // Balances for every listed token in one multicall
  const { data: balances } = useReadContracts({
    allowFailure: true,
    contracts: account ? tokens.map((t) => ({ address: t.address, abi: erc20Abi, functionName: 'balanceOf' as const, args: [account] as const })) : [],
    query: { enabled: open && !!account },
  });
  const balanceOf = (t: ListedToken) => {
    const i = tokens.indexOf(t);
    const r = balances?.[i];
    return r && r.status === 'success' ? (r.result as bigint) : undefined;
  };

  // Paste an unknown address -> read it on-chain and offer to import it
  const pasted = isAddress(query.trim()) && filtered.length === 0 ? query.trim() : undefined;
  const { token: candidate, isLoading: candidateLoading, isError: candidateError } = useToken(pasted);

  const choose = (address: Address) => {
    onSelect(address);
    setQuery('');
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Select a token">
      <div className="p-4 border-b border-line">
        <div className="relative flex items-center rounded-xl border border-line bg-surface-2 focus-within:border-primary focus-within:bg-surface transition-colors">
          <MagnifyingGlass size={16} aria-hidden className="ml-3.5 text-muted shrink-0" />
          <input
            autoFocus
            type="text"
            aria-label="Search tokens by name, symbol or address"
            placeholder="Search name or paste address"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-transparent px-3 py-2.5 font-mono text-sm text-ink focus:outline-none placeholder:text-muted/60"
          />
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          {tokens
            .filter((t) => !t.imported)
            .map((t) => (
              <button
                key={t.address}
                type="button"
                disabled={t.address.toLowerCase() === otherSelected?.toLowerCase()}
                onClick={() => choose(t.address)}
                className="flex items-center gap-1.5 pl-1.5 pr-3 py-1 rounded-full border border-line bg-surface hover:border-primary/40 hover:bg-primary-soft text-xs font-semibold text-ink transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <TokenLogo symbol={t.symbol} address={t.address} size="sm" />
                {t.symbol}
              </button>
            ))}
        </div>
      </div>

      <ul className="m-0 p-2 list-none divide-y divide-line/40" aria-label="Tokens">
        {filtered.map((t) => {
          const isOther = t.address.toLowerCase() === otherSelected?.toLowerCase();
          const bal = balanceOf(t);
          return (
            <li key={t.address}>
              <button
                type="button"
                disabled={isOther}
                onClick={() => choose(t.address)}
                className={cx(
                  'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer hover:bg-surface-2',
                  isOther && 'opacity-40 cursor-not-allowed hover:bg-transparent',
                )}
              >
                <TokenLogo symbol={t.symbol} address={t.address} />
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-2 font-semibold text-sm text-ink">
                    {t.symbol}
                    {t.imported && <Badge tone="warning">Imported</Badge>}
                  </span>
                  <span className="block text-xs text-muted truncate">{t.name}</span>
                </span>
                {account && <span className="font-mono tabular text-sm text-ink">{formatAmount(bal, t.decimals)}</span>}
              </button>
            </li>
          );
        })}
      </ul>

      {pasted && (
        <div className="p-4">
          {candidateLoading && <p className="text-sm font-medium text-muted m-0">Reading token…</p>}
          {candidateError && <p className="text-sm font-medium text-danger m-0">That address is not an ERC-20 token on chain {chainId}.</p>}
          {candidate && (
            <div className="rounded-xl border border-danger/30 bg-danger/10 p-4">
              <div className="flex items-center gap-3 mb-3">
                <TokenLogo symbol={candidate.symbol} address={candidate.address} />
                <div>
                  <div className="font-semibold text-ink">
                    {candidate.symbol} <span className="text-muted font-normal">· {candidate.name}</span>
                  </div>
                  <div className="text-xs font-mono text-muted">{shortAddress(candidate.address)}</div>
                </div>
              </div>
              <p className="text-sm text-ink mb-3">
                <Badge tone="danger">Unverified</Badge> This token isn&apos;t on the UNIDEX list. Anyone can create a token with any name,
                including copies of real ones. Make sure this is the token you mean.
              </p>
              <Button
                fullWidth
                variant="danger"
                onClick={() => {
                  importToken(chainId, candidate);
                  choose(candidate.address);
                }}
              >
                I understand, import
              </Button>
            </div>
          )}
        </div>
      )}

      {!pasted && filtered.length === 0 && <p className="p-5 text-sm text-muted font-medium m-0">No tokens match. Paste an address to import one.</p>}
    </Modal>
  );
}
