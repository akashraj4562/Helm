import type { Money } from '../types';

// ₹ with Indian lakh/crore grouping. Money in = paise.
export function formatINR(
  paise: Money,
  opts?: { compact?: boolean; signed?: boolean },
): string {
  const rupees = paise / 100;
  const abs = Math.abs(rupees);
  const sign = paise < 0 ? '-' : opts?.signed && paise > 0 ? '+' : '';
  if (opts?.compact) {
    if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2)}Cr`;
    if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(2)}L`;
    if (abs >= 1e3) return `${sign}₹${(abs / 1e3).toFixed(1)}k`;
    return `${sign}₹${abs.toFixed(0)}`;
  }
  const grouped = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(abs);
  return `${sign}₹${grouped}`;
}

export function formatIST(iso: string): string {
  return (
    new Intl.DateTimeFormat('en-IN', {
      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
      hour12: true, timeZone: 'Asia/Kolkata',
    }).format(new Date(iso)) + ' IST'
  );
}

export function formatDateIST(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
  }).format(new Date(iso));
}

export function relTimeIST(iso: string, nowISO: string): string {
  const diffMin = Math.round((new Date(nowISO).getTime() - new Date(iso).getTime()) / 60000);
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const h = Math.round(diffMin / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export function formatPct(frac: number, digits = 0): string {
  return `${(frac * 100).toFixed(digits)}%`;
}

export function formatConfidence(c: number): string {
  return `${Math.round(c * 100)}%`;
}
