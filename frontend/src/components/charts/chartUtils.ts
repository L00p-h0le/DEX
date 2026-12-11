/** Small, dependency-free helpers shared by the SVG charts. */

export const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumSignificantDigits: 3 });

/** Price-ish numbers: enough significant digits to see movement, never scientific notation. */
export function formatPrice(n: number): string {
  if (!Number.isFinite(n)) return '—';
  const abs = Math.abs(n);
  if (abs >= 1000) return n.toLocaleString('en', { maximumFractionDigits: 2 });
  if (abs >= 1) return n.toLocaleString('en', { maximumFractionDigits: 4 });
  return n.toPrecision(4);
}

/** ~`count` "nice" ticks across [min, max]. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (!(max > min)) return [min];
  const raw = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) out.push(Number(v.toPrecision(12)));
  return out;
}

/** Time ticks at whole hours / days, labelled to fit the span. Times in unix seconds. */
export function timeTicks(from: number, to: number, count = 4): { t: number; label: string }[] {
  const span = to - from;
  const steps = [3600, 3 * 3600, 6 * 3600, 12 * 3600, 86400, 2 * 86400, 7 * 86400];
  const step = steps.find((s) => span / s <= count) ?? steps[steps.length - 1];
  const out: { t: number; label: string }[] = [];
  for (let t = Math.ceil(from / step) * step; t <= to; t += step) {
    const d = new Date(t * 1000);
    const label =
      step >= 86400
        ? d.toLocaleDateString('en', { month: 'short', day: 'numeric' })
        : d.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit', hour12: false });
    out.push({ t, label });
  }
  return out;
}

export function formatTime(t: number): string {
  return new Date(t * 1000).toLocaleString('en', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
}

/** "5m ago" relative to a reference time (chain time, not wall time). */
export function ago(t: number, now: number): string {
  const s = Math.max(0, now - t);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
