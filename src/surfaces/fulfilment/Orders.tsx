import { useState } from 'react';
import { FileText, Package, Truck, ArrowRight } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { formatINR } from '../../lib/format';
import {
  ACTION_LABEL, DISPATCH_STATES, HAPPY_PATH, ORDER_TABS, SIDE_EFFECT, STATE_LABEL,
  cutoffTone, hoursToCutoff, nextStates,
} from '../../lib/orderMachine';
import { PageHeader, Tag } from '../../components/primitives';
import { AllocationPanel } from './AllocationPanel';
import { CourierPanel } from './CourierPanel';
import type { Order, OrderState } from '../../types';

export function Orders() {
  const [tab, setTab] = useState('pack');
  const [selId, setSelId] = useState<string | null>(null);
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const advance = useStore((s) => s.advanceOrder);

  const orders = world.orders.filter((o) => o.sellerId === sellerId);
  const activeTab = ORDER_TABS.find((t) => t.key === tab)!;
  const list = orders.filter((o) => activeTab.states.includes(o.state));
  const selected = list.find((o) => o.orderId === selId) ?? list[0] ?? null;

  return (
    <div>
      <PageHeader title="M6 - Order Management & Fulfilment" sub="A guarded lifecycle: only legal transitions are offered, each with its side effect. Confirm reserves stock; hand-over decrements it and records the weight; delivery makes it payout-eligible." right={<Tag tone="accent">Fulfilment</Tag>} />

      <AllocationPanel sellerId={sellerId} />
      <CourierPanel sellerId={sellerId} />

      <div className="mb-4 flex gap-1 overflow-x-auto">
        {ORDER_TABS.map((t) => {
          const n = orders.filter((o) => t.states.includes(o.state)).length;
          return (
            <button key={t.key} onClick={() => { setTab(t.key); setSelId(null); }} className={`flex items-center gap-2 whitespace-nowrap rounded-md px-3 py-1.5 text-xs ${tab === t.key ? 'bg-accent-bg text-accent' : 'text-dim hover:bg-surface-2'}`}>
              {t.label} <span className="font-mono text-[11px] text-mute">{n}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-12 gap-4">
        {/* list */}
        <div className="col-span-5 overflow-hidden rounded-[10px] border border-line">
          {list.length === 0 && <div className="bg-surface px-4 py-6 text-center text-xs text-mute">No orders in this tab.</div>}
          {list.slice(0, 18).map((o) => {
            const isSel = selected?.orderId === o.orderId;
            const sla = DISPATCH_STATES.includes(o.state) ? hoursToCutoff(o.orderId) : null;
            return (
              <button key={o.orderId} onClick={() => setSelId(o.orderId)} className={`flex w-full items-center justify-between gap-2 border-b border-line px-3 py-2.5 text-left last:border-0 ${isSel ? 'bg-surface-2' : 'bg-surface hover:bg-surface-2'}`}>
                <span className="min-w-0">
                  <span className="block truncate text-sm text-dim">{o.title}</span>
                  <span className="font-mono text-[11px] text-mute">{o.orderId} - {o.buyerMasked}</span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <span className="font-mono text-xs text-dim">{formatINR(o.sellingPricePaise * o.qty, { compact: true })}</span>
                  {sla !== null && <SlaBadge hours={sla} />}
                </span>
              </button>
            );
          })}
        </div>

        {/* detail */}
        <div className="col-span-7">
          {selected ? <OrderDetail order={selected} advance={advance} /> : <div className="rounded-[10px] border border-line bg-surface px-4 py-10 text-center text-sm text-mute">Select an order.</div>}
        </div>
      </div>
    </div>
  );
}

function OrderDetail({ order, advance }: { order: Order; advance: (id: string, s: OrderState) => void }) {
  const hpIndex = HAPPY_PATH.indexOf(order.state);
  const actions = nextStates(order);
  const reachedPack = HAPPY_PATH.indexOf(order.state) >= HAPPY_PATH.indexOf('PACKED');
  const reachedManifest = HAPPY_PATH.indexOf(order.state) >= HAPPY_PATH.indexOf('HANDED_OVER');

  return (
    <div className="rounded-[10px] border border-line bg-surface p-4">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-sm font-medium text-text">{order.title}</div>
          <div className="mt-0.5 font-mono text-[11px] text-mute">{order.orderId} - {order.buyerMasked} - {order.pincode} - {order.paymentMode}{order.awb ? ` - ${order.awb}` : ''}</div>
        </div>
        <div className="text-right">
          <div className="font-mono text-sm text-text">{formatINR(order.sellingPricePaise * order.qty)}</div>
          <Tag tone={order.fulfilmentType === 'FBF' ? 'accent' : 'mute'}>{order.fulfilmentType}</Tag>
        </div>
      </div>

      {/* lifecycle progress */}
      <div className="mt-4 flex items-center gap-1">
        {HAPPY_PATH.map((st, i) => (
          <div key={st} className="flex flex-1 items-center gap-1">
            <span className={`h-2 w-2 shrink-0 rounded-full ${hpIndex >= 0 && i <= hpIndex ? 'bg-auto' : 'bg-line-strong'}`} title={STATE_LABEL[st]} />
            {i < HAPPY_PATH.length - 1 && <span className={`h-px flex-1 ${hpIndex >= 0 && i < hpIndex ? 'bg-auto' : 'bg-line'}`} />}
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex items-center justify-between">
        <span className="text-xs text-dim">State: <span className="text-text">{STATE_LABEL[order.state]}</span></span>
        {DISPATCH_STATES.includes(order.state) && <SlaBadge hours={hoursToCutoff(order.orderId)} />}
        {order.payoutEligible && <Tag tone="pos">payout-eligible</Tag>}
      </div>
      {hpIndex < 0 && <div className="mt-2 rounded-md border border-review bg-review-bg px-3 py-1.5 text-xs text-review">Exception path: {STATE_LABEL[order.state]}</div>}

      {/* artifacts */}
      <div className="mt-4 grid grid-cols-3 gap-2">
        <Artifact icon={<FileText size={13} />} label="Invoice + label" enabled={reachedPack} />
        <Artifact icon={<Package size={13} />} label="Manifest" enabled={reachedManifest} />
        <Artifact icon={<Truck size={13} />} label="Track AWB" enabled={!!order.awb} />
      </div>

      {order.flyer && (
        <div className="mt-3 rounded-md border border-line bg-surface-2 px-3 py-2 text-xs">
          <div className="mb-1 flex items-center justify-between"><span className="text-mute">Serialized flyer</span><span className="font-mono text-dim">{order.flyer.serial}</span></div>
          <div className="flex items-center justify-between text-dim"><span>Measured at pack station</span><span className="font-mono">{order.flyer.lxbxh} - {order.flyer.measuredWeightGrams}g</span></div>
          {order.flyer.hubWeightGrams != null && (
            <div className="mt-0.5 flex items-center justify-between"><span className="text-dim">Hub scan</span><span className={`font-mono ${order.flyer.weightDisputeFlagged ? 'text-escalate' : 'text-auto'}`}>{order.flyer.hubWeightGrams}g {order.flyer.weightDisputeFlagged ? `(+${order.flyer.hubWeightGrams - order.flyer.measuredWeightGrams}g -> dispute)` : 'matches flyer'}</span></div>
          )}
        </div>
      )}

      <ProvenanceBlock order={order} />

      {/* guarded actions */}
      <div className="mt-4">
        <div className="mb-2 text-[11px] uppercase tracking-wide text-mute">Legal next actions</div>
        {actions.length === 0 ? (
          <div className="rounded-md border border-line bg-surface-2 px-3 py-2 text-xs text-mute">Terminal state - no further actions.</div>
        ) : (
          <div className="space-y-2">
            {actions.map((st) => {
              const danger = st.startsWith('CANCELLED') || st === 'LOST_IN_TRANSIT' || st === 'RTO_INITIATED';
              return (
                <button key={st} onClick={() => advance(order.orderId, st)} className={`flex w-full items-center justify-between gap-2 rounded-[10px] border px-3 py-2 text-left ${danger ? 'border-line text-dim hover:border-escalate' : 'border-accent bg-accent-bg text-accent hover:opacity-90'}`}>
                  <span className="text-sm">{ACTION_LABEL[st]}</span>
                  <span className="flex items-center gap-2 text-[11px] text-mute">{SIDE_EFFECT[st] ?? ''}<ArrowRight size={13} /></span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// Trust & Quality Provenance (SPEC §10D) - an append-only quality record per order (no literal
// blockchain needed for the demo), warranty automation, an "Absolute Quality" metric, and an RFID
// option beyond the Flyer ID. RFID hardware + a literal chain are flagged production-direction.
function hash6(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16).padStart(8, '0').slice(0, 6);
}
function ProvenanceBlock({ order }: { order: Order }) {
  const reached = (st: OrderState) => HAPPY_PATH.indexOf(order.state) >= HAPPY_PATH.indexOf(st);
  const serial = order.flyer?.serial ?? order.orderId;
  const chain: [string, boolean][] = [
    ['Manufactured + QC passed', true],
    ['Packed + flyer-sealed', reached('PACKED')],
    ['Hub scan verified', reached('HUB_SCAN')],
    ['Delivered to buyer', reached('DELIVERED')],
  ];
  const aq = 96 + (order.orderId.charCodeAt(order.orderId.length - 1) % 4); // 96-99 Absolute Quality
  return (
    <div className="mt-3 rounded-md border border-line bg-surface-2 px-3 py-2 text-xs">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-mute">Quality &amp; provenance record <span className="text-dim">(append-only)</span></span>
        <span className="rounded border border-auto/40 bg-auto/10 px-1.5 py-0.5 font-mono text-[10px] text-auto">Absolute Quality {aq}</span>
      </div>
      <div className="space-y-0.5">
        {chain.map(([label, done], i) => {
          const prev = i === 0 ? serial : chain.slice(0, i).map((c) => c[0]).join('|') + serial;
          return (
            <div key={label} className="flex items-center justify-between">
              <span className={done ? 'text-dim' : 'text-mute opacity-50'}><span className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full ${done ? 'bg-auto' : 'bg-line-strong'}`} />{label}</span>
              {done && <span className="font-mono text-[10px] text-mute">#{hash6(prev + label)}</span>}
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex items-center justify-between border-t border-line pt-1.5">
        <span className="text-dim">Warranty: 12-mo active</span>
        <span className="text-mute">auto-redelivery on a warranty-period defect</span>
      </div>
      <div className="mt-1 text-[10px] text-mute">RFID tag enables bulk scan-and-dispatch + a buyer-facing un-tampered marker. Production-direction: RFID hardware + a literal immutable chain.</div>
    </div>
  );
}

function Artifact({ icon, label, enabled }: { icon: React.ReactNode; label: string; enabled: boolean }) {
  return (
    <div className={`flex items-center gap-1.5 rounded-md border px-2.5 py-2 text-xs ${enabled ? 'border-line bg-surface-2 text-dim' : 'border-line bg-surface text-mute opacity-50'}`}>
      {icon} {label}
    </div>
  );
}

function SlaBadge({ hours }: { hours: number }) {
  const tone = cutoffTone(hours);
  const cls = tone === 'breach' ? 'text-escalate' : tone === 'imminent' ? 'text-review' : 'text-mute';
  const label = tone === 'breach' ? `cutoff missed ${Math.abs(hours)}h` : `dispatch in ${hours}h`;
  return <span className={`font-mono text-[10px] ${cls}`}>{label}</span>;
}
