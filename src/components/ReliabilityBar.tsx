import { TrendingUp } from 'lucide-react';

// The one canonical phantom visualization (BUILD-PLAN-V2 S10): a stacked bar of reliable (safe to
// promise) vs phantom (do not promise). Reused on M5, the Terminal rail, Selection, the Playground.
export function ReliabilityBar({ raw, reliable, drift, showLabels = false }: { raw: number; reliable: number; drift?: number; showLabels?: boolean }) {
  const r = Math.max(0, Math.min(raw, reliable));
  const phantom = raw - r;
  const reliablePct = raw > 0 ? (r / raw) * 100 : 100;
  return (
    <div className="w-full">
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-surface-2">
        <div style={{ width: `${reliablePct}%`, background: 'var(--auto)' }} />
        <div style={{ width: `${100 - reliablePct}%`, background: 'var(--escalate)' }} />
      </div>
      {showLabels && (
        <div className="mt-1 flex items-center justify-between text-[10px]">
          <span className="font-mono text-auto">{r} reliable</span>
          <span className="flex items-center gap-1">
            {drift != null && drift > 0 && <TrendingUp size={10} className="text-review" />}
            <span className="font-mono text-escalate">{phantom} phantom</span>
          </span>
        </div>
      )}
    </div>
  );
}
