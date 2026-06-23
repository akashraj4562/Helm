import { useStore } from '../store/useStore';
import { buildDecision } from '../lib/buildDecision';
import { computeLandedMargin } from '../lib/landedMargin';
import { recommendCourier, ROLLING_MODEL } from '../lib/courierEngine';
import { zoneClassFor } from '../lib/zoneClass';
import { formatINR } from '../lib/format';
import { DEMO_NOW } from '../lib/util';
import { PageHeader, Stat, Tag } from '../components/primitives';
import type { DecisionOption, Provenance } from '../types';

const DISCOUNT = 0.2;
const FLOOR_MARGIN = 0.12;
const UPLIFT = 0.18; // illustrative unit uplift on a sale

export function Simulate() {
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const addDecision = useStore((s) => s.addDecision);
  const openDecision = useStore((s) => s.openDecision);
  const active = world.skus.filter((s) => s.sellerId === sellerId && s.status === 'active');

  const evals = active.map((s) => {
    const salePrice = Math.round(s.pricePaise * (1 - DISCOUNT));
    const m = computeLandedMargin({ category: s.category, sellingPricePaise: salePrice, qty: 1, weightGrams: s.weightGrams, zone: s.zone, returnPropensity: s.returnPropensity });
    return { sku: s, salePrice, net: m.netPaise, revenue: m.revenuePaise, marginPct: m.marginPct };
  });
  const headroom = evals.filter((e) => e.marginPct >= FLOOR_MARGIN);

  const blended = (rows: typeof evals) => {
    const rev = rows.reduce((a, e) => a + e.revenue, 0);
    const net = rows.reduce((a, e) => a + e.net, 0);
    return { rev, net, pct: rev ? net / rev : 0 };
  };
  const all = blended(evals);
  const head = blended(headroom);
  const gmvLift = Math.round(head.rev * UPLIFT);

  function optIn() {
    const p = (basis: 'measured' | 'projected', c?: number): Provenance => ({ basis, confidence: c, source: 'simulate', asOf: DEMO_NOW });
    const lm = computeLandedMargin({ category: 'fashion', sellingPricePaise: 119900, qty: 1, weightGrams: 400, zone: 'ZONAL', returnPropensity: 0.18 });
    const options: DecisionOption[] = [
      { optionId: 'opt-a', label: `Opt the ${headroom.length} headroom SKUs in at 20% off`, confidence: 0.82, landedMargin: lm, deltaPaise: gmvLift, reversible: true, lowValue: false, recommended: true },
      { optionId: 'opt-b', label: 'Opt all SKUs in (drops below the 12% floor)', confidence: 0.4, landedMargin: lm, deltaPaise: Math.round(gmvLift * 0.5), reversible: true, lowValue: false },
      { optionId: 'opt-c', label: 'Skip this event', confidence: 0.5, landedMargin: lm, deltaPaise: 0, reversible: true, lowValue: true },
    ];
    const d = buildDecision({
      sellerId, agentId: 'growth', domainLabel: 'Promotions / Events',
      title: `Opt ${headroom.length} SKUs into the Festive Sale at 20% off`,
      rationale: 'Only SKUs that hold >= 12% landed margin after the cut are included; the rest are excluded automatically. Opting a category into a sale routes to review.',
      evidence: [
        { label: 'SKUs with headroom', value: `${headroom.length} of ${evals.length}`, provenance: p('measured') },
        { label: 'Blended landed margin', value: `${Math.round(head.pct * 100)}%`, provenance: p('projected', 0.82) },
        { label: 'Projected GMV lift', value: formatINR(gmvLift, { compact: true }), provenance: p('projected', 0.78) },
      ],
      options, recommendedOptionId: 'opt-a', writeBackTarget: 'Promotions / Events',
    });
    addDecision(d);
    openDecision(d.decisionId);
  }

  return (
    <div>
      <PageHeader title="Simulate" sub="Screening-grade what-ifs on the live landed-margin engine. Opt the catalog into the next Festive Sale at 20% off - what survives the floor?" />

      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-[10px] border border-line bg-surface p-4">
          <div className="mb-1 text-sm font-medium text-text">Opt ALL {evals.length} SKUs at 20% off</div>
          <div className="mb-3 text-xs text-mute">Naive: discount everything.</div>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Blended landed margin" value={`${Math.round(all.pct * 100)}%`} accent={all.pct < FLOOR_MARGIN ? 'text-escalate' : 'text-text'} />
            <Stat label="Below floor" value={String(evals.length - headroom.length)} sub={`of ${evals.length} SKUs`} accent="text-escalate" />
          </div>
        </div>

        <div className="rounded-[10px] border border-auto bg-surface p-4">
          <div className="mb-1 flex items-center gap-2 text-sm font-medium text-text">
            Opt only the {headroom.length} with headroom <Tag tone="pos">recommended</Tag>
          </div>
          <div className="mb-3 text-xs text-mute">Only SKUs that hold &gt;= 12% landed margin after the cut.</div>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Blended landed margin" value={`${Math.round(head.pct * 100)}%`} accent="text-auto" />
            <Stat label="Projected GMV lift" value={formatINR(gmvLift, { compact: true })} sub={`+${Math.round(UPLIFT * 100)}% units`} accent="text-pos" />
          </div>
          <button onClick={optIn} className="mt-3 w-full rounded-[10px] bg-accent py-2 text-sm font-medium text-white hover:opacity-90">Opt the {headroom.length} headroom SKUs in -&gt; review</button>
        </div>
      </div>

      <div className="mt-4 rounded-[10px] border border-line bg-surface-2 px-4 py-3 text-xs text-dim">
        <span className="font-medium text-text">Sale-event war room:</span> opting in also pre-positions inventory to zone FCs, lifts the ad budget on the included SKUs, and shifts the payout forecast - all modelled against your working capital in Cash.
      </div>

      <div className="mt-5 rounded-[10px] border border-line bg-surface-2 px-4 py-3">
        <div className="mb-1 text-[11px] uppercase tracking-wide text-mute">Assumptions &amp; caveats (screening-grade)</div>
        <ul className="list-disc space-y-0.5 pl-5 text-xs text-dim">
          <li>Unit uplift of +{Math.round(UPLIFT * 100)}% is a projected elasticity estimate, not measured - treat as directional.</li>
          <li>Floor set at {Math.round(FLOOR_MARGIN * 100)}% landed margin; SKUs below it are excluded automatically.</li>
          <li>Landed margin includes commission, shipping, GST, TCS/TDS, returns-risk and working-capital cost - same engine as payouts.</li>
          <li>Cannibalisation and ad-lift interactions are not modelled at this depth.</li>
        </ul>
      </div>

      <RoutingAbSandbox sellerId={sellerId} />
    </div>
  );
}

// SCALE routing A-B sandbox (Chunk D): static cheapest-freight default vs SCALE's ML routing
// (rolling-window model). A real comparison via the CourierModel seam, not a display toggle.
function RoutingAbSandbox({ sellerId }: { sellerId: string }) {
  const world = useStore((s) => s.world);
  const addDecision = useStore((s) => s.addDecision);
  const openDecision = useStore((s) => s.openDecision);

  const orders = world.orders.filter((o) => o.sellerId === sellerId && o.paymentMode === 'COD').slice(0, 16);
  let evaluated = 0, differ = 0, saved = 0;
  for (const o of orders) {
    const sku = world.skus.find((s) => s.sku === o.sku);
    const ml = recommendCourier(o, { zoneClass: zoneClassFor(o.pincode), paymentMode: 'COD', sensitivity: sku?.sensitivity ?? 'standard', category: o.category, firstTimeBuyer: false }, [], ROLLING_MODEL);
    if (!ml.recommended || !ml.cheapestByFreight) continue;
    evaluated++;
    if (ml.recommended.courier.id !== ml.cheapestByFreight.courier.id) { differ += 1; saved += ml.expectedSavingPaise; }
  }

  function promote() {
    const lm = computeLandedMargin({ category: 'home', sellingPricePaise: 60000, qty: 1, weightGrams: 500, zone: 'NATIONAL', returnPropensity: 0.12 });
    const options: DecisionOption[] = [
      { optionId: 'opt-a', label: 'Promote SCALE ML routing to live (from shadow)', confidence: 0.85, landedMargin: lm, deltaPaise: saved, reversible: true, lowValue: false, recommended: true },
      { optionId: 'opt-b', label: 'Keep the static cheapest-freight default', confidence: 0.4, landedMargin: lm, deltaPaise: 0, reversible: true, lowValue: true },
    ];
    const d = buildDecision({
      sellerId, agentId: 'logistics', domainLabel: 'Logistics / courier (SCALE)',
      title: 'Promote SCALE ML routing to production (shadow -> live)',
      rationale: `Across ${evaluated} COD orders, the ML model routed differently from the cheapest-freight default on ${differ}, avoiding ${formatINR(saved, { compact: true })} of expected RTO/SLA cost. A routing-model change affecting many orders routes to review.`,
      evidence: [
        { label: 'Orders evaluated (shadow)', value: String(evaluated), provenance: { basis: 'measured', source: 'simulate', asOf: DEMO_NOW } },
        { label: 'Routing differed', value: `${differ} orders`, provenance: { basis: 'measured', source: 'simulate', asOf: DEMO_NOW } },
        { label: 'Expected RTO/SLA cost avoided', value: formatINR(saved, { compact: true }), provenance: { basis: 'projected', confidence: 0.8, source: 'scale', asOf: DEMO_NOW } },
      ],
      options, recommendedOptionId: 'opt-a', writeBackTarget: 'Policy / routing rules',
    });
    addDecision(d);
    openDecision(d.decisionId);
  }

  return (
    <div className="mt-5">
      <h2 className="mb-2 text-sm font-semibold text-text">Routing A-B sandbox (SCALE)</h2>
      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-[10px] border border-line bg-surface p-4">
          <div className="mb-1 text-sm font-medium text-text">Static default <Tag tone="mute">cheapest freight</Tag></div>
          <div className="mb-3 text-xs text-mute">Today's status quo: route by lowest freight, ignore RTO/SLA risk.</div>
          <Stat label="Expected RTO/SLA cost" value={formatINR(saved, { compact: true })} sub="carried (not avoided)" accent="text-escalate" />
        </div>
        <div className="rounded-[10px] border border-auto bg-surface p-4">
          <div className="mb-1 flex items-center gap-2 text-sm font-medium text-text">SCALE ML routing <Tag tone="pos">recommended</Tag></div>
          <div className="mb-3 text-xs text-mute">Rolling-window model (`source: rolling_window`) - prices RTO/SLA/damage risk per lane.</div>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Routing differs on" value={`${differ}/${evaluated}`} sub="COD orders" accent="text-auto" />
            <Stat label="Expected cost avoided" value={formatINR(saved, { compact: true })} accent="text-pos" />
          </div>
          <button onClick={promote} className="mt-3 w-full rounded-[10px] bg-accent py-2 text-sm font-medium text-white hover:opacity-90">Promote ML routing to production -&gt; review</button>
        </div>
      </div>
      <div className="mt-2 text-[11px] text-mute">A real A-B via the CourierModel seam - both arms call the same register; the ML arm applies the Learn-loop scores. Run it in shadow, watch predicted-vs-actual, then turn it live.</div>
    </div>
  );
}
