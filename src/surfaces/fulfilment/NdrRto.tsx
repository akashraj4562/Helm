import { useState } from 'react';
import { Video } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { buildDecision } from '../../lib/buildDecision';
import { computeLandedMargin } from '../../lib/landedMargin';
import { formatINR } from '../../lib/format';
import { DEMO_NOW } from '../../lib/util';
import { STATE_LABEL } from '../../lib/orderMachine';
import { zoneClassFor } from '../../lib/zoneClass';
import { courier, perfFor } from '../../lib/courierRegistry';
import { PageHeader, Tag } from '../../components/primitives';
import type { Order, Provenance } from '../../types';

const meas = (): Provenance => ({ basis: 'measured', source: 'courier', asOf: DEMO_NOW });
const proj = (c: number): Provenance => ({ basis: 'projected', confidence: c, source: 'logistics', asOf: DEMO_NOW });

export function NdrRto() {
  const [tab, setTab] = useState<'ndr' | 'weight' | 'rto'>('ndr');
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const addDecision = useStore((s) => s.addDecision);
  const advance = useStore((s) => s.advanceOrder);
  const openDecision = useStore((s) => s.openDecision);

  const orders = world.orders.filter((o) => o.sellerId === sellerId);
  const ndr = orders.filter((o) => o.state === 'DELIVERY_ATTEMPTED');
  const rto = orders.filter((o) => o.state.startsWith('RTO'));
  const weightDec = world.decisions.find((d) => d.sellerId === sellerId && d.agentId === 'finance' && d.title.toLowerCase().includes('weight'));

  function reattempt(o: Order) {
    const lm = computeLandedMargin({ category: o.category, sellingPricePaise: o.sellingPricePaise, qty: o.qty, weightGrams: o.weightGrams, zone: o.zone, returnPropensity: 0.1 });
    const d = buildDecision({
      sellerId, agentId: 'logistics', domainLabel: 'Logistics / NDR-RTO',
      title: `Reattempt NDR with corrected address - ${o.orderId}`,
      rationale: 'Address corrected from the buyer confirmation. A reattempt is small and reversible, so it auto-executes.',
      evidence: [
        { label: 'Failure reason', value: 'address not found', provenance: meas() },
        { label: 'Corrected address', value: 'verified via buyer', provenance: proj(0.92) },
        { label: 'RTO risk if not', value: 'high', provenance: proj(0.85) },
      ],
      options: [{ optionId: 'opt-a', label: 'Reattempt with corrected address', confidence: 0.97, landedMargin: lm, deltaPaise: 0, reversible: true, lowValue: true, recommended: true }],
      recommendedOptionId: 'opt-a', writeBackTarget: 'NDR / RTO ops', sku: o.sku,
    });
    addDecision(d); // auto-executes (>=97%) - lands in the Terminal feed
    advance(o.orderId, 'REATTEMPT_SCHEDULED');
  }

  return (
    <div>
      <PageHeader title="M23 - Shipping Disputes, NDR & RTO" sub="Failed deliveries, RTO risk, and weight-discrepancy disputes. The packing video (VMS) recorded at packing gates SPF claim eligibility." right={<Tag tone="accent">Logistics</Tag>} />

      <div className="mb-4 flex gap-1 rounded-[10px] border border-line bg-surface p-1 text-sm w-fit">
        <TabBtn active={tab === 'ndr'} onClick={() => setTab('ndr')}>NDR queue ({ndr.length})</TabBtn>
        <TabBtn active={tab === 'weight'} onClick={() => setTab('weight')}>Weight-discrepancy</TabBtn>
        <TabBtn active={tab === 'rto'} onClick={() => setTab('rto')}>RTO ({rto.length})</TabBtn>
      </div>

      {tab === 'ndr' && (
        <div className="space-y-2">
          {ndr.length === 0 && <Empty>No failed deliveries right now. NDRs appear when an order hits "delivery attempted".</Empty>}
          {ndr.map((o) => (
            <div key={o.orderId} className="flex items-center justify-between gap-3 rounded-[10px] border border-line bg-surface px-4 py-3">
              <div>
                <div className="text-sm text-dim">{o.title}</div>
                <div className="font-mono text-[11px] text-mute">{o.orderId} - {o.buyerMasked} - {o.pincode} - address not found</div>
              </div>
              <button onClick={() => reattempt(o)} className="rounded-md bg-auto px-3 py-1.5 text-xs font-medium text-white hover:opacity-90">Auto-reattempt (corrected address)</button>
            </div>
          ))}
          <div className="text-[11px] text-mute">Auto-reattempt runs at &gt;=97% confidence and is reversible, so it auto-executes; RTO-prone shipments route to review instead.</div>
        </div>
      )}

      {tab === 'weight' && (
        <div>
          <div className="overflow-hidden rounded-[10px] border border-line">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-2 text-[11px] uppercase tracking-wide text-mute">
                <tr><th className="px-3 py-2 font-medium">Shipment</th><th className="px-3 py-2 font-medium">Declared</th><th className="px-3 py-2 font-medium">Charged</th><th className="px-3 py-2 font-medium">Delta</th><th className="px-3 py-2 font-medium">Status</th></tr>
              </thead>
              <tbody className="bg-surface">
                {[['AWB552301', '480 g', '740 g', '+260 g', 'open'], ['AWB552288', '500 g', '900 g', '+400 g', 'open'], ['AWB551990', '1.0 kg', '1.1 kg', '+100 g', 'won']].map((r) => (
                  <tr key={r[0]} className="border-t border-line">
                    <td className="px-3 py-2 font-mono text-xs text-dim">{r[0]}</td>
                    <td className="px-3 py-2 font-mono text-xs text-dim">{r[1]}</td>
                    <td className="px-3 py-2 font-mono text-xs text-neg">{r[2]}</td>
                    <td className="px-3 py-2 font-mono text-xs text-neg">{r[3]}</td>
                    <td className="px-3 py-2 text-xs text-dim">{r[4]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {weightDec && (
            <button onClick={() => openDecision(weightDec.decisionId)} className="mt-3 rounded-md border border-review bg-review-bg px-3 py-1.5 text-xs text-review hover:opacity-90">
              Finance agent: auto-dispute the short-pay -&gt; review
            </button>
          )}
          <div className="mt-2 text-[11px] text-mute">Charged weight comes from the courier scan recorded at hand-over; the delta auto-files a dispute to Finance.</div>
        </div>
      )}

      {tab === 'rto' && (
        <div className="space-y-2">
          {rto.length === 0 && <Empty>No RTO shipments for this seller.</Empty>}
          {rto.map((o) => {
            const laneRto = perfFor(courier(o.courierId ?? 'delhivery'), zoneClassFor(o.pincode), o.paymentMode).rtoRate;
            return (
              <div key={o.orderId} className="flex items-center justify-between gap-3 rounded-[10px] border border-line bg-surface px-4 py-3">
                <div>
                  <div className="text-sm text-dim">{o.title}</div>
                  <div className="font-mono text-[11px] text-mute">{o.orderId} - {o.buyerMasked} - {STATE_LABEL[o.state]} - {o.paymentMode}</div>
                </div>
                <span className="flex items-center gap-2">
                  <span className="font-mono text-xs text-mute">{formatINR(o.sellingPricePaise * o.qty, { compact: true })}</span>
                  <Tag tone={laneRto > 0.15 ? 'neg' : 'review'}>SCALE lane RTO {Math.round(laneRto * 100)}%</Tag>
                </span>
              </div>
            );
          })}
          <div className="text-[11px] text-mute">SCALE predicts RTO per shipment from courier x lane x payment x address quality; high-RTO COD lanes are pre-empted upstream by payment-aware routing (see Logistics - SCALE).</div>
        </div>
      )}

      <div className="mt-5 flex items-center gap-2 rounded-[10px] border border-line bg-surface-2 px-4 py-3 text-xs text-dim">
        <Video size={14} className="text-projected" /> VMS packing video is captured at the packing step (M6) and gates SPF claim eligibility (M10).
      </div>
    </div>
  );
}

function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} className={`rounded-md px-3 py-1.5 ${active ? 'bg-accent-bg text-accent' : 'text-dim hover:text-text'}`}>{children}</button>;
}
function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-[10px] border border-line bg-surface px-4 py-6 text-center text-xs text-mute">{children}</div>;
}
