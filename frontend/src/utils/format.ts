import { formatUnits, parseUnits } from 'viem';

/**
 * Human-readable token amount: up to `maxDecimals` fraction digits, thousands separators,
 * and K/M/B/T suffixes for large values. Never uses floating point on the raw bigint.
 */
export function formatAmount(value: bigint | undefined, decimals: number, maxDecimals = 4): string {
  if (value === undefined) return '—';
  if (value === 0n) return '0';

  const [intPart, fracPart = ''] = formatUnits(value, decimals).split('.');
  const intDigits = intPart.replace('-', '').length;

  const suffixes: [number, string][] = [[13, 'T'], [10, 'B'], [7, 'M']];
  for (const [minDigits, suffix] of suffixes) {
    if (intDigits >= minDigits) {
      if (intDigits > 15) return '>999T';
      const scaled = Number(intPart) / 10 ** (minDigits - 1);
      return `${scaled.toFixed(2)}${suffix}`;
    }
  }

  const trimmedFrac = fracPart.slice(0, maxDecimals).replace(/0+$/, '');
  const withCommas = BigInt(intPart).toLocaleString('en-US');
  if (intPart === '0' && trimmedFrac === '' ) return `<0.${'0'.repeat(maxDecimals - 1)}1`;
  return trimmedFrac ? `${withCommas}.${trimmedFrac}` : withCommas;
}

/**
 * Parses user input into base units. Returns undefined for invalid / empty input.
 * Input with more fraction digits than `decimals` is truncated rather than rounded up,
 * so the user never spends more than they typed.
 */
/** Trims a full-precision decimal string for display (derived, read-only amounts). Truncates, never rounds up. */
export function trimDecimals(value: string, maxFraction = 8): string {
  const [int, frac = ''] = value.split('.');
  // keep more digits for tiny values so they don't collapse to 0
  const lead = frac.match(/^0*/)?.[0].length ?? 0;
  const keep = int === '0' ? Math.max(maxFraction, lead + 4) : maxFraction;
  const cut = frac.slice(0, keep).replace(/0+$/, '');
  return cut ? `${int}.${cut}` : int;
}

export function parseAmount(input: string, decimals: number): bigint | undefined {
  const trimmed = input.trim();
  if (!/^\d*\.?\d*$/.test(trimmed) || trimmed === '' || trimmed === '.') return undefined;
  const [i, f = ''] = trimmed.split('.');
  try {
    return parseUnits(`${i || '0'}.${f.slice(0, decimals) || '0'}`, decimals);
  } catch {
    return undefined;
  }
}

/** Sanitizes keystrokes for an amount input: digits and one decimal point; commas become dots. */
export function sanitizeAmountInput(raw: string): string | null {
  const val = raw.replace(/,/g, '.');
  return /^\d*\.?\d*$/.test(val) ? val : null;
}

export function shortAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

/** Dollar-style display for numeraire values (display only). */
export function formatUsd(n: number | undefined): string {
  if (n === undefined || !Number.isFinite(n)) return '—';
  const body = n >= 1e6
    ? n.toLocaleString('en', { notation: 'compact', maximumFractionDigits: 2 })
    : n.toLocaleString('en', { maximumFractionDigits: n < 10 ? 2 : 0 });
  return '$' + body;
}
