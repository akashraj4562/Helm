import { brandWorld } from '../../lib/brandSeed';
import type { FunnelPoint } from '../../types';

// The funnel time-series (REVIEW-ADANALYTICS - the "2nd fold"): unique users per stage over time.
export function AdTrends({ brandId }: { brandId: string }) {
  const bw = brandWorld();
  const series = bw.timeSeries[brandId] ?? [];
  const max = Math.max(...series.map((p) => p.awarenessU), 1);
  const stages: [string, (p: FunnelPoint) => number | undefined, string][] = [
    ['Awareness', (p) => p.awarenessU, 'var(--accent)'],
    ['Consideration', (p) => p.considerationU, 'var(--auto)'],
    ['Purchase', (p) => p.purchaseU, 'var(--review)'],
  ];
  return (
    <div className="rounded-[10px] border border-line bg-surface p-4">
      <div className="mb-3 text-sm font-medium text-text">Full-funnel trend (last 4 months)</div>
      <div className="grid grid-cols-3 gap-6">
        {stages.map(([label, sel, color]) => (
          <div key={label}>
            <div className="mb-1 text-xs text-dim">{label}</div>
            <div className="flex items-end gap-2" style={{ height: 80 }}>
              {series.map((p) => {
                const v = sel(p);
                return (
                  <div key={p.period} className="flex flex-1 flex-col items-center justify-end">
                    <div className="w-full rounded-sm" style={{ height: v === undefined ? 4 : Math.max(4, (v / max) * 64), background: v === undefined ? 'var(--line-strong)' : color, opacity: v === undefined ? 0.4 : 1 }} />
                    <div className="mt-1 font-mono text-[10px] text-mute">{p.period}</div>
                    <div className="font-mono text-[10px] text-dim">{v === undefined ? '~' : `${(v / 1000).toFixed(1)}k`}</div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 text-[11px] text-mute">Unique users per stage over time. Purchase is modelled (~) for external advertisers whose conversion is off-platform.</div>
    </div>
  );
}
