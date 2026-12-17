import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, ArrowUpRight, ArrowsDownUp, CaretDown, CaretUp } from '@phosphor-icons/react';
import { Skeleton } from '../ui/misc';
import { usePoolStats } from '../../hooks/usePoolStats';
import { useVolume24h } from '../../hooks/useVolume24h';
import { indexerEnabled } from '../../hooks/useIndexer';
import { useTokenList } from '../../hooks/useTokenList';
import { formatUsd } from '../../utils/format';
import { modelFees, poolApr, SWAP_FEE_BPS } from '../../utils/feeModel';
import { cx } from '../../utils/cx';
import { SectionHeading } from './SectionHeading';
import { SAMPLE_POOLS } from './samplePools';

type SortKey = 'tvl' | 'volume' | 'apr';
interface Row {
  id: string;
  pair: string;
  /** the add-liquidity page for this pair */
  liquidity: string;
  tvl?: number;
  volume?: number;
  apr?: number;
}

const pct = (v: number | undefined, digits = 1) => (v === undefined || !Number.isFinite(v) ? '—' : `${(v * 100).toFixed(digits)}%`);
const FEE = `${(SWAP_FEE_BPS / 100).toFixed(2)}%`;

/**
 * "Liquidity Markets": every pool, live from the chain (TVL) and the indexer (24h volume, fee APR),
 * in a sortable table. Picking a row loads it into the fee-yield modeler beside it. With no pools on
 * the network (or no chain to read), it shows labelled sample pools instead (samplePools.ts).
 */
export function PoolsSection() {
  const { rows, isLoading, error } = usePoolStats();
  const volumes = useVolume24h(rows);
  const { toParam } = useTokenList();
  const sample = !isLoading && (!!error || rows.length === 0);
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'tvl', desc: true });
  const [picked, setPicked] = useState<string>();

  const table = useMemo<Row[]>(() => {
    const out: Row[] = sample
      ? SAMPLE_POOLS.map((p) => ({
          id: `sample:${p.a}/${p.b}`,
          pair: `${p.a} / ${p.b}`,
          liquidity: `/liquidity?a=${p.a}&b=${p.b}`,
          tvl: p.tvl,
          volume: p.volume24h,
          apr: poolApr(p.volume24h, p.tvl),
        }))
      : rows.map((row) => {
          const volume = volumes?.get(row.pool.address);
          const param = (address: string) => toParam(address) ?? address;
          return {
            id: row.pool.address,
            pair: `${row.token0.symbol} / ${row.token1.symbol}`,
            liquidity: `/liquidity?a=${param(row.token0.address)}&b=${param(row.token1.address)}`,
            tvl: row.tvl,
            volume,
            apr: poolApr(volume, row.tvl),
          };
        });
    // unknown values sort last either way
    const val = (r: Row) => r[sort.key];
    return out.sort((a, b) => {
      const x = val(a);
      const y = val(b);
      if (x === undefined || !Number.isFinite(x)) return 1;
      if (y === undefined || !Number.isFinite(y)) return -1;
      return sort.desc ? y - x : x - y;
    });
  }, [rows, volumes, sort, sample, toParam]);

  // the modeler shows the picked pool, else the first row
  const selected = table.find((r) => r.id === picked) ?? table[0];
  const sortBy = (key: SortKey) => setSort((s) => ({ key, desc: s.key === key ? !s.desc : true }));

  return (
    <section id="pools" aria-labelledby="pools-title" className="max-w-6xl mx-auto px-4 py-20 md:py-28">
      <SectionHeading id="pools-title" eyebrow="Liquidity Markets" title="Explore pools and model fee yield." />

      <div className="grid gap-5 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 rounded-3xl border border-line bg-surface shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <caption className="sr-only">Liquidity pools. Pick one to model its fee yield.</caption>
              <thead>
                <tr className="text-left text-sm text-muted border-b border-line">
                  <th scope="col" className="px-5 sm:px-6 py-4 font-medium">Pool</th>
                  <SortHeader label="TVL" k="tvl" sort={sort} onSort={sortBy} />
                  <SortHeader label="24h Volume" k="volume" sort={sort} onSort={sortBy} className="hidden sm:table-cell" />
                  <SortHeader label="Est. APR" k="apr" sort={sort} onSort={sortBy} last />
                </tr>
              </thead>
              <tbody>
                {isLoading
                  ? [0, 1, 2].map((i) => (
                      <tr key={i} className="border-b border-line/70">
                        <td colSpan={4} className="px-6 py-5">
                          <Skeleton className="h-9 w-full" />
                        </td>
                      </tr>
                    ))
                  : table.map((r) => {
                      const on = r === selected;
                      return (
                        <tr
                          key={r.id}
                          onClick={() => setPicked(r.id)}
                          className={cx('border-b border-line/70 last:border-b-0 cursor-pointer transition-colors', on ? 'bg-primary-soft' : 'hover:bg-surface-2/60')}
                        >
                          <th scope="row" className="px-5 sm:px-6 py-4 text-left font-normal">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPicked(r.id);
                              }}
                              aria-pressed={on}
                              className="p-0 bg-transparent border-0 text-left cursor-pointer"
                            >
                              <span className="block font-mono font-semibold text-[15px] text-ink whitespace-nowrap">{r.pair}</span>
                              <span className="block mt-0.5 text-[13px] text-muted">
                                {FEE} fee · {on ? 'Selected in modeler' : 'Click to model'}
                              </span>
                            </button>
                          </th>
                          <td className="px-4 py-4 text-right font-mono font-medium text-[15px] text-ink tabular">{formatUsd(r.tvl)}</td>
                          <td className="px-4 py-4 text-right font-mono text-[15px] text-muted tabular hidden sm:table-cell">{formatUsd(r.volume)}</td>
                          <td className="px-5 sm:px-6 py-4 text-right font-mono font-semibold text-[15px] text-primary tabular">{pct(r.apr)}</td>
                        </tr>
                      );
                    })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 sm:px-6 py-4 border-t border-line text-[13px]">
            <span className="text-muted">
              {sample ? (
                <>
                  Illustrative sample pools: no live pools on this network yet.{' '}
                  <Link to="/liquidity" className="font-semibold text-primary">
                    Create the first one
                  </Link>
                </>
              ) : indexerEnabled ? (
                'Live reserves from the chain · volume from the indexer'
              ) : (
                'Live reserves from the chain · volume needs the indexer'
              )}
            </span>
            <Link to="/pools" className="inline-flex items-center gap-1.5 font-semibold text-primary no-underline hover:underline">
              View live pools
              <ArrowUpRight size={14} weight="bold" aria-hidden />
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5">{selected && <Modeler key={selected.id} pool={selected} sample={sample} />}</div>
      </div>
    </section>
  );
}

function SortHeader({ label, k, sort, onSort, className, last }: { label: string; k: SortKey; sort: { key: SortKey; desc: boolean }; onSort: (k: SortKey) => void; className?: string; last?: boolean }) {
  const active = sort.key === k;
  const Icon = !active ? ArrowsDownUp : sort.desc ? CaretDown : CaretUp;
  return (
    <th scope="col" aria-sort={active ? (sort.desc ? 'descending' : 'ascending') : 'none'} className={cx('py-4 text-right font-medium', last ? 'px-5 sm:px-6' : 'px-4', className)}>
      <button type="button" onClick={() => onSort(k)} className={cx('inline-flex items-center gap-1.5 p-0 bg-transparent border-0 cursor-pointer whitespace-nowrap', active ? 'text-ink' : 'text-muted hover:text-ink')}>
        {label}
        <Icon size={14} weight="bold" aria-hidden />
      </button>
    </th>
  );
}

/** The fee-yield modeler: a deposit into the picked pool, at an assumed daily volume. */
function Modeler({ pool, sample }: { pool: Row; sample: boolean }) {
  const [deposit, setDeposit] = useState('10000');
  // the pool's own 24h volume when the indexer knows it; editable either way
  const [volume, setVolume] = useState(pool.volume !== undefined && Number.isFinite(pool.volume) ? String(Math.round(pool.volume)) : '');
  const d = Number(deposit);
  const v = Number(volume);
  const tvl = pool.tvl ?? 0;
  const est = modelFees({ tvl, volume24h: volume === '' ? NaN : v, deposit: d });
  // the share needs only the deposit, so it shows before any volume is typed
  const share = est?.share ?? (d > 0 && Number.isFinite(d) ? d / (tvl + d) : undefined);

  return (
    <div className="rounded-3xl border border-line bg-surface shadow-card p-5 sm:p-6">
      <p className="m-0 mb-1 font-mono text-xs tracking-[0.04em] text-primary">Fee-yield modeler{sample && ' · sample pool'}</p>
      <h3 className="m-0 mb-5 font-mono font-semibold text-xl text-ink">{pool.pair}</h3>

      <div className="grid grid-cols-2 gap-3 mb-5">
        <UsdInput label="Your deposit" value={deposit} onChange={setDeposit} />
        <UsdInput label="Assumed 24h volume" value={volume} onChange={setVolume} placeholder={indexerEnabled ? '' : 'e.g. 250000'} />
      </div>

      <dl className="m-0 grid grid-cols-2 gap-3">
        <Figure label="Pool share" value={share !== undefined ? pct(share, share < 0.001 ? 3 : 2) : '—'} />
        <Figure label="Est. APR" value={est ? pct(est.apr) : '—'} accent />
        <Figure label="Fees per day" value={est ? formatUsd(est.perDay) : '—'} />
        <Figure label="Fees per year" value={est ? formatUsd(est.perYear) : '—'} />
      </dl>

      <p className="m-0 mt-4 text-xs leading-relaxed text-muted">
        Pool TVL {formatUsd(pool.tvl)}. Assumes volume and liquidity hold steady and the full {FEE} fee goes to LPs; impermanent loss is not included.
      </p>

      <Link
        to={pool.liquidity}
        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary text-on-accent px-4 py-3 font-display font-semibold no-underline hover:bg-primary-hover transition-colors"
      >
        Add liquidity to {pool.pair}
        <ArrowRight size={16} weight="bold" aria-hidden />
      </Link>
    </div>
  );
}

function UsdInput({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="block">
      <span className="block mb-1.5 text-xs font-medium text-muted">{label}</span>
      <span className="flex items-center rounded-xl border border-line bg-surface-2/50 focus-within:border-primary px-3">
        <span className="text-muted font-mono">$</span>
        <input
          inputMode="decimal"
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value.replace(/[^\d.]/g, ''))}
          className="w-full min-w-0 bg-transparent border-0 outline-none px-1.5 py-2.5 font-mono text-[15px] text-ink tabular"
        />
      </span>
    </label>
  );
}

function Figure({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-xl border border-line px-3.5 py-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={cx('m-0 mt-1 font-mono font-semibold text-lg tabular', accent ? 'text-primary' : 'text-ink')}>{value}</dd>
    </div>
  );
}
