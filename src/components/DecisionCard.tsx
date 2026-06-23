import type { Decision } from '../types';
import { relTimeIST } from '../lib/format';
import { DEMO_NOW } from '../lib/util';
import { ConfidenceBadge, MoneyDelta, RoutingBadge } from './primitives';

export function DecisionCard({ d, onClick }: { d: Decision; onClick: () => void }) {
  return (
    <button onClick={onClick} className="w-full rounded-[10px] border border-line bg-surface px-4 py-3 text-left transition-colors hover:border-line-strong">
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm text-text">{d.title}</span>
        <RoutingBadge tier={d.routingTier} />
      </div>
      <div className="mt-2 flex items-center gap-3 text-xs text-mute">
        <span className="uppercase tracking-wide">{d.domainLabel}</span>
        <ConfidenceBadge c={d.confidence} />
        <MoneyDelta paise={d.deltaPaise} />
        <span className="ml-auto">{relTimeIST(d.createdAt, DEMO_NOW)}</span>
      </div>
    </button>
  );
}
