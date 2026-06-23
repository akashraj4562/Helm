import type { Money, Provenance, RoutingTier } from '../types';
import { formatINR } from '../lib/format';

const TIER: Record<RoutingTier, { label: string; cls: string }> = {
  AUTO: { label: 'Auto-executed', cls: 'text-auto bg-auto-bg border-auto' },
  ONE_TAP: { label: '1-tap', cls: 'text-onetap bg-onetap-bg border-onetap' },
  REVIEW: { label: 'Review', cls: 'text-review bg-review-bg border-review' },
  ESCALATE: { label: 'Escalate', cls: 'text-escalate bg-escalate-bg border-escalate' },
};

export function RoutingBadge({ tier }: { tier: RoutingTier }) {
  const t = TIER[tier];
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${t.cls}`}>
      {t.label}
    </span>
  );
}

export function ConfidenceBadge({ c }: { c: number }) {
  const cls = c >= 0.97 ? 'text-auto' : c >= 0.9 ? 'text-onetap' : c >= 0.75 ? 'text-review' : 'text-escalate';
  return <span className={`font-mono text-xs font-semibold ${cls}`}>{Math.round(c * 100)}%</span>;
}

export function ProvenanceTag({ p }: { p: Provenance }) {
  if (p.basis === 'measured') return <span className="font-mono text-[10px] text-measured" title={`measured - ${p.source}`}>[M]</span>;
  if (p.basis === 'derived') return <span className="font-mono text-[10px] text-derived" title={`derived - ${p.source}`}>[D]</span>;
  return (
    <span className="font-mono text-[10px] text-projected" title={`projected - ${p.source}`}>
      [P{p.confidence != null ? ` ${Math.round(p.confidence * 100)}%` : ''}]
    </span>
  );
}

export function MoneyDelta({ paise, className = '' }: { paise: Money; className?: string }) {
  if (paise === 0) return <span className={`font-mono text-dim ${className}`}>flat</span>;
  return (
    <span className={`font-mono font-semibold ${paise > 0 ? 'text-pos' : 'text-neg'} ${className}`}>
      {formatINR(paise, { signed: true, compact: true })}
    </span>
  );
}

export function Stat({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: string }) {
  return (
    <div className="rounded-[10px] border border-line bg-surface px-4 py-3">
      <div className="text-[11px] uppercase tracking-wide text-mute">{label}</div>
      <div className={`mt-1 font-mono text-xl font-semibold ${accent ?? 'text-text'}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-dim">{sub}</div>}
    </div>
  );
}

export function Tag({ children, tone = 'mute' }: { children: React.ReactNode; tone?: 'mute' | 'accent' | 'pos' | 'neg' | 'review' }) {
  const map = {
    mute: 'text-dim border-line bg-surface-2',
    accent: 'text-accent border-accent bg-accent-bg',
    pos: 'text-pos border-auto bg-auto-bg',
    neg: 'text-neg border-escalate bg-escalate-bg',
    review: 'text-review border-review bg-review-bg',
  } as const;
  return <span className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] ${map[tone]}`}>{children}</span>;
}

export function PageHeader({ title, sub, right }: { title: string; sub?: string; right?: React.ReactNode }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-4">
      <div>
        <h1 className="text-lg font-semibold text-text">{title}</h1>
        {sub && <p className="mt-1 max-w-2xl text-sm text-dim">{sub}</p>}
      </div>
      {right}
    </div>
  );
}
