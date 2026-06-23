import type {
  AddressRisk, CourierScorecard, ExceptionCase, PaymentMode, RoutingDecisionLog, RoutingRule,
  ScaleWorld, SlaContract, ZoneClass,
} from '../types';
import { COURIERS } from './courierRegistry';
import { ROLLING_MODEL, STATIC_MODEL, courierScore, type RoutingContext } from './courierEngine';
import { DEMO_NOW, daysBefore } from './util';

// The seeded SCALE world (§7.6). Standalone deterministic demo data - it does NOT mutate orders or
// decisions, so the sacred 312 invariant is untouched in Chunk A. Chunk B wires the order-level
// routing Decisions (with the documented 312 arithmetic) and the D2C seller.

const ZONES: ZoneClass[] = ['metro', 'tier2_direct', 'tier2_relay', 'tier3'];
const PAYMENTS: PaymentMode[] = ['PREPAID', 'COD'];
const baseCtx = (zoneClass: ZoneClass, paymentMode: PaymentMode): RoutingContext => ({ zoneClass, paymentMode, sensitivity: 'standard', category: 'home', firstTimeBuyer: false });

function scorecards(): CourierScorecard[] {
  const out: CourierScorecard[] = [];
  for (const c of COURIERS) {
    for (const z of ZONES) {
      if (!c.zones.includes(z)) continue;
      for (const p of PAYMENTS) {
        const sc = courierScore(c, baseCtx(z, p), c.penalized ? ROLLING_MODEL : STATIC_MODEL);
        const trend = c.penalized ? -(((c.id.length % 3) + 2) / 100) : (((c.id.charCodeAt(0) + z.length) % 4) - 1) / 100;
        out.push({ courierId: c.id, zoneClass: z, paymentMode: p, score: Math.round(sc.score * 100) / 100, trend7d: Math.round(trend * 100) / 100, subFactors: sc.subFactors, projected: sc.projected });
      }
    }
  }
  return out;
}

function slaContracts(): SlaContract[] {
  const slaByZone: Record<ZoneClass, number> = { metro: 2, tier2_direct: 3, tier2_relay: 4, tier3: 6 };
  return COURIERS.map((c) => {
    const violated = c.id === 'delcon';
    return {
      id: `SLA-${c.id}`, courierId: c.id, zoneClass: 'tier2_relay', slaDays: slaByZone.tier2_relay,
      violations: violated ? 3 : c.id === 'ecom' ? 1 : 0,
      lastViolationAt: violated ? daysBefore(DEMO_NOW, 0) : c.id === 'ecom' ? daysBefore(DEMO_NOW, 5) : undefined,
      scorecardPenalty: violated ? 0.12 : 0,
    };
  });
}

function exceptions(): ExceptionCase[] {
  return [
    { id: 'EXC-1', orderId: 'O-0142', pattern: 'non_movement', smartTag: 'delayed_in_transit', interventions: ['Raised courier ticket', 'Customer nudge (WhatsApp)'], status: 'auto_recovered', attempts: 2 },
    { id: 'EXC-2', orderId: 'O-0177', pattern: 'repeated_fail', smartTag: 'address_issue', interventions: ['Address re-confirmation IVR', 'Re-attempt scheduled', 'Proposed alternate courier'], status: 'escalated', attempts: 3 },
  ];
}

function decisionLogs(): RoutingDecisionLog[] {
  return [
    { id: 'RL-1', orderId: 'O-0091', chosenCourierId: 'bluedart', chosenScore: 0.92, runnerUpId: 'delhivery', runnerUpScore: 0.86, paymentMode: 'COD', zoneClass: 'tier2_relay', addressType: 'residential', rationale: 'COD on a tier-2 relay lane; Bluedart RTO 17% vs Delhivery 20% - lower expected RTO cost wins despite higher freight.', expectedLandedCostPaise: 48030 },
    { id: 'RL-2', orderId: 'O-0103', chosenCourierId: 'delhivery', chosenScore: 0.9, runnerUpId: 'xpressbees', runnerUpScore: 0.81, paymentMode: 'PREPAID', zoneClass: 'metro', addressType: 'office', rationale: 'Prepaid metro; Delhivery best balance of speed and cost.', expectedLandedCostPaise: 21450 },
    { id: 'RL-3', orderId: 'O-0118', chosenCourierId: 'ecom', chosenScore: 0.84, runnerUpId: 'delcon', runnerUpScore: 0.71, paymentMode: 'COD', zoneClass: 'tier2_direct', addressType: 'gated', rationale: 'Merchant override captured: ops chose Ecom over the system pick to consolidate a pickup run.', expectedLandedCostPaise: 33600, override: { by: 'ops_manager', toCourierId: 'ecom' } },
  ];
}

function addressRisks(): AddressRisk[] {
  return [
    { pincode: '845401', locality: 'Bettiah (remote)', riskLevel: 'high', reason: 'Historic COD-RTO cluster; partial-address deliveries fail often.' },
    { pincode: '781035', locality: 'Guwahati outer', riskLevel: 'med', reason: 'Relay-leg delays during monsoon.' },
    { pincode: '110092', locality: 'Fraud blacklist', riskLevel: 'high', reason: 'Repeated non-order / RTO abuse from this pincode cluster.', fraudBlacklisted: true },
  ];
}

export const DEFAULT_ROUTING_RULE: RoutingRule = {
  weights: { cost: 0.4, sla: 0.35, rto: 0.25 },
  whitelist: ['bluedart', 'delhivery'],
  ban: [],
  skuPrefs: [{ sku: 'SKU-FRAGILE-1', courierId: 'bluedart' }],
  rtoInsurance: false,
};

let _world: ScaleWorld | null = null;
export function scaleWorld(): ScaleWorld {
  if (_world) return _world;
  _world = {
    couriers: COURIERS, scorecards: scorecards(), slaContracts: slaContracts(),
    exceptions: exceptions(), decisionLogs: decisionLogs(), addressRisks: addressRisks(), routingRule: DEFAULT_ROUTING_RULE,
  };
  return _world;
}
