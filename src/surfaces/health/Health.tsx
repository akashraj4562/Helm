import { AlertTriangle, TrendingUp } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { iporFor, promiseFallout } from '../../lib/selectors';
import { buildDecision } from '../../lib/buildDecision';
import { computeLandedMargin } from '../../lib/landedMargin';
import { formatINR } from '../../lib/format';
import { DEMO_NOW } from '../../lib/util';
import { PageHeader, Tag } from '../../components/primitives';
import type { Provenance } from '../../types';

const meas = (): Provenance => ({ basis: 'measured', source: 'health', asOf: DEMO_NOW });
const proj = (c: number): Provenance => ({ basis: 'projected', confidence: c, source: 'health', asOf: DEMO_NOW });

type Metric = { name: string; val: string; thr: string; warn: boolean; up?: boolean };

function metricsFor(health: string): Metric[] {
  const lateDispatch = health === 'healthy' ? { val: '3.4%', warn: true } : { val: '4.6%', warn: true };
  return [
    { name: 'Cancellation rate', val: '0.8%', thr: '2.0%', warn: false },
    { name: 'Return rate', val: health === 'healthy' ? '12%' : '19%', thr: '15%', warn: health !== 'healthy' },
    { name: 'RTO rate', val: '4.1%', thr: '5.0%', warn: false },
    { name: 'Late-dispatch rate', val: lateDispatch.val, thr: '4.0%', warn: lateDispatch.warn, up: true },
    { name: 'Defect rate', val: '0.6%', thr: '1.0%', warn: false },
    { name: 'Response time', val: '2.1h', thr: '24h', warn: false },
  ];
}

export function Health() {
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const open = useStore((s) => s.openDecision);
  const seller = world.sellers.find((x) => x.sellerId === sellerId)!;
  const metrics = metricsFor(seller.health);
  const healthDec = world.decisions.find((d) => d.sellerId === sellerId && d.agentId === 'health');
  const addDecision = useStore((s) => s.addDecision);
  const ipor = iporFor(world.orders, sellerId);
  const fallout = promiseFallout(world.orders, sellerId);
  const preventableCount = fallout.filter((f) => f.preventable).length;
  const impactTotal = fallout.reduce((a, f) => a + f.impactPaise, 0);

  function tightenPolicy() {
    const lm = computeLandedMargin({ category: 'home', sellingPricePaise: 50000, qty: 1, weightGrams: 500, zone: 'ZONAL', returnPropensity: 0.1 });
    const d = buildDecision({
      sellerId, agentId: 'health', domainLabel: 'Account Health',
      title: 'Promote a Reliable-ATP promise gate to shadow',
      rationale: `${preventableCount} of the last ${fallout.length} promise-fallout events were preventable by reading Reliable ATP at confirm. Run a gate that blocks a promise when reliable ATP < qty, in shadow, to validate before going live.`,
      evidence: [
        { label: 'Preventable fallout', value: `${preventableCount} of ${fallout.length}`, provenance: meas() },
        { label: 'IPOR now', value: `${ipor.iporPct}%`, provenance: meas() },
        { label: 'Impact (LTV-loaded)', value: formatINR(impactTotal, { compact: true }), provenance: proj(0.85) },
      ],
      options: [{ optionId: 'opt-a', label: 'Promote gate to shadow', confidence: 0.88, landedMargin: lm, deltaPaise: Math.abs(impactTotal), reversible: true, lowValue: false, recommended: true }],
      recommendedOptionId: 'opt-a', writeBackTarget: 'Policy / shadow',
    });
    addDecision(d);
    open(d.decisionId);
  }

  return (
    <div>
      <PageHeader title="M12 - Performance & Account Health" sub="Each metric against its threshold, with the consequences spelled out. The Health agent predicts a breach ~48h out and drives a corrective plan before the metric drops." right={<Tag tone="accent">Account Health</Tag>} />

      <div className="mb-5 flex items-center gap-4 rounded-[10px] border border-line bg-surface px-4 py-3">
        <div>
          <div className="text-[11px] uppercase tracking-wide text-mute">Health score</div>
          <div className={`font-mono text-2xl font-semibold ${seller.healthScore >= 85 ? 'text-auto' : seller.healthScore >= 70 ? 'text-review' : 'text-escalate'}`}>{seller.healthScore}</div>
        </div>
        <div className="h-10 w-px bg-line" />
        <div>
          <div className="text-[11px] uppercase tracking-wide text-mute">North-Star - IPOR (perfect-order)</div>
          <div className={`font-mono text-2xl font-semibold ${ipor.iporPct >= 95 ? 'text-auto' : ipor.iporPct >= 90 ? 'text-review' : 'text-escalate'}`}>{ipor.iporPct}%</div>
        </div>
        <div className="h-10 w-px bg-line" />
        <div className="flex items-center gap-2 text-sm">
          <span className="text-mute">Tier</span><Tag tone="accent">{seller.tier}</Tag>
          <span className="ml-2 text-mute">Badge</span><Tag tone={seller.health === 'healthy' ? 'pos' : 'mute'}>{seller.health === 'healthy' ? 'Assured eligible' : 'not eligible'}</Tag>
        </div>
      </div>

      {/* 48h breach pre-emption */}
      {healthDec && (
        <div className="mb-6 flex items-start justify-between gap-4 rounded-[10px] border border-review bg-review-bg px-4 py-3">
          <div className="flex items-start gap-2">
            <AlertTriangle size={16} className="mt-0.5 text-review" />
            <div>
              <div className="text-sm font-medium text-text">Predicted breach in ~48h: late-dispatch rate</div>
              <div className="text-xs text-dim">Leading signals (cutoff misses + a marked holiday) project late-dispatch crossing 4.0%. A corrective plan across fulfilment + inventory prevents it before it lands.</div>
            </div>
          </div>
          <button onClick={() => open(healthDec.decisionId)} className="shrink-0 rounded-md bg-review px-3 py-1.5 text-xs font-medium text-white hover:opacity-90">Apply corrective plan</button>
        </div>
      )}

      <h2 className="mb-2 text-sm font-semibold text-text">Customer-Promise-Fallout ({fallout.length})</h2>
      <div className="mb-6 rounded-[10px] border border-line bg-surface p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <span className="text-xs text-dim">
            <span className="text-review">{preventableCount} of {fallout.length}</span> were preventable by Reliable ATP at confirm - total impact {formatINR(impactTotal, { compact: true })} (LTV-loaded).
          </span>
          <button onClick={tightenPolicy} className="shrink-0 rounded-md bg-review px-3 py-1.5 text-xs font-medium text-white hover:opacity-90">Promote Reliable-ATP gate to shadow</button>
        </div>
        <div className="space-y-1.5">
          {fallout.slice(0, 6).map((f) => (
            <div key={f.order.orderId} className="flex items-center justify-between gap-3 rounded-md border border-line bg-surface-2 px-3 py-2 text-xs">
              <span className="flex items-center gap-2">
                <span className="font-mono text-mute">{f.order.orderId}</span>
                <span className="text-dim">{f.mechanism.replaceAll('_', ' ')}</span>
                {f.firstTimeBuyer && <Tag tone="neg">first-time buyer</Tag>}
              </span>
              <span className="flex items-center gap-3">
                <span className="font-mono text-neg">{formatINR(f.impactPaise, { compact: true })}</span>
                {f.preventable ? <Tag tone="review">preventable</Tag> : <Tag tone="mute">not preventable</Tag>}
              </span>
            </div>
          ))}
          {fallout.length === 0 && <div className="text-xs text-mute">No promise-fallout in the window.</div>}
        </div>
      </div>

      <h2 className="mb-2 text-sm font-semibold text-text">Scorecard</h2>
      <div className="mb-6 grid grid-cols-3 gap-3">
        {metrics.map((m) => (
          <div key={m.name} className={`rounded-[10px] border bg-surface px-4 py-3 ${m.warn ? 'border-review' : 'border-line'}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs text-mute">{m.name}</span>
              {m.up && <TrendingUp size={13} className={m.warn ? 'text-review' : 'text-mute'} />}
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className={`font-mono text-xl font-semibold ${m.warn ? 'text-review' : 'text-auto'}`}>{m.val}</span>
              <span className="text-[11px] text-mute">/ {m.thr} threshold</span>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Consequences (linked, live)</h2>
          <div className="space-y-2 text-sm">
            {[['Event eligibility', seller.health === 'healthy' ? 'eligible' : 'locked', seller.health === 'healthy'], ['Search visibility', seller.health === 'healthy' ? 'full' : 'reduced', seller.health === 'healthy'], ['Payout', seller.payoutOnHold ? 'on hold' : 'normal', !seller.payoutOnHold], ['Suspension risk', seller.healthScore < 65 ? 'elevated' : 'low', seller.healthScore >= 65]].map(([k, v, ok]) => (
              <div key={k as string} className="flex items-center justify-between rounded-md border border-line bg-surface px-3 py-2">
                <span className="text-dim">{k}</span>
                <Tag tone={ok ? 'pos' : 'neg'}>{v as string}</Tag>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Improve</h2>
          <div className="space-y-2 rounded-[10px] border border-line bg-surface p-4 text-xs text-dim">
            <div>- Clear the cutoff-at-risk pick queue (M7) before today's cutoff.</div>
            <div>- Mark the upcoming public holiday as an operating day to protect the dispatch promise (M16).</div>
            <div>- Auto-reattempt NDRs to cut the RTO rate (M23).</div>
            {seller.health !== 'healthy' && <div className="text-review">- Account reinstatement / appeal flow available while at-risk.</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
