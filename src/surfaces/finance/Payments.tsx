import { useState } from 'react';
import { useStore } from '../../store/useStore';
import { computeLandedMargin, marketplaceLines, marketplaceNetPaise } from '../../lib/landedMargin';
import { formatINR } from '../../lib/format';
import { PageHeader, Tag } from '../../components/primitives';
import type { Order } from '../../types';

export function Payments() {
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const settlements = world.settlements.filter((s) => s.sellerId === sellerId);
  const delivered = world.orders.filter((o) => o.sellerId === sellerId && o.state === 'DELIVERED');
  const [selId, setSelId] = useState<string | null>(null);
  const sel = delivered.find((o) => o.orderId === selId) ?? delivered[0] ?? null;

  const settledCount = settlements.filter((s) => s.status === 'paid').reduce((a, s) => a + s.orderCount, 0);
  const processingCount = settlements.filter((s) => s.status === 'processed' || s.status === 'on_hold').reduce((a, s) => a + s.orderCount, 0);
  const inDispute = world.claims.filter((c) => c.sellerId === sellerId && c.status === 'under_review').length;
  const netLatest = settlements.find((s) => s.status === 'processed' || s.status === 'on_hold')?.netPaise ?? 0;
  const onHold = settlements.filter((s) => s.status === 'on_hold').reduce((a, s) => a + s.netPaise, 0);

  return (
    <div>
      <PageHeader title="M11 - Payments & Payouts" sub="Settlement cycles and a per-order payout that reconciles exactly: selling price minus every fee, GST, TCS and TDS equals the net - from the same landed-margin engine, to the paisa." right={<Tag tone="accent">Finance</Tag>} />

      <div className="mb-5 grid grid-cols-4 gap-3">
        <Kpi label="Net this cycle" value={formatINR(netLatest, { compact: true })} tone="text-text" />
        <Kpi label="On hold" value={formatINR(onHold, { compact: true })} tone={onHold ? 'text-escalate' : 'text-text'} />
        <Kpi label="Settled orders" value={String(settledCount)} tone="text-auto" />
        <Kpi label="In dispute" value={String(inDispute)} tone="text-review" />
      </div>

      {/* reconciliation strip */}
      <div className="mb-6 flex items-center gap-2 rounded-[10px] border border-line bg-surface px-4 py-3 text-xs">
        <Recon label="Delivered orders" value={delivered.length} />
        <span className="text-mute">-&gt;</span>
        <Recon label="Settled" value={settledCount} tone="text-auto" />
        <span className="text-mute">-&gt;</span>
        <Recon label="Processing" value={processingCount} tone="text-onetap" />
        <span className="text-mute">-&gt;</span>
        <Recon label="In dispute" value={inDispute} tone="text-review" />
      </div>

      <div className="grid grid-cols-12 gap-4">
        {/* cycles + order picker */}
        <div className="col-span-5">
          <h2 className="mb-2 text-sm font-semibold text-text">Settlement cycles</h2>
          <div className="mb-4 space-y-2">
            {settlements.map((s) => (
              <div key={s.cycleId} className="rounded-[10px] border border-line bg-surface px-4 py-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-dim">{s.cycleId}</span>
                  <Tag tone={s.status === 'paid' ? 'pos' : s.status === 'on_hold' ? 'neg' : 'mute'}>{s.status.replaceAll('_', ' ')}</Tag>
                </div>
                <div className="mt-1 flex items-center gap-4 font-mono text-xs">
                  <span className="text-mute">gross {formatINR(s.grossPaise, { compact: true })}</span>
                  <span className="text-neg">-{formatINR(s.feesPaise, { compact: true })}</span>
                  <span className="text-text">net {formatINR(s.netPaise, { compact: true })}</span>
                </div>
                {s.utr && <div className="mt-0.5 font-mono text-[11px] text-mute">UTR {s.utr}</div>}
                {s.holdReason && <div className="mt-0.5 text-[11px] text-escalate">{s.holdReason}</div>}
              </div>
            ))}
          </div>
          <h2 className="mb-2 text-sm font-semibold text-text">Pick an order to reconcile</h2>
          <div className="overflow-hidden rounded-[10px] border border-line">
            {delivered.slice(0, 8).map((o) => (
              <button key={o.orderId} onClick={() => setSelId(o.orderId)} className={`flex w-full items-center justify-between border-b border-line px-3 py-2 text-left last:border-0 ${sel?.orderId === o.orderId ? 'bg-surface-2' : 'bg-surface hover:bg-surface-2'}`}>
                <span className="min-w-0 truncate text-sm text-dim">{o.title}</span>
                <span className="font-mono text-xs text-mute">{formatINR(o.sellingPricePaise * o.qty, { compact: true })}</span>
              </button>
            ))}
          </div>
        </div>

        {/* per-order breakdown */}
        <div className="col-span-7">
          <h2 className="mb-2 text-sm font-semibold text-text">Per-order payout breakdown</h2>
          {sel ? <Breakdown order={sel} /> : <div className="rounded-[10px] border border-line bg-surface px-4 py-10 text-center text-sm text-mute">Select an order.</div>}
        </div>
      </div>
    </div>
  );
}

function Breakdown({ order }: { order: Order }) {
  const m = computeLandedMargin({ category: order.category, sellingPricePaise: order.sellingPricePaise, qty: order.qty, weightGrams: order.weightGrams, zone: order.zone, returnPropensity: 0.1 });
  const lines = marketplaceLines(m);
  const net = marketplaceNetPaise(m);
  return (
    <div className="rounded-[10px] border border-line bg-surface p-4">
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="font-mono text-mute">{order.orderId} - {order.paymentMode} - {order.buyerMasked}</span>
        <Tag tone="pos">payout-eligible</Tag>
      </div>
      <div className="overflow-hidden rounded-md border border-line">
        {lines.map((l, i) => (
          <div key={i} className="flex items-center justify-between border-b border-line bg-surface px-3 py-1.5 last:border-0">
            <span className="text-xs text-dim">{l.label}</span>
            <span className={`font-mono text-xs ${l.valuePaise < 0 ? 'text-neg' : 'text-text'}`}>{formatINR(l.valuePaise)}</span>
          </div>
        ))}
        <div className="flex items-center justify-between bg-surface-2 px-3 py-2">
          <span className="text-xs font-semibold text-text">Net payout to bank</span>
          <span className="font-mono text-sm font-semibold text-text">{formatINR(net)}</span>
        </div>
      </div>
      <div className="mt-2 text-[11px] text-mute">Gross {formatINR(m.revenuePaise)} - fees {formatINR(m.revenuePaise - net)} = net {formatINR(net)}. Ties out to the paisa; same engine as the Decisions drawer and the P&L.</div>
    </div>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="rounded-[10px] border border-line bg-surface px-4 py-3">
      <div className="text-[11px] uppercase tracking-wide text-mute">{label}</div>
      <div className={`mt-1 font-mono text-lg font-semibold ${tone}`}>{value}</div>
    </div>
  );
}

function Recon({ label, value, tone = 'text-dim' }: { label: string; value: number; tone?: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`font-mono text-sm font-semibold ${tone}`}>{value}</span>
      <span className="text-mute">{label}</span>
    </span>
  );
}
