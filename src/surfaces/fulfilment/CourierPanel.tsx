import { Truck } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { recommendCourier, type CourierReco, type RoutingContext } from '../../lib/courierEngine';
import { zoneClassFor, zoneClassLabel } from '../../lib/zoneClass';
import { DEFAULT_ROUTING_RULE } from '../../lib/courierSeed';
import { buildDecision } from '../../lib/buildDecision';
import { computeLandedMargin } from '../../lib/landedMargin';
import { formatINR } from '../../lib/format';
import { DEMO_NOW } from '../../lib/util';
import type { DecisionOption, Order, Provenance } from '../../types';

const meas = (): Provenance => ({ basis: 'measured', source: 'courier-scores', asOf: DEMO_NOW });
const proj = (c: number): Provenance => ({ basis: 'projected', confidence: c, source: 'scale', asOf: DEMO_NOW });

const DISPATCH = new Set<Order['state']>(['CONFIRMED', 'PACKED', 'READY_TO_SHIP']);

function ctxFor(o: Order, sensitivity: RoutingContext['sensitivity']): RoutingContext {
  return {
    zoneClass: zoneClassFor(o.pincode),
    paymentMode: o.paymentMode,
    sensitivity,
    category: o.category,
    firstTimeBuyer: [...o.orderId].reduce((a, c) => a + c.charCodeAt(0), 0) % 3 === 0,
  };
}

type AtRisk = { o: Order; reco: CourierReco };

// SCALE hero (REVIEW-SCALE Q4): the COD-RTO reroute. For COD dispatch orders where the cheapest
// freight is NOT the safe pick (or the cheap courier is COD-blocked for RTO), offer a promise-safe
// reroute as a review-first routing Decision - the cheapest freight loses if it risks a broken promise.
export function CourierPanel({ sellerId }: { sellerId: string }) {
  const world = useStore((s) => s.world);
  const addDecision = useStore((s) => s.addDecision);
  const openDecision = useStore((s) => s.openDecision);

  const atRisk: AtRisk[] = world.orders
    .filter((o) => o.sellerId === sellerId && o.paymentMode === 'COD' && DISPATCH.has(o.state))
    .map((o): AtRisk | null => {
      const sku = world.skus.find((s) => s.sku === o.sku);
      const reco = recommendCourier(o, ctxFor(o, sku?.sensitivity ?? 'standard'), DEFAULT_ROUTING_RULE.ban);
      return reco.verdict !== 'safe' && reco.recommended ? { o, reco } : null;
    })
    .filter((x): x is AtRisk => x !== null)
    .sort((a, b) => b.reco.expectedSavingPaise - a.reco.expectedSavingPaise)
    .slice(0, 5);

  if (atRisk.length === 0) return null;

  function reroute({ o, reco }: AtRisk) {
    const rec = reco.recommended!;
    const cheap = reco.cheapestByFreight!;
    const lm = computeLandedMargin({ category: o.category, sellingPricePaise: o.sellingPricePaise, qty: o.qty, weightGrams: o.weightGrams, zone: o.zone, returnPropensity: 0.1 });
    const codBlockage = Math.round((o.sellingPricePaise * o.qty * rec.courier.codRemittanceLagDays * 0.18) / 365);
    const options: DecisionOption[] = [
      { optionId: 'opt-a', label: `Route via ${rec.courier.name} (score ${rec.score.toFixed(2)}) - promise-safe`, confidence: 0.86, landedMargin: lm, deltaPaise: reco.expectedSavingPaise, reversible: true, lowValue: false, recommended: true },
    ];
    if (cheap.courier.id !== rec.courier.id) {
      options.push({ optionId: 'opt-b', label: `Force cheapest freight (${cheap.courier.name}) - higher RTO risk`, confidence: 0.41, landedMargin: lm, deltaPaise: -reco.expectedSavingPaise, reversible: true, lowValue: false });
    }
    const evidence = [
      { label: `${rec.courier.name} - recommended`, value: `score ${rec.score.toFixed(2)} - exp. landed ${formatINR(rec.expectedLandedCostPaise, { compact: true })}`, provenance: meas() },
      { label: `${cheap.courier.name} - cheapest freight`, value: `score ${cheap.score.toFixed(2)} - exp. landed ${formatINR(cheap.expectedLandedCostPaise, { compact: true })}`, provenance: meas() },
      { label: 'Expected RTO-loss avoided', value: formatINR(reco.expectedSavingPaise, { compact: true }), provenance: meas() },
      { label: 'COD cash-blockage (remittance lag)', value: `${formatINR(codBlockage, { compact: true })} - ${rec.courier.codRemittanceLagDays}d`, provenance: proj(0.8) },
    ];
    reco.blocked.filter((b) => b.reason === 'cod_rto').forEach((b) => evidence.push({ label: `${b.name} - COD-blocked`, value: 'RTO above lane threshold', provenance: meas() }));

    const d = buildDecision({
      sellerId, agentId: 'logistics', domainLabel: 'Logistics / courier (SCALE)',
      title: `Promise-safe courier - ${o.orderId} (${o.title})`,
      rationale: reco.rationale,
      evidence,
      options, recommendedOptionId: 'opt-a', writeBackTarget: 'NDR/RTO ops, courier APIs',
    });
    addDecision(d);
    openDecision(d.decisionId);
  }

  return (
    <div className="mb-4 rounded-[10px] border border-review bg-review-bg px-4 py-3">
      <div className="mb-2 flex items-center gap-2">
        <Truck size={15} className="text-review" />
        <span className="text-sm font-medium text-text">{atRisk.length} COD orders need promise-safe courier routing (SCALE)</span>
      </div>
      <div className="space-y-1.5">
        {atRisk.map(({ o, reco }) => (
          <div key={o.orderId} className="flex items-center justify-between gap-3 rounded-md border border-line bg-surface px-3 py-2">
            <span className="min-w-0">
              <span className="block truncate text-sm text-dim">{o.title}</span>
              <span className="font-mono text-[11px] text-mute">{o.orderId} - {zoneClassLabel(zoneClassFor(o.pincode))} COD - route {reco.recommended!.courier.name} not {reco.cheapestByFreight!.courier.name} - save {formatINR(reco.expectedSavingPaise, { compact: true })}</span>
            </span>
            <button onClick={() => reroute({ o, reco })} className="shrink-0 rounded-md bg-review px-2.5 py-1 text-xs font-medium text-white hover:opacity-90">Reroute -&gt; review</button>
          </div>
        ))}
      </div>
      <div className="mt-2 text-[11px] text-mute">Expected landed cost = freight + P(RTO) x true-RTO-cost (incl. COD cash-blockage) + P(SLA-breach) + P(damage). The cheapest freight loses if it risks a broken promise.</div>
    </div>
  );
}
