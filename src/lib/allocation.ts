import type { AtpSource, Money, Order } from '../types';
import { computeReliableAtp } from './reliableAtp';
import { pCancel, sourceProfile } from './sourceRegistry';
import { shippingPaise } from './rateCard';
import { cancellationTrueCost } from './landedMargin';
import type { BuyerType } from './ltv';

// Promise-reliability allocation (BUILD-PLAN-V2 S7). Rank sources by
// Expected_cost = shipping + P(cancel) x true_cancel_cost. The cheapest freight loses if its
// phantom risks a broken promise. Allocate from a source whose reliable ATP holds the promise;
// split only if every shipment holds; block if none can.
export type AllocCandidate = {
  source: string; label: string; reliableAtp: number; canFulfil: boolean;
  shippingPaise: Money; pCancelPct: number; cancelRiskPaise: Money; expectedCostPaise: Money;
};
export type AllocVerdict = 'allocate' | 'split' | 'block';
export type Allocation = {
  qty: number; candidates: AllocCandidate[];
  recommended?: AllocCandidate; cheapest?: AllocCandidate; blockedByPhantom: boolean; verdict: AllocVerdict;
};

export function planAllocation(order: Order, sources: AtpSource[], buyerType: BuyerType): Allocation {
  const trueCancel = Math.abs(
    cancellationTrueCost(
      { category: order.category, sellingPricePaise: order.sellingPricePaise, qty: order.qty, weightGrams: order.weightGrams, zone: order.zone, returnPropensity: 0.1 },
      buyerType,
    ).totalPaise,
  );
  const baseShip = shippingPaise(order.weightGrams, order.zone) * order.qty;
  const candidates: AllocCandidate[] = sources
    .map((s): AllocCandidate => {
      const reliable = computeReliableAtp(s).reliableAtp;
      const ship = Math.round(baseShip * sourceProfile(s.source).shipMultiplier);
      const pc = pCancel(s.source);
      const cancelRisk = Math.round(pc * trueCancel);
      return {
        source: s.source, label: sourceProfile(s.source).label, reliableAtp: reliable, canFulfil: reliable >= order.qty,
        shippingPaise: ship, pCancelPct: Math.round(pc * 1000) / 10, cancelRiskPaise: cancelRisk, expectedCostPaise: ship + cancelRisk,
      };
    })
    .sort((a, b) => a.expectedCostPaise - b.expectedCostPaise);

  const fulfillable = candidates.filter((c) => c.canFulfil);
  const cheapest = [...candidates].sort((a, b) => a.shippingPaise - b.shippingPaise)[0];
  const recommended = fulfillable[0];
  const totalReliable = candidates.reduce((a, c) => a + c.reliableAtp, 0);
  const blockedByPhantom = !!cheapest && !cheapest.canFulfil;
  const verdict: AllocVerdict = recommended ? 'allocate' : totalReliable >= order.qty ? 'split' : 'block';
  return { qty: order.qty, candidates, recommended, cheapest, blockedByPhantom, verdict };
}
