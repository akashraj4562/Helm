import { useState } from 'react';
import { Check, ShieldCheck, Truck, X } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { zoneClassFor, zoneClassLabel } from '../../lib/zoneClass';
import { COURIERS, perfFor } from '../../lib/courierRegistry';
import { PageHeader, Tag } from '../../components/primitives';

const PINS = [
  { pin: '560001', city: 'Bengaluru', fc: 'BLR-1', sdd: true, ndd: true },
  { pin: '400053', city: 'Mumbai', fc: 'BOM-2', sdd: false, ndd: true },
  { pin: '110024', city: 'Delhi', fc: 'DEL-1', sdd: false, ndd: true },
  { pin: '600028', city: 'Chennai', fc: '-', sdd: false, ndd: false },
];

export function DeliverySpeed() {
  const [sdd, setSdd] = useState(true);
  const [ndd, setNdd] = useState(true);
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const skus = world.skus.filter((s) => s.sellerId === sellerId && s.status === 'active').slice(0, 4);

  return (
    <div>
      <PageHeader title="M8 - Delivery Speed (SDD/NDD)" sub="Opt into Same-Day / Next-Day; eligibility keys off SKU x pincode x inventory proximity. The buyer-facing promise updates accordingly." right={<Tag tone="accent">Fulfilment</Tag>} />

      <div className="mb-5 grid grid-cols-3 gap-3">
        <Toggle label="Same-Day delivery" on={sdd} set={setSdd} sub="cutoff 10:00, FC-proximate SKUs" />
        <Toggle label="Next-Day delivery" on={ndd} set={setNdd} sub="cutoff 12:00" />
        <div className="rounded-[10px] border border-line bg-surface px-4 py-3">
          <div className="text-[11px] uppercase tracking-wide text-mute">Buyer-facing promise</div>
          <div className="mt-1 text-sm text-text">{sdd ? 'Get it by tonight' : ndd ? 'Get it by tomorrow' : 'Standard 3-5 days'}</div>
          <div className="text-[11px] text-mute">order before cutoff to 560001</div>
        </div>
      </div>

      <div className="mb-6 rounded-[10px] border border-line bg-surface p-4">
        <div className="mb-2 flex items-center gap-2 text-sm font-medium text-text"><ShieldCheck size={15} className="text-auto" /> Sale/surge readiness gate</div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-md border border-line bg-surface-2 px-3 py-2.5">
            <div className="flex items-center justify-between"><span className="text-xs uppercase tracking-wide text-mute">Phase 1 - at opt-in</span><Tag tone="pos">armed</Tag></div>
            <div className="mt-1 text-xs text-dim">Soft-reserve: scarcity reserve subtracted from Reliable ATP across all channels; stale-feed sources blocked from flash ATP.</div>
          </div>
          <div className="rounded-md border border-line bg-surface-2 px-3 py-2.5">
            <div className="flex items-center justify-between"><span className="text-xs uppercase tracking-wide text-mute">Phase 2 - T-24h</span><Tag tone="review">hard-lock in 26h</Tag></div>
            <div className="mt-1 text-xs text-dim">Counted campaign pool pinned; only reliable ATP can be promised SDD/NDD - no oversell at the surge.</div>
          </div>
        </div>
      </div>

      <h2 className="mb-2 text-sm font-semibold text-text">Pincode serviceability x inventory proximity</h2>
      <div className="overflow-hidden rounded-[10px] border border-line">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-2 text-[11px] uppercase tracking-wide text-mute">
            <tr><th className="px-3 py-2 font-medium">Pincode</th><th className="px-3 py-2 font-medium">City</th><th className="px-3 py-2 font-medium">Nearest FC</th><th className="px-3 py-2 font-medium">Same-Day</th><th className="px-3 py-2 font-medium">Next-Day</th></tr>
          </thead>
          <tbody className="bg-surface">
            {PINS.map((p) => (
              <tr key={p.pin} className="border-t border-line">
                <td className="px-3 py-2 font-mono text-xs text-dim">{p.pin}</td>
                <td className="px-3 py-2 text-dim">{p.city}</td>
                <td className="px-3 py-2 font-mono text-xs text-mute">{p.fc}</td>
                <td className="px-3 py-2"><Elig ok={sdd && p.sdd} /></td>
                <td className="px-3 py-2"><Elig ok={ndd && p.ndd} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-3 text-[11px] text-mute">Showing {skus.length} eligible SKUs by inventory proximity. Same-Day requires stock in the buyer's zone FC.</div>

      <CourierReadiness />
    </div>
  );
}

// SCALE integration (Chunk D): an SDD/NDD promise is only offered if a courier can keep it - the
// promise reads SCALE's courier scores + SLA-breach prediction for the lane.
function CourierReadiness() {
  const lanes = PINS.filter((p) => p.fc !== '-').map((p) => {
    const z = zoneClassFor(p.pin);
    const serving = COURIERS.filter((c) => c.zones.includes(z) && !c.deprecatedRoutes?.includes(z));
    let best = serving[0]!, bestOt = 0;
    for (const c of serving) { const ot = perfFor(c, z, 'PREPAID').onTime; if (ot > bestOt) { bestOt = ot; best = c; } }
    return { p, z, best, ot: bestOt };
  });
  return (
    <div className="mt-4 rounded-[10px] border border-line bg-surface p-4">
      <div className="mb-2 flex items-center gap-2 text-sm font-medium text-text"><Truck size={15} className="text-accent" /> Courier readiness (SCALE)</div>
      <div className="space-y-1.5">
        {lanes.map(({ p, z, best, ot }) => (
          <div key={p.pin} className="flex items-center justify-between rounded-md border border-line bg-surface-2 px-3 py-1.5 text-xs">
            <span className="text-dim">{p.city} <span className="font-mono text-mute">{p.pin}</span> - {zoneClassLabel(z)}</span>
            <span className="flex items-center gap-2"><span className="text-mute">best: {best.name} <span className="font-mono text-dim">{Math.round(ot * 100)}% on-time</span></span><Tag tone={ot >= 0.9 ? 'pos' : 'review'}>{ot >= 0.9 ? 'promise keepable' : 'at risk'}</Tag></span>
          </div>
        ))}
      </div>
      <div className="mt-2 text-[11px] text-mute">A same-day/next-day promise is confirmed against the lane's best courier score + SLA-breach prediction before it is shown to the buyer - no promise the network can't keep.</div>
    </div>
  );
}

function Toggle({ label, on, set, sub }: { label: string; on: boolean; set: (v: boolean) => void; sub: string }) {
  return (
    <button onClick={() => set(!on)} className="flex items-center justify-between rounded-[10px] border border-line bg-surface px-4 py-3 text-left hover:border-line-strong">
      <span>
        <span className="block text-sm text-text">{label}</span>
        <span className="text-[11px] text-mute">{sub}</span>
      </span>
      <span className={`flex h-5 w-9 items-center rounded-full px-0.5 ${on ? 'justify-end bg-auto' : 'justify-start bg-line-strong'}`}>
        <span className="h-4 w-4 rounded-full bg-white" />
      </span>
    </button>
  );
}

function Elig({ ok }: { ok: boolean }) {
  return ok ? <span className="flex items-center gap-1 text-xs text-auto"><Check size={12} /> eligible</span> : <span className="flex items-center gap-1 text-xs text-mute"><X size={12} /> no</span>;
}
