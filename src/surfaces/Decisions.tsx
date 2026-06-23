import { useStore } from '../store/useStore';
import { isToday } from '../lib/selectors';
import { GroupedList, type ListGroup } from '../components/GroupedList';
import { ConfidenceBadge, MoneyDelta, PageHeader, RoutingBadge } from '../components/primitives';
import type { Decision } from '../types';

export function Decisions() {
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const open = useStore((s) => s.openDecision);

  const mine = world.decisions.filter((d) => d.sellerId === sellerId && isToday(d));
  const needYou = mine.filter((d) => d.routingTier === 'REVIEW' || d.routingTier === 'ESCALATE');
  const oneTap = mine.filter((d) => d.routingTier === 'ONE_TAP');
  const auto = mine.filter((d) => d.status === 'AUTO_EXECUTED');

  const groups: ListGroup<Decision>[] = [
    { key: 'need', title: 'Needs you - review / escalate', items: needYou, summary: 'human decision required' },
    { key: 'onetap', title: '1-tap assists', items: oneTap, summary: 'approve in one tap' },
    { key: 'auto', title: 'Auto-executed - records', items: auto, summary: 'already written back' },
  ];

  return (
    <div>
      <PageHeader title="Decisions" sub="Every agent decision, governed identically: a confidence, a landed-margin number with provenance, a routing outcome. Review-first - nothing acted until a human acted." />
      <GroupedList
        groups={groups}
        defaultOpen="need"
        renderItem={(d) => (
          <button onClick={() => open(d.decisionId)} className="flex w-full items-center justify-between gap-3 text-left">
            <span className="min-w-0">
              <span className="block truncate text-sm text-dim">{d.title}</span>
              <span className="text-[11px] uppercase tracking-wide text-mute">{d.domainLabel}</span>
            </span>
            <span className="flex shrink-0 items-center gap-3">
              <ConfidenceBadge c={d.confidence} />
              <MoneyDelta paise={d.deltaPaise} />
              <RoutingBadge tier={d.routingTier} />
            </span>
          </button>
        )}
      />
    </div>
  );
}
