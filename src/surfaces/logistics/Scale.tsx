import { useState } from 'react';
import { AlertTriangle, Truck, Activity, ClipboardList } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { scaleWorld } from '../../lib/courierSeed';
import { slaRiskQueue, SMART_TAG_LABEL } from '../../lib/slaRisk';
import { deviationAlert } from '../../lib/courierLearn';
import { zoneClassLabel } from '../../lib/zoneClass';
import { COURIERS, codRtoThreshold, perfFor } from '../../lib/courierRegistry';
import { formatINR } from '../../lib/format';
import { PageHeader, Stat, Tag } from '../../components/primitives';
import type { Courier, Severity, ZoneClass } from '../../types';

const ZONES: ZoneClass[] = ['metro', 'tier2_direct', 'tier2_relay', 'tier3'];
const SEV_TONE: Record<Severity, 'neg' | 'review' | 'pos'> = { high: 'neg', med: 'review', low: 'pos' };
const sevColor = (s: Severity) => (s === 'high' ? 'var(--escalate)' : s === 'med' ? 'var(--review)' : 'var(--auto)');

export function Scale() {
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const w = scaleWorld();
  const dev = deviationAlert();
  const queue = slaRiskQueue(world.orders, sellerId);
  const high = queue.filter((q) => q.risk.severity === 'high').length;
  const openExc = w.exceptions.filter((e) => e.status !== 'auto_recovered').length;

  return (
    <div>
      <PageHeader title="Logistics - SCALE" sub="Smart Courier Allocation Engine: courier scores, SLA-breach risk, exception recovery, and the routing decision log - the one engine behind every dispatch, governed like every other decision." right={<Tag tone="accent">Logistics / Courier</Tag>} />

      <div className="mb-5 grid grid-cols-4 gap-3">
        <Stat label="Couriers scored" value={String(w.couriers.length)} sub="per lane x payment x SKU" />
        <Stat label="SLA-risk orders" value={String(queue.length)} accent={high ? 'text-escalate' : 'text-auto'} sub={`${high} high`} />
        <Stat label="Exceptions open" value={String(openExc)} accent={openExc ? 'text-review' : 'text-auto'} sub={`${w.exceptions.length - openExc} auto-recovered`} />
        <Stat label="SLA violations (7d)" value={String(w.slaContracts.reduce((a, c) => a + c.violations, 0))} sub="penalise the scorecard" />
      </div>

      {/* Learn-loop deviation alert */}
      <div className="mb-5 flex items-center gap-3 rounded-[10px] border border-review bg-review-bg px-4 py-3">
        <Activity size={16} className="shrink-0 text-review" />
        <div className="text-sm text-dim">
          <span className="font-medium text-text">Feedback loop reweighted {dev.name}</span> - rolling RTO {Math.round(dev.latestRate * 100)}% crossed the {dev.thresholdPct}% downgrade threshold today. Its score is auto-penalised and it drops in routing until it recovers (auto-restored on a {Math.round(dev.thresholdPct - 6)}% sustained recovery).
        </div>
      </div>

      {/* Courier scorecards (tiered: face = composite + trend + worst sub-factor; expand = per-zone matrix) */}
      <h3 className="mb-2 text-sm font-semibold text-text">Courier scorecards</h3>
      <div className="mb-6 grid grid-cols-3 gap-3">
        {w.couriers.map((c) => <Scorecard key={c.id} c={c} sellerId={sellerId} />)}
      </div>

      {/* SLA-risk monitor (grouped by severity) */}
      <h3 className="mb-2 text-sm font-semibold text-text">SLA-risk monitor</h3>
      <div className="mb-6 space-y-3">
        {(['high', 'med', 'low'] as Severity[]).map((sev) => {
          const items = queue.filter((q) => q.risk.severity === sev);
          if (items.length === 0) return null;
          return (
            <div key={sev} className="rounded-[10px] border border-line bg-surface">
              <div className="flex items-center gap-2 border-b border-line px-4 py-2">
                <span className="h-2 w-2 rounded-full" style={{ background: sevColor(sev) }} />
                <span className="text-sm font-medium text-text capitalize">{sev}</span>
                <span className="font-mono text-xs text-mute">{items.length}</span>
              </div>
              <div className="divide-y divide-line">
                {items.slice(0, sev === 'high' ? 6 : 3).map(({ order, risk }) => (
                  <div key={order.orderId} className="flex items-center justify-between px-4 py-2">
                    <span className="min-w-0"><span className="block truncate text-sm text-dim">{order.title}</span><span className="font-mono text-[11px] text-mute">{order.orderId} - {order.buyerMasked} - {order.awb ?? 'no AWB'}</span></span>
                    <Tag tone={SEV_TONE[risk.severity]}>{SMART_TAG_LABEL[risk.tag]}</Tag>
                  </div>
                ))}
                {items.length > (sev === 'high' ? 6 : 3) && <div className="px-4 py-1.5 text-[11px] text-mute">+{items.length - (sev === 'high' ? 6 : 3)} more</div>}
              </div>
            </div>
          );
        })}
        {queue.length === 0 && <div className="rounded-[10px] border border-line bg-surface px-4 py-6 text-center text-xs text-mute">No SLA-risk orders in flight.</div>}
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Exceptions & recovery */}
        <div>
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-text"><AlertTriangle size={14} className="text-review" /> Exception &amp; recovery</h3>
          <div className="space-y-2">
            {w.exceptions.map((e) => (
              <div key={e.id} className="rounded-[10px] border border-line bg-surface p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-dim">{e.orderId} - {e.pattern.replace(/_/g, ' ')}</span>
                  <Tag tone={e.status === 'auto_recovered' ? 'pos' : e.status === 'escalated' ? 'neg' : 'review'}>{e.status.replace(/_/g, ' ')}</Tag>
                </div>
                <div className="mt-1.5 text-[11px] text-mute">{e.interventions.join(' -> ')} ({e.attempts} attempts{e.status === 'escalated' ? ', escalated to human after 3 self-resolves' : ''})</div>
              </div>
            ))}
          </div>
        </div>

        {/* Routing decision log / explainability */}
        <div>
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-text"><ClipboardList size={14} className="text-accent" /> Routing decision log</h3>
          <div className="space-y-2">
            {w.decisionLogs.map((l) => (
              <div key={l.id} className="rounded-[10px] border border-line bg-surface p-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-1.5 text-dim"><Truck size={12} className="text-mute" /> {l.orderId} -&gt; {l.chosenCourierId}</span>
                  <span className="flex items-center gap-2 font-mono text-[11px] text-mute">{l.paymentMode} - {zoneClassLabel(l.zoneClass)}{l.override && <Tag tone="review">override</Tag>}</span>
                </div>
                <div className="mt-1 text-[11px] text-mute">{l.rationale}</div>
                <div className="mt-1 flex items-center gap-3 font-mono text-[10px] text-dim"><span>score {l.chosenScore.toFixed(2)}{l.runnerUpId ? ` vs ${l.runnerUpId} ${l.runnerUpScore?.toFixed(2)}` : ''}</span><span>{l.addressType}</span><span>exp. {formatINR(l.expectedLandedCostPaise, { compact: true })}</span></div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <ContractsAndRules />
    </div>
  );
}

// SLA smart contracts (feature 8) + payment-aware (3) + SKU-sensitive (6) routing - the rest of the
// feature train, navigable + seeded.
function ContractsAndRules() {
  const w = scaleWorld();
  const codThreshold = codRtoThreshold('fashion', 'tier3', false);
  const tier3 = COURIERS.filter((c) => c.zones.includes('tier3'));
  return (
    <div className="mt-6 grid grid-cols-2 gap-6">
      <div>
        <h3 className="mb-2 text-sm font-semibold text-text">SLA commitment smart contracts</h3>
        <div className="overflow-hidden rounded-[10px] border border-line">
          <div className="grid grid-cols-[1.4fr_1fr_0.6fr_0.8fr] gap-2 border-b border-line bg-surface-2 px-3 py-1.5 text-[10px] uppercase tracking-wide text-mute"><span>Courier</span><span>Zone SLA</span><span>Viol.</span><span>Penalty</span></div>
          {w.slaContracts.map((c) => (
            <div key={c.id} className="grid grid-cols-[1.4fr_1fr_0.6fr_0.8fr] gap-2 border-b border-line bg-surface px-3 py-1.5 text-xs last:border-0">
              <span className="text-dim">{COURIERS.find((x) => x.id === c.courierId)?.name}</span>
              <span className="text-mute">{zoneClassLabel(c.zoneClass)} {c.slaDays}d</span>
              <span className={`font-mono ${c.violations ? 'text-escalate' : 'text-mute'}`}>{c.violations}</span>
              <span className="font-mono text-dim">{c.scorecardPenalty ? `-${c.scorecardPenalty.toFixed(2)}` : '-'}</span>
            </div>
          ))}
        </div>
        <div className="mt-1 text-[11px] text-mute">A breach is a ledger entry that penalises the courier scorecard. A seller payout-penalty from a contract is a one-way door -&gt; review.</div>
      </div>

      <div className="space-y-4">
        <div>
          <h3 className="mb-2 text-sm font-semibold text-text">Payment-aware routing - COD-RTO gate</h3>
          <div className="rounded-[10px] border border-line bg-surface p-3 text-xs">
            <div className="mb-2 text-mute">Tier-3 / fashion / COD - the gate blocks couriers with RTO above <span className="font-mono text-dim">{Math.round(codThreshold * 100)}%</span></div>
            <div className="space-y-1">
              {tier3.map((c) => {
                const rto = perfFor(c, 'tier3', 'COD').rtoRate;
                const blocked = rto > codThreshold || c.deprecatedRoutes?.includes('tier3');
                return <div key={c.id} className="flex items-center justify-between"><span className="text-dim">{c.name}</span><span className="flex items-center gap-2"><span className="font-mono text-mute">RTO {Math.round(rto * 100)}%</span><Tag tone={blocked ? 'neg' : 'pos'}>{blocked ? 'blocked' : 'eligible'}</Tag></span></div>;
              })}
            </div>
            <div className="mt-2 text-[10px] text-mute">RTO-insurance can opt a risky courier back in (one-way door -&gt; review).</div>
          </div>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-semibold text-text">SKU-sensitive routing - fragile / high-value</h3>
          <div className="rounded-[10px] border border-line bg-surface p-3 text-xs">
            <div className="mb-2 text-mute">Fragile / high-value SKUs route only through damage-compliant couriers (excluded, not low-scored).</div>
            <div className="flex flex-wrap gap-1.5">
              {COURIERS.map((c) => <Tag key={c.id} tone={c.capabilities.includes('fragile') ? 'pos' : 'mute'}>{c.name} {c.capabilities.includes('fragile') ? 'OK' : 'excluded'}</Tag>)}
            </div>
            <div className="mt-2 text-[10px] text-mute">Excluding a non-compliant courier avoids the damage cost (~0.6 x order value at the damage rate).</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Scorecard({ c, sellerId }: { c: Courier; sellerId: string }) {
  const [open, setOpen] = useState(false);
  void sellerId;
  const head = perfFor(c, 'metro', 'PREPAID');
  const composite = scaleWorld().scorecards.filter((s) => s.courierId === c.id);
  const avg = composite.reduce((a, s) => a + s.score, 0) / Math.max(1, composite.length);
  const trend = composite.find((s) => s.zoneClass === 'metro' && s.paymentMode === 'PREPAID')?.trend7d ?? 0;
  const worst = [...(composite[0]?.subFactors ?? [])].sort((a, b) => a.value - b.value)[0];

  return (
    <div className={`rounded-[10px] border bg-surface p-3 ${c.penalized ? 'border-review' : 'border-line'}`}>
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm font-medium text-text">{c.name}{c.penalized && <Tag tone="review">penalised</Tag>}</span>
        <span className="font-mono text-sm text-auto">{avg.toFixed(2)}</span>
      </div>
      <div className="mt-1 flex items-center gap-2 text-[11px] text-mute">
        <span className={trend < 0 ? 'text-escalate' : 'text-auto'}>{trend >= 0 ? '+' : ''}{(trend * 100).toFixed(0)}% 7d</span>
        <span>- COD T+{c.codRemittanceLagDays}</span>
        {c.capabilities.includes('fragile') && <span className="text-accent">fragile-ok</span>}
      </div>
      {worst && <div className="mt-1 text-[10px] text-mute">weakest: {worst.label} {worst.value.toFixed(2)}</div>}
      <button onClick={() => setOpen((v) => !v)} className="mt-2 text-[10px] text-accent hover:underline">{open ? 'hide' : 'per-zone scores'}</button>
      {open && (
        <div className="mt-1.5 space-y-0.5">
          {ZONES.filter((z) => c.zones.includes(z)).map((z) => {
            const p = perfFor(c, z, 'COD');
            return <div key={z} className="flex items-center justify-between font-mono text-[10px] text-dim"><span>{zoneClassLabel(z)}</span><span>RTO {Math.round(p.rtoRate * 100)}% - on-time {Math.round(p.onTime * 100)}%</span></div>;
          })}
          <div className="pt-0.5 text-[10px] text-mute">deprecated: {c.deprecatedRoutes?.map(zoneClassLabel).join(', ') || 'none'} - vs head on-time {Math.round(head.onTime * 100)}%</div>
        </div>
      )}
    </div>
  );
}
