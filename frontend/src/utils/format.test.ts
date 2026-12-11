import { describe, expect, it } from 'vitest';
import { formatAmount, formatUsd, parseAmount, sanitizeAmountInput, shortAddress, trimDecimals } from './format.ts';

const e18 = 10n ** 18n;

describe('formatAmount', () => {
  it('handles empty, zero and dust', () => {
    expect(formatAmount(undefined, 18)).toBe('—');
    expect(formatAmount(0n, 18)).toBe('0');
    expect(formatAmount(1n, 18)).toBe('<0.0001');
  });

  it('truncates fractions and adds separators', () => {
    expect(formatAmount(1234n * e18 + 56789n * 10n ** 13n, 18)).toBe('1,234.5678');
    expect(formatAmount(1_500_000n, 6)).toBe('1.5');
    expect(formatAmount(2n * e18, 18)).toBe('2');
  });

  it('switches to suffixes for large values', () => {
    expect(formatAmount(1_234_567n * e18, 18)).toBe('1.23M');
    expect(formatAmount(9_870_000_000n * 10n ** 6n, 6)).toBe('9.87B');
    expect(formatAmount(10n ** 16n * e18, 18)).toBe('>999T');
  });
});

describe('parseAmount', () => {
  it('parses decimals into base units', () => {
    expect(parseAmount('1.5', 6)).toBe(1_500_000n);
    expect(parseAmount('.5', 18)).toBe(e18 / 2n);
    expect(parseAmount('3.', 8)).toBe(3n * 10n ** 8n);
  });

  it('truncates extra fraction digits instead of rounding up', () => {
    expect(parseAmount('1.9999999', 6)).toBe(1_999_999n);
  });

  it('rejects junk', () => {
    for (const bad of ['', '.', 'abc', '1.2.3', '-1', '1e18']) expect(parseAmount(bad, 18)).toBeUndefined();
  });
});

describe('input helpers', () => {
  it('sanitizes keystrokes', () => {
    expect(sanitizeAmountInput('1,5')).toBe('1.5');
    expect(sanitizeAmountInput('12a')).toBeNull();
  });

  it('trims display decimals without collapsing tiny values', () => {
    expect(trimDecimals('1.123456789', 4)).toBe('1.1234');
    expect(trimDecimals('0.00000012345', 4)).toBe('0.0000001234') // 4 significant digits;
    expect(trimDecimals('5.000')).toBe('5');
  });

  it('shortens addresses and formats USD', () => {
    expect(shortAddress('0x1234567890abcdef1234567890abcdef12345678')).toBe('0x1234…5678');
    expect(formatUsd(undefined)).toBe('—');
    expect(formatUsd(3.456)).toBe('$3.46');
    expect(formatUsd(12_345.6)).toBe('$12,346');
    expect(formatUsd(2_500_000)).toBe('$2.5M');
  });
});
