import { useState } from 'react';
import { CalendarOff, Sparkles, Truck, Lock } from 'lucide-react';
import { PageHeader, Tag } from '../../components/primitives';
import { DEFAULT_ROUTING_RULE } from '../../lib/courierSeed';
import { COURIERS } from '../../lib/courierRegistry';

export function Settings() {
  const [storeOff, setStoreOff] = useState(false);
  const [operate, setOperate] = useState(false);

  return (
    <div>
      <PageHeader title="M16 - Account Settings & Operations Calendar" sub="Holidays, working hours and the operating-day override. Marking a holiday extends the dispatch promise rather than hiding your listings." right={<Tag tone="accent">Settings</Tag>} />

      <div className="grid grid-cols-2 gap-6">
        <div className="space-y-4">
          <div className="rounded-[10px] border border-line bg-surface p-4">
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-text"><CalendarOff size={15} className="text-review" /> Mark a holiday</div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <Field label="From" value="05 Jul 2026" />
              <Field label="To" value="07 Jul 2026" />
            </div>
            <div className="mt-2 text-[11px] text-mute">Mark at least 2 days in advance. Dispatch promise extends by the holiday length; listings stay visible.</div>
            <label className="mt-3 flex items-center justify-between rounded-md border border-line bg-surface-2 px-3 py-2 text-xs">
              <span className="text-dim">Store off (listings inactive) - stronger</span>
              <button onClick={() => setStoreOff((v) => !v)} className={`flex h-4 w-8 items-center rounded-full px-0.5 ${storeOff ? 'justify-end bg-escalate' : 'justify-start bg-line-strong'}`}><span className="h-3 w-3 rounded-full bg-white" /></button>
            </label>
          </div>

          <div className="rounded-[10px] border border-accent bg-surface p-4">
            <div className="mb-1 text-sm font-medium text-text">Operating-day override</div>
            <p className="text-xs text-mute">Mark a default off-day or public holiday as an operating day so dispatch continues and the buyer promise reflects it.</p>
            <label className="mt-3 flex items-center justify-between rounded-md border border-line bg-surface-2 px-3 py-2 text-sm">
              <span className="text-dim">Operate this Sunday (06 Jul)</span>
              <button onClick={() => setOperate((v) => !v)} className={`flex h-5 w-9 items-center rounded-full px-0.5 ${operate ? 'justify-end bg-auto' : 'justify-start bg-line-strong'}`}><span className="h-4 w-4 rounded-full bg-white" /></button>
            </label>
            <div className="mt-2 flex items-start gap-2 rounded-md border border-line bg-surface-2 px-3 py-2 text-[11px] text-dim">
              <Sparkles size={13} className="mt-0.5 text-projected" /> Recommended: 12 pending orders + a ~Rs 18,400 cash impact favour operating. Health agent: protects late-dispatch rate.
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-[10px] border border-line bg-surface p-4">
            <div className="mb-2 text-sm font-medium text-text">Working hours</div>
            <div className="space-y-1 text-xs">
              {[['Mon-Fri', '09:00 - 19:00'], ['Saturday', '10:00 - 16:00'], ['Sunday', 'weekly off']].map(([d, h]) => (
                <div key={d} className="flex items-center justify-between border-b border-line pb-1 last:border-0"><span className="text-mute">{d}</span><span className="text-dim">{h}</span></div>
              ))}
            </div>
          </div>
          <div className="rounded-[10px] border border-line bg-surface p-4 text-sm">
            <div className="mb-2 font-medium text-text">Pickup addresses</div>
            <div className="text-xs text-dim">Kanha Lifestyle, Koramangala, Bengaluru 560034 <span className="ml-1 text-mute">(default)</span></div>
            <div className="mt-3 mb-2 font-medium text-text">Notifications</div>
            <div className="flex flex-wrap gap-1.5">{['Orders', 'Payouts', 'Health', 'Claims'].map((t) => <Tag key={t} tone="accent">{t}</Tag>)}</div>
          </div>
        </div>
      </div>

      <RoutingConfig />
    </div>
  );
}

// SCALE merchant routing config (REVIEW-SCALE §3 surfaces). Sliders tune freely within the gates;
// hard bans / sub-threshold whitelisting / RTO-insurance are one-way doors -> review.
function RoutingConfig() {
  const rule = DEFAULT_ROUTING_RULE;
  const [w, setW] = useState(rule.weights);
  const [rtoIns, setRtoIns] = useState(rule.rtoInsurance);
  const name = (id: string) => COURIERS.find((c) => c.id === id)?.name ?? id;
  return (
    <div className="mt-6 rounded-[10px] border border-line bg-surface p-4">
      <div className="mb-1 flex items-center gap-2 text-sm font-medium text-text"><Truck size={15} className="text-accent" /> Courier routing config (SCALE)</div>
      <p className="mb-3 text-xs text-mute">Config-driven via the Policy Engine. Sliders tune freely within the gates; hard bans, sub-threshold whitelisting, and RTO-insurance are one-way doors that route to review.</p>
      <div className="grid grid-cols-2 gap-6">
        <div>
          <div className="mb-2 text-xs font-medium text-dim">Preference weights (cost / SLA / RTO)</div>
          {(['cost', 'sla', 'rto'] as const).map((k) => (
            <label key={k} className="mb-2 block">
              <div className="flex justify-between text-[11px] text-mute"><span className="uppercase">{k}</span><span className="font-mono text-dim">{Math.round(w[k] * 100)}%</span></div>
              <input type="range" min={0} max={100} value={Math.round(w[k] * 100)} onChange={(e) => setW((s) => ({ ...s, [k]: Number(e.target.value) / 100 }))} className="w-full accent-accent" />
            </label>
          ))}
          <div className="mt-2 text-[11px] text-mute">Whitelisted: {rule.whitelist.map(name).join(', ')}. SKU pref: {rule.skuPrefs.map((p) => `${p.sku} -> ${name(p.courierId)}`).join('; ')}.</div>
        </div>
        <div className="space-y-2">
          <div className="mb-1 text-xs font-medium text-dim">One-way-door controls</div>
          <OneWayDoor label="Hard-ban a courier for a zone" note="Removes a courier from a zone entirely - hard to reverse." />
          <OneWayDoor label="Whitelist a sub-threshold courier" note="Forces a courier below the global score floor." />
          <div className="flex items-center justify-between rounded-md border border-review bg-review-bg px-3 py-2 text-xs">
            <span className="flex items-center gap-1.5 text-dim"><Lock size={12} className="text-review" /> RTO-insurance opt-in <Tag tone="review">review</Tag></span>
            <button onClick={() => setRtoIns((v) => !v)} className={`flex h-4 w-8 items-center rounded-full px-0.5 ${rtoIns ? 'justify-end bg-review' : 'justify-start bg-line-strong'}`}><span className="h-3 w-3 rounded-full bg-white" /></button>
          </div>
        </div>
      </div>
    </div>
  );
}

function OneWayDoor({ label, note }: { label: string; note: string }) {
  return (
    <div className="rounded-md border border-review bg-review-bg px-3 py-2">
      <div className="flex items-center justify-between text-xs"><span className="flex items-center gap-1.5 text-dim"><Lock size={12} className="text-review" /> {label}</span><Tag tone="review">review</Tag></div>
      <div className="mt-0.5 text-[10px] text-mute">{note} Tapping opens a confirmation -&gt; routes to review.</div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return <div><div className="mb-1 text-[11px] uppercase tracking-wide text-mute">{label}</div><div className="rounded-md border border-line bg-surface-2 px-3 py-1.5 text-sm text-dim">{value}</div></div>;
}
