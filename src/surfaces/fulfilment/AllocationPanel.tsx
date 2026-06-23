import { AlertTriangle } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { planAllocation, type Allocation } from '../../lib/allocation';
import { buildDecision } from '../../lib/buildDecision';
import { computeLandedMargin } from '../../lib/landedMargin';
import { formatINR } from '../../lib/format';
import { DEMO_NOW } from '../../lib/util';
import type { DecisionOption, Order, Provenance, Sku } from '../../types';

const meas = (): Provenance => ({ basis: 'measured', source: 'inventory-truth', asOf: DEMO_NOW });
const proj = (c: number): Provenance => ({ basis: 'projected', confidence: c, source: 'allocation', asOf: DEMO_NOW });

type AtRisk = { o: Order; sku: Sku; plan: Allocation };

export function AllocationPanel({ sellerId }: { sellerId: string }) {
  const world = useStore((s) => s.world);
  const addDecision = useStore((s) => s.addDecision);
  const openDecision = useStore((s) => s.openDecision);

  const atRisk: AtRisk[] = world.orders
    .filter((o) => o.sellerId === sellerId && (o.state === 'PENDING' || o.state === 'CONFIRMED'))
    .map((o): AtRisk | null => {
      const sku = world.skus.find((s) => s.sku === o.sku);
      if (!sku || !sku.sources || sku.sources.length < 2) return null;
      const plan = planAllocation(o, sku.sources, 'first_time');
      const cheapNotSafe = !!(plan.cheapest && plan.recommended && plan.cheapest.source !== plan.recommended.source);
      return cheapNotSafe || plan.blockedByPhantom || plan.verdict !== 'allocate' ? { o, sku, plan } : null;
    })
    .filter((x): x is AtRisk => x !== null)
    .slice(0, 5);

  if (atRisk.length === 0) return null;

  function resolve({ o, sku, plan }: AtRisk) {
    const rec = plan.recommended;
    const cheap = plan.cheapest;
    const lm = computeLandedMargin({ category: sku.category, sellingPricePaise: o.sellingPricePaise, qty: o.qty, weightGrams: o.weightGrams, zone: o.zone, returnPropensity: 0.1 });
    const riskAvoided = cheap ? cheap.cancelRiskPaise : 0;
    const options: DecisionOption[] = [];
    if (rec) options.push({ optionId: 'opt-a', label: `Allocate from ${rec.label} (promise holds)`, confidence: 0.88, landedMargin: lm, deltaPaise: riskAvoided, reversible: true, lowValue: false, recommended: true });
    if (cheap && (!rec || cheap.source !== rec.source)) options.push({ optionId: 'opt-b', label: `Force cheapest freight (${cheap.label}) - oversell risk`, confidence: 0.4, landedMargin: lm, deltaPaise: -riskAvoided, reversible: false, lowValue: false });
    if (plan.verdict === 'split') options.push({ optionId: 'opt-c', label: 'Split across reliable sources (promise holds on each)', confidence: 0.7, landedMargin: lm, deltaPaise: Math.round(riskAvoided * 0.7), reversible: true, lowValue: false });
    if (!options.length) options.push({ optionId: 'opt-a', label: 'Block - no source can hold the promise', confidence: 0.5, landedMargin: lm, deltaPaise: 0, reversible: false, lowValue: true, recommended: true });
    const recId = options.find((x) => x.recommended)?.optionId ?? options[0]!.optionId;

    const d = buildDecision({
      sellerId, agentId: 'fulfilment', domainLabel: 'Fulfilment / allocation',
      title: `Promise-safe allocation - ${o.orderId} (${o.title})`,
      rationale: cheap && cheap.reliableAtp < o.qty
        ? `The cheapest-freight source (${cheap.label}) can reliably supply only ${cheap.reliableAtp} of ${o.qty}. Allocating from it risks a cancellation costing ${formatINR(riskAvoided, { compact: true })} (LTV-loaded). Allocate from a source whose reliable ATP holds the promise.`
        : `${cheap?.label} is the cheapest freight but carries a ${cheap?.pCancelPct}% cancellation risk (${formatINR(riskAvoided, { compact: true })} LTV-loaded). ${rec?.label} holds the promise at a lower expected cost - the cheapest freight loses when it risks a broken promise.`,
      evidence: plan.candidates.map((c) => ({
        label: `${c.label} - reliable ${c.reliableAtp}/${o.qty}`,
        value: `exp. ${formatINR(c.expectedCostPaise, { compact: true })} - cancel risk ${c.pCancelPct}%`,
        provenance: c.canFulfil ? meas() : proj(0.85),
      })),
      options, recommendedOptionId: recId, writeBackTarget: 'Orders / allocation',
    });
    addDecision(d);
    openDecision(d.decisionId);
  }

  return (
    <div className="mb-4 rounded-[10px] border border-review bg-review-bg px-4 py-3">
      <div className="mb-2 flex items-center gap-2">
        <AlertTriangle size={15} className="text-review" />
        <span className="text-sm font-medium text-text">{atRisk.length} orders need promise-safe allocation (phantom risk)</span>
      </div>
      <div className="space-y-1.5">
        {atRisk.map((item) => (
          <div key={item.o.orderId} className="flex items-center justify-between gap-3 rounded-md border border-line bg-surface px-3 py-2">
            <span className="min-w-0">
              <span className="block truncate text-sm text-dim">{item.o.title}</span>
              <span className="font-mono text-[11px] text-mute">{item.o.orderId} - qty {item.o.qty} - cheapest {item.plan.cheapest?.label} reliable {item.plan.cheapest?.reliableAtp}/{item.o.qty}</span>
            </span>
            <button onClick={() => resolve(item)} className="shrink-0 rounded-md bg-review px-2.5 py-1 text-xs font-medium text-white hover:opacity-90">Resolve allocation</button>
          </div>
        ))}
      </div>
      <div className="mt-2 text-[11px] text-mute">Expected cost = shipping + P(cancel) x LTV-loaded cancel cost. The cheapest freight loses when phantom risks the promise.</div>
    </div>
  );
}
