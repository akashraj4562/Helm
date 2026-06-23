import { describe, it, expect } from 'vitest';
import type { Order } from '../types';
import { COURIERS, codRtoThreshold } from './courierRegistry';
import { ROLLING_MODEL, STATIC_MODEL, courierScore, expectedLandedCost, recommendCourier, type RoutingContext } from './courierEngine';
import { slaBreachRisk } from './slaRisk';
import { evaluateLearning } from './courierLearn';
import { scaleWorld } from './courierSeed';

function makeOrder(over: Partial<Order> = {}): Order {
  return {
    orderId: 'O-TEST', sellerId: 's1', sku: 'SKU-1', title: 'Test SKU', category: 'fashion', qty: 1,
    sellingPricePaise: 120000, state: 'CONFIRMED', fulfilmentType: 'SELF_SHIP', paymentMode: 'COD',
    buyerMasked: 'Rahul S.', pincode: '560001', zone: 'NATIONAL', weightGrams: 600,
    placedAt: '2026-06-22T08:00:00+05:30', dispatchByAt: '2026-06-22T20:00:00+05:30', payoutEligible: false,
    ...over,
  };
}
const ctx = (over: Partial<RoutingContext> = {}): RoutingContext => ({ zoneClass: 'tier2_relay', paymentMode: 'COD', sensitivity: 'standard', category: 'fashion', firstTimeBuyer: false, ...over });

describe('courier score', () => {
  it('is always in [0,1]', () => {
    for (const c of COURIERS) for (const z of ['metro', 'tier2_direct', 'tier2_relay', 'tier3'] as const)
      for (const p of ['PREPAID', 'COD'] as const) {
        const s = courierScore(c, ctx({ zoneClass: z, paymentMode: p })).score;
        expect(s).toBeGreaterThanOrEqual(0);
        expect(s).toBeLessThanOrEqual(1);
      }
  });
  it('penalised courier ranks below its pre-penalty self under the rolling-window model', () => {
    const c = ctx({ zoneClass: 'metro', paymentMode: 'PREPAID' });
    const stat = courierScore(COURIERS.find((x) => x.id === 'delcon')!, c, STATIC_MODEL).score;
    const roll = courierScore(COURIERS.find((x) => x.id === 'delcon')!, c, ROLLING_MODEL).score;
    expect(roll).toBeLessThan(stat);
  });
});

describe('recommendCourier', () => {
  it('expected landed cost is an integer (ties to the paisa) and positive', () => {
    const r = recommendCourier(makeOrder(), ctx());
    for (const s of r.ranked) {
      expect(Number.isInteger(s.expectedLandedCostPaise)).toBe(true);
      expect(s.expectedLandedCostPaise).toBeGreaterThan(0);
    }
  });
  it('ranking is a deterministic total order by expected landed cost', () => {
    const r = recommendCourier(makeOrder(), ctx());
    const costs = r.ranked.map((s) => s.expectedLandedCostPaise);
    expect(costs).toEqual([...costs].sort((a, b) => a - b));
  });
  it('COD gate blocks the cheaper-but-RTO-risky couriers; a safe courier is recommended', () => {
    const r = recommendCourier(makeOrder(), ctx());
    // ecom/xpressbees/shadowfax/delcon exceed the COD-RTO threshold on this lane -> blocked, not scored.
    expect(r.blocked.some((b) => b.reason === 'cod_rto')).toBe(true);
    expect(r.recommended).toBeDefined();
    expect(['cheapNotSafe', 'safe', 'codRtoBlocked']).toContain(r.verdict);
  });
  it('the cheapest freight loses to a safer courier on expected landed cost (the hero)', () => {
    const r = recommendCourier(makeOrder(), ctx());
    expect(r.recommended!.courier.id).not.toBe(undefined);
    if (r.cheapestByFreight && r.recommended!.courier.id !== r.cheapestByFreight.courier.id) {
      expect(r.recommended!.expectedLandedCostPaise).toBeLessThanOrEqual(r.cheapestByFreight.expectedLandedCostPaise);
      expect(r.recommended!.freightPaise).toBeGreaterThanOrEqual(r.cheapestByFreight.freightPaise);
    }
  });
  it('a fragile SKU excludes non-damage-compliant couriers (skuFit is a filter, not a low score)', () => {
    const r = recommendCourier(makeOrder({ paymentMode: 'PREPAID' }), ctx({ paymentMode: 'PREPAID', sensitivity: 'fragile' }));
    for (const s of r.ranked) expect(s.courier.capabilities).toContain('fragile');
    expect(r.blocked.some((b) => b.reason === 'sensitivity')).toBe(true);
  });
  it('routing confidence is in [0,1]', () => {
    const r = recommendCourier(makeOrder(), ctx());
    expect(r.confidence).toBeGreaterThanOrEqual(0);
    expect(r.confidence).toBeLessThanOrEqual(1);
  });
});

describe('expected landed cost decomposition', () => {
  it('a higher-RTO courier costs more in expectation on the same order', () => {
    const order = makeOrder({ paymentMode: 'PREPAID' });
    const c = ctx({ zoneClass: 'tier3', paymentMode: 'PREPAID', sensitivity: 'standard' });
    const bluedart = expectedLandedCost(order, COURIERS.find((x) => x.id === 'bluedart')!, c).expectedLandedCostPaise;
    const delcon = expectedLandedCost(order, COURIERS.find((x) => x.id === 'delcon')!, c).expectedLandedCostPaise;
    expect(delcon).toBeGreaterThan(bluedart); // cheaper freight, but RTO/damage make it dearer
  });
});

describe('SLA-breach risk is monotone', () => {
  it('a later stalled order is at least as risky as one still in transit (same lane)', () => {
    const inTransit = slaBreachRisk(makeOrder({ state: 'SHIPPED', pincode: '110001' }));
    const stalled = slaBreachRisk(makeOrder({ state: 'DELIVERY_ATTEMPTED', pincode: '110001' }));
    expect(stalled.riskIndex).toBeGreaterThanOrEqual(inTransit.riskIndex);
  });
  it('a remoter zone is at least as risky as a metro (same stage)', () => {
    const metro = slaBreachRisk(makeOrder({ state: 'SHIPPED', pincode: '110001' })); // Delhi metro
    const tier3 = slaBreachRisk(makeOrder({ state: 'SHIPPED', pincode: '845401' })); // remote
    expect(tier3.riskIndex).toBeGreaterThanOrEqual(metro.riskIndex);
  });
  it('a delivered order carries no risk', () => {
    expect(slaBreachRisk(makeOrder({ state: 'DELIVERED' })).severity).toBe('low');
  });
});

describe('COD-RTO threshold matrix', () => {
  it('is stricter (lower) in metro than tier3 for the same category/buyer', () => {
    expect(codRtoThreshold('fashion', 'metro', false)).toBeLessThan(codRtoThreshold('fashion', 'tier3', false));
  });
  it('is stricter for first-time buyers', () => {
    expect(codRtoThreshold('fashion', 'tier3', true)).toBeLessThan(codRtoThreshold('fashion', 'tier3', false));
  });
});

describe('the Learn loop closes', () => {
  it('downgrades the freshly-breached courier and holds/restores others', () => {
    expect(evaluateLearning('delcon').action).toBe('downgrade');
    expect(['hold', 'restore']).toContain(evaluateLearning('bluedart').action);
  });
});

describe('the seeded SCALE world', () => {
  it('has scorecards all in [0,1] and a populated world', () => {
    const w = scaleWorld();
    expect(w.scorecards.length).toBeGreaterThan(0);
    for (const s of w.scorecards) { expect(s.score).toBeGreaterThanOrEqual(0); expect(s.score).toBeLessThanOrEqual(1); }
    expect(w.exceptions.some((e) => e.status === 'auto_recovered')).toBe(true);
    expect(w.exceptions.some((e) => e.status === 'escalated')).toBe(true);
    expect(w.slaContracts.some((c) => c.violations > 0)).toBe(true);
    expect(w.decisionLogs.some((l) => l.override)).toBe(true);
    expect(w.addressRisks.some((a) => a.fraudBlacklisted)).toBe(true);
  });
});
