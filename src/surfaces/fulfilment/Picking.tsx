import { ListChecks } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { formatINR } from '../../lib/format';
import { DISPATCH_STATES, cutoffTone, hoursToCutoff } from '../../lib/orderMachine';
import { PageHeader, Tag } from '../../components/primitives';
import { CutoffWall } from './CutoffWall';

export function Picking() {
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const open = useStore((s) => s.openDecision);

  const queue = world.orders
    .filter((o) => o.sellerId === sellerId && DISPATCH_STATES.includes(o.state))
    .map((o) => ({ o, h: hoursToCutoff(o.orderId) }))
    .sort((a, b) => a.h - b.h);
  const atRisk = queue.filter((q) => q.h < 2).length;
  const cutoffDec = world.decisions.find((d) => d.sellerId === sellerId && d.agentId === 'fulfilment' && d.title.toLowerCase().includes('cutoff'));

  return (
    <div>
      <PageHeader title="M7 - Picking by Cutoff & Priority" sub="A live slot-wise dispatch wall and a priority-ordered pick queue: same/next-day first, then SLA-at-risk, then standard." right={<Tag tone="accent">Fulfilment</Tag>} />

      <div className="mb-6">
        <CutoffWall sellerId={sellerId} />
      </div>

      <div className="mb-4 flex items-center justify-between rounded-[10px] border border-line bg-surface-2 px-4 py-2.5 text-xs">
        <span className="text-dim">Unified pickup tasklist: one optimized run across channels for the same pickup point. L/B/H + weight verified at pick - a mismatch flags a listing defect and pre-empts a weight dispute.</span>
        <Tag tone="accent">1 merged run - 2 channels</Tag>
      </div>

      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-text">Priority pick queue ({queue.length})</h2>
        <div className="flex items-center gap-2">
          {cutoffDec && (
            <button onClick={() => open(cutoffDec.decisionId)} className="rounded-md border border-review bg-review-bg px-2.5 py-1 text-xs text-review hover:opacity-90">{atRisk} at risk - review</button>
          )}
          <button className="flex items-center gap-1.5 rounded-md bg-accent px-2.5 py-1 text-xs font-medium text-white hover:opacity-90"><ListChecks size={13} /> Generate pick list</button>
        </div>
      </div>
      <div className="overflow-hidden rounded-[10px] border border-line">
        {queue.slice(0, 14).map(({ o, h }, i) => {
          const tone = cutoffTone(h);
          return (
            <div key={o.orderId} className="flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-2.5 last:border-0">
              <span className="flex min-w-0 items-center gap-3">
                <span className="font-mono text-[11px] text-mute">{String(i + 1).padStart(2, '0')}</span>
                <span className="min-w-0">
                  <span className="block truncate text-sm text-dim">{o.title}</span>
                  <span className="font-mono text-[11px] text-mute">{o.orderId} - {o.buyerMasked}</span>
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-3">
                <span className="font-mono text-xs text-mute">{formatINR(o.sellingPricePaise * o.qty, { compact: true })}</span>
                {tone === 'breach' ? <Tag tone="neg">breach imminent</Tag> : tone === 'imminent' ? <Tag tone="review">before cutoff</Tag> : <span className="font-mono text-[10px] text-mute">{h}h</span>}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
