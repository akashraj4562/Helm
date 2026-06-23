import type { Courier, Money, Order, PaymentMode, Sensitivity, ZoneClass } from '../types';
import { clamp01 } from './util';
import { shippingPaise } from './rateCard';
import { COST_OF_CAPITAL } from './rateCard';
import { cancellationTrueCost } from './landedMargin';
import type { BuyerType } from './ltv';
import {
  COLD_START_SCORE, COURIERS, OBS_FLOOR_30D, OBS_FLOOR_7D, PENALTY,
  codRtoThreshold, courier, perfFor, requiredCapability,
} from './courierRegistry';

// SCALE engine (REVIEW-SCALE build contract). Separate module composed by the Fulfilment agent
// (Tech-Lead Q1) - it does NOT extend allocation.ts. Deterministic, integer paise, ties to the
// landed-margin engine. The "ML" is a model seam over the same register (AI-Engineer Q2).

export type RoutingContext = {
  zoneClass: ZoneClass;
  paymentMode: PaymentMode;
  sensitivity: Sensitivity;
  category: string;
  firstTimeBuyer: boolean;
};

// The model seam: both arms call the same register; the rolling-window arm applies the Learn-loop
// penalties (a freshly-downgraded courier), the static arm ignores them. This is what makes the
// A-B sandbox a real comparison rather than a display toggle.
export type CourierModel = { source: 'registry_static' | 'rolling_window' };
export const STATIC_MODEL: CourierModel = { source: 'registry_static' };
export const ROLLING_MODEL: CourierModel = { source: 'rolling_window' };

export type ScoredCourier = {
  courier: Courier;
  score: number; // 0..1
  projected: boolean; // cold-start / below observation floor
  subFactors: { label: string; value: number }[];
  freightPaise: Money;
  expectedLandedCostPaise: Money;
};
export type BlockedCourier = { courierId: string; name: string; reason: 'sensitivity' | 'cod_rto' | 'unserviced' | 'banned' | 'deprecated' };
export type CourierVerdict = 'safe' | 'cheapNotSafe' | 'codRtoBlocked' | 'sensitivityBlocked';

export type CourierReco = {
  ctx: RoutingContext;
  ranked: ScoredCourier[];
  recommended?: ScoredCourier;
  cheapestByFreight?: ScoredCourier;
  blocked: BlockedCourier[];
  verdict: CourierVerdict;
  rationale: string;
  expectedSavingPaise: Money;
  confidence: number; // 0..1, for the gates
  modelSource: CourierModel['source'];
};

// --- The score (REVIEW-SCALE A): eligibility/COD are gates handled in recommendCourier; this blends
// only the independent quality axes (rto+ndr fused to avoid triple-counting; codSuccess is NOT here).
export function courierScore(c: Courier, ctx: RoutingContext, model: CourierModel = STATIC_MODEL): { score: number; projected: boolean; subFactors: { label: string; value: number }[] } {
  const perf = perfFor(c, ctx.zoneClass, ctx.paymentMode);
  const projected = perf.obs7d < OBS_FLOOR_7D && perf.obs30d < OBS_FLOOR_30D;
  if (projected) return { score: COLD_START_SCORE, projected: true, subFactors: [{ label: 'cold-start baseline', value: COLD_START_SCORE }] };
  const blendedFailure = clamp01(perf.rtoRate * 0.6 + perf.ndrRate * 0.4); // fuse RTO+NDR (one causal chain)
  const lastMile = 0.4 * perf.onTime + 0.25 * perf.firstMilePickupRate + 0.35 * (1 - blendedFailure);
  let score = clamp01(0.5 * lastMile + 0.2 * (1 - perf.damageRate) + 0.3 * perf.zonePerf);
  if (model.source === 'rolling_window' && c.penalized) score = clamp01(score - PENALTY); // the Learn-loop downgrade
  return {
    score,
    projected: false,
    subFactors: [
      { label: 'last-mile reliability', value: Math.round(lastMile * 100) / 100 },
      { label: 'low damage', value: Math.round((1 - perf.damageRate) * 100) / 100 },
      { label: 'zone performance', value: Math.round(perf.zonePerf * 100) / 100 },
    ],
  };
}

function parseDims(lxbxh?: string): number | null {
  if (!lxbxh) return null;
  const m = lxbxh.match(/(\d+)\D+(\d+)\D+(\d+)/);
  if (!m) return null;
  return (Number(m[1]) * Number(m[2]) * Number(m[3])); // cm^3
}

// Chargeable weight = max(dead, volumetric) - Supply-Chain M2. Volumetric uses the flyer's measured
// dims when present, else dead weight.
export function chargeableGrams(order: Order, c: Courier): number {
  const vol = parseDims(order.flyer?.lxbxh);
  const volumetric = vol == null ? 0 : Math.round((vol / c.volumetricDivisor) * 1000);
  return Math.max(order.weightGrams, volumetric);
}

export function freightPaise(order: Order, c: Courier): Money {
  return Math.round(shippingPaise(chargeableGrams(order, c), order.zone) * c.baseFreightMultiplier) * order.qty;
}

// Expected landed cost (REVIEW-SCALE B): freight + P(RTO)*true_RTO_cost + P(breach)*breach + P(dmg)*dmg.
// true_RTO_cost includes per-courier COD remittance-lag cash blockage. Ties to cancellationTrueCost.
export function expectedLandedCost(order: Order, c: Courier, ctx: RoutingContext): { freightPaise: Money; expectedLandedCostPaise: Money } {
  const perf = perfFor(c, ctx.zoneClass, ctx.paymentMode);
  const freight = freightPaise(order, c);
  const orderValue = order.sellingPricePaise * order.qty;
  const buyerType: BuyerType = ctx.firstTimeBuyer ? 'first_time' : 'repeat';
  const cancelCost = Math.abs(cancellationTrueCost({ category: order.category, sellingPricePaise: order.sellingPricePaise, qty: order.qty, weightGrams: order.weightGrams, zone: order.zone, returnPropensity: 0.1 }, buyerType).totalPaise);
  const cashBlockage = ctx.paymentMode === 'COD' ? Math.round((orderValue * c.codRemittanceLagDays * COST_OF_CAPITAL) / 365) : 0;
  const trueRtoCost = freight /* forward */ + freight /* reverse */ + cancelCost + cashBlockage;
  const breachCost = Math.round(orderValue * 0.1);
  const damageCost = Math.round(orderValue * (ctx.sensitivity === 'standard' ? 0.3 : 0.6));
  const pBreach = clamp01(1 - perf.onTime);
  const expected = freight + Math.round(perf.rtoRate * trueRtoCost) + Math.round(pBreach * breachCost) + Math.round(perf.damageRate * damageCost);
  return { freightPaise: freight, expectedLandedCostPaise: expected };
}

export function eligibleCouriers(ctx: RoutingContext, ban: string[] = []): { eligible: Courier[]; blocked: BlockedCourier[] } {
  const need = requiredCapability(ctx.sensitivity);
  const eligible: Courier[] = [];
  const blocked: BlockedCourier[] = [];
  for (const c of COURIERS) {
    if (ban.includes(c.id)) { blocked.push({ courierId: c.id, name: c.name, reason: 'banned' }); continue; }
    if (!c.zones.includes(ctx.zoneClass)) { blocked.push({ courierId: c.id, name: c.name, reason: 'unserviced' }); continue; }
    if (c.deprecatedRoutes?.includes(ctx.zoneClass)) { blocked.push({ courierId: c.id, name: c.name, reason: 'deprecated' }); continue; }
    if (need && !c.capabilities.includes(need)) { blocked.push({ courierId: c.id, name: c.name, reason: 'sensitivity' }); continue; } // skuFit is a FILTER, not a score
    if (ctx.paymentMode === 'COD') {
      const perf = perfFor(c, ctx.zoneClass, ctx.paymentMode);
      if (perf.rtoRate > codRtoThreshold(ctx.category, ctx.zoneClass, ctx.firstTimeBuyer)) { blocked.push({ courierId: c.id, name: c.name, reason: 'cod_rto' }); continue; } // COD-success is a GATE
    }
    eligible.push(c);
  }
  return { eligible, blocked };
}

export function recommendCourier(order: Order, ctx: RoutingContext, ban: string[] = [], model: CourierModel = STATIC_MODEL): CourierReco {
  const { eligible, blocked } = eligibleCouriers(ctx, ban);
  const ranked: ScoredCourier[] = eligible
    .map((c): ScoredCourier => {
      const sc = courierScore(c, ctx, model);
      const cost = expectedLandedCost(order, c, ctx);
      return { courier: c, score: sc.score, projected: sc.projected, subFactors: sc.subFactors, freightPaise: cost.freightPaise, expectedLandedCostPaise: cost.expectedLandedCostPaise };
    })
    .sort((a, b) => a.expectedLandedCostPaise - b.expectedLandedCostPaise || a.courier.id.localeCompare(b.courier.id)); // tie-break alphabetical

  const recommended = ranked[0];
  const cheapestByFreight = [...ranked].sort((a, b) => a.freightPaise - b.freightPaise || a.courier.id.localeCompare(b.courier.id))[0];
  const codBlocked = blocked.some((b) => b.reason === 'cod_rto');
  const sensBlocked = blocked.some((b) => b.reason === 'sensitivity');

  let verdict: CourierVerdict = 'safe';
  if (recommended && cheapestByFreight && recommended.courier.id !== cheapestByFreight.courier.id) verdict = 'cheapNotSafe';
  if (codBlocked) verdict = 'codRtoBlocked';
  else if (sensBlocked && verdict === 'safe') verdict = 'sensitivityBlocked';

  const expectedSavingPaise = recommended && cheapestByFreight ? Math.max(0, cheapestByFreight.expectedLandedCostPaise - recommended.expectedLandedCostPaise) : 0;

  let rationale = recommended ? `Route via ${recommended.courier.name} (score ${recommended.score.toFixed(2)})` : 'No eligible courier - escalate.';
  if (recommended && cheapestByFreight && recommended.courier.id !== cheapestByFreight.courier.id) {
    const rPerf = perfFor(recommended.courier, ctx.zoneClass, ctx.paymentMode);
    const cPerf = perfFor(cheapestByFreight.courier, ctx.zoneClass, ctx.paymentMode);
    rationale += ` not ${cheapestByFreight.courier.name} (${cheapestByFreight.score.toFixed(2)}) - ${cheapestByFreight.courier.name}'s RTO on this lane is ${Math.round(cPerf.rtoRate * 100)}% vs ${Math.round(rPerf.rtoRate * 100)}%, saving the expected RTO cost.`;
  }
  if (codBlocked) {
    const b = blocked.find((x) => x.reason === 'cod_rto')!;
    rationale += ` ${b.name} is COD-blocked on this lane (RTO above the threshold for ${ctx.category}/${ctx.zoneClass}).`;
  }

  return { ctx, ranked, recommended, cheapestByFreight, blocked, verdict, rationale, expectedSavingPaise, confidence: routingConfidence(ranked), modelSource: model.source };
}

// Principled routing confidence (AI-Engineer 3): high when the recommended courier both scores well
// and clearly beats the runner-up on expected cost; lower when it's a close call. Weakest-link-style.
export function routingConfidence(ranked: ScoredCourier[]): number {
  if (ranked.length === 0) return 0.5;
  const top = ranked[0]!;
  if (ranked.length === 1) return clamp01(0.7 + 0.25 * top.score);
  const runnerUp = ranked[1]!;
  const gap = runnerUp.expectedLandedCostPaise > 0 ? (runnerUp.expectedLandedCostPaise - top.expectedLandedCostPaise) / runnerUp.expectedLandedCostPaise : 0;
  return clamp01(0.6 + 0.25 * top.score + 0.4 * Math.min(gap, 0.4));
}

export { courier };
