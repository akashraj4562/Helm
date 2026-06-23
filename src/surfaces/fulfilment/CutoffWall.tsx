import { Activity, Clock } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { buildDecision } from '../../lib/buildDecision';
import { computeLandedMargin } from '../../lib/landedMargin';
import { DEMO_NOW } from '../../lib/util';
import { cutoffBoard, type CutoffSlot } from '../../lib/cutoffSlots';
import { Stat, Tag } from '../../components/primitives';
import type { Provenance } from '../../types';

const BAR_H = 96; // px
const meas = (): Provenance => ({ basis: 'measured', source: 'orders', asOf: DEMO_NOW });
const proj = (c: number): Provenance => ({ basis: 'projected', confidence: c, source: 'fulfilment', asOf: DEMO_NOW });

// Health by buyer-cancel rate: <=4% green, 4-7% amber, >7% red.
const healthColor = (cr: number) => (cr > 7 ? 'var(--escalate)' : cr >= 4 ? 'var(--review)' : 'var(--auto)');

export function CutoffWall({ sellerId }: { sellerId: string }) {
  const board = cutoffBoard(sellerId);
  const addDecision = useStore((s) => s.addDecision);
  const openDecision = useStore((s) => s.openDecision);
  const elevated = board.slots.find((s) => s.elevated);

  function investigate(slot: CutoffSlot) {
    const lm = computeLandedMargin({ category: 'home', sellingPricePaise: 50000, qty: 1, weightGrams: 500, zone: 'ZONAL', returnPropensity: 0.1 });
    const d = buildDecision({
      sellerId, agentId: 'fulfilment', domainLabel: 'Fulfilment / cutoff',
      title: `Investigate elevated buyer-cancellations in the ${slot.window} slot (${slot.cancelRatePct}%)`,
      rationale: `The ${slot.window} dispatch slot is cancelling at ${slot.cancelRatePct}% vs a ~3% baseline - consistent with phantom stock promising units the sources cannot reliably deliver. Hold the slot's promises to Reliable ATP and re-check the sources.`,
      evidence: [
        { label: 'Slot buyer-cancel rate', value: `${slot.cancelRatePct}%`, provenance: meas() },
        { label: 'Orders in slot', value: String(slot.ordersIn), provenance: meas() },
        { label: 'Likely cause', value: 'phantom stock', provenance: proj(0.8) },
      ],
      options: [{ optionId: 'opt-a', label: 'Hold slot promises to Reliable ATP + re-check sources', confidence: 0.85, landedMargin: lm, deltaPaise: 0, reversible: true, lowValue: false, recommended: true }],
      recommendedOptionId: 'opt-a', writeBackTarget: 'Fulfilment / cutoff',
    });
    addDecision(d);
    openDecision(d.decisionId);
  }

  return (
    <div className="rounded-[10px] border border-line bg-surface p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity size={15} className="text-auto" />
          <span className="text-sm font-semibold text-text">Cutoff Wall - orders due to dispatch by each cutoff</span>
          <span className="flex items-center gap-1 text-[11px] text-mute"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-auto" /> live - as of {board.asOf}</span>
        </div>
        {board.liveSlot && (
          <span className="flex items-center gap-1.5 rounded-md border border-review bg-review-bg px-2.5 py-1 text-xs text-review">
            <Clock size={12} /> next cutoff {board.liveSlot.cutoff} in {board.liveSlot.countdown} - {board.liveSlot.pending} to clear
          </span>
        )}
      </div>

      <div className="mb-4 grid grid-cols-4 gap-3">
        <Stat label="Orders in (today)" value={String(board.totals.ordersIn)} />
        <Stat label="Processed" value={String(board.totals.processed)} accent="text-auto" />
        <Stat label="Pending" value={String(board.totals.pending)} accent="text-onetap" />
        <Stat label="Buyer-cancel rate" value={`${board.totals.cancelRatePct}%`} accent={board.totals.cancelRatePct >= 5 ? 'text-escalate' : 'text-text'} />
      </div>

      <div className="flex items-end gap-2">
        {board.slots.map((s) => (
          <SlotColumn key={s.id} s={s} maxIn={board.maxIn} />
        ))}
      </div>

      {/* Sense -> Decide: an elevated slot routes a Fulfilment decision, not just a caption. */}
      {elevated && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-md border border-escalate bg-escalate-bg px-3 py-2">
          <span className="flex items-center gap-2 text-xs text-text">
            <span className="h-2 w-2 rounded-full" style={{ background: 'var(--escalate)' }} />
            {elevated.window} buyer-cancellations elevated at {elevated.cancelRatePct}% - phantom stock suspected
          </span>
          <button onClick={() => investigate(elevated)} className="shrink-0 rounded-md bg-escalate px-2.5 py-1 text-xs font-medium text-white hover:opacity-90">Investigate -&gt; review</button>
        </div>
      )}

      <div className="mt-3 flex items-center gap-4 text-[11px] text-mute">
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm" style={{ background: 'var(--onetap)' }} /> load (orders in)</span>
        <span className="flex items-center gap-2">cancel health:
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: 'var(--auto)' }} /> &lt;=4%</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: 'var(--review)' }} /> 4-7%</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: 'var(--escalate)' }} /> &gt;7%</span>
        </span>
      </div>
    </div>
  );
}

function SlotColumn({ s, maxIn }: { s: CutoffSlot; maxIn: number }) {
  const h = Math.max(14, Math.round((s.ordersIn / maxIn) * BAR_H));
  const live = s.status === 'live';
  return (
    <div className={`flex flex-1 flex-col items-center rounded-md border px-1.5 py-2 ${live ? 'border-accent bg-accent-bg' : 'border-line bg-surface-2'}`}>
      <div className="mb-1.5 flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: healthColor(s.cancelRatePct) }} title={`${s.cancelRatePct}% buyer-cancel`} />
        <span className="font-mono text-[11px] text-dim">{s.cutoff}</span>
      </div>
      <div className="mb-1.5 w-7 rounded-sm" style={{ height: BAR_H, display: 'flex', alignItems: 'flex-end' }}>
        <div className="w-full rounded-sm" style={{ height: h, background: live ? 'var(--accent)' : 'var(--onetap)' }} title={`${s.ordersIn} in`} />
      </div>
      <div className="text-center">
        <div className="font-mono text-sm font-semibold text-text">{s.ordersIn}</div>
        <div className="font-mono text-[10px] text-onetap">{s.pending} pending</div>
        <div className="font-mono text-[10px]" style={{ color: healthColor(s.cancelRatePct) }}>{s.cancelRatePct}%</div>
      </div>
      <div className="mt-1">
        {s.status === 'done' ? <Tag tone="pos">done</Tag> : live ? <Tag tone="accent">live</Tag> : <span className="text-[9px] text-mute">upcoming</span>}
      </div>
    </div>
  );
}
