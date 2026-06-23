import type { Order, Severity, SmartTag, ZoneClass } from '../types';
import { DEMO_NOW } from './util';
import { zoneClassFor } from './zoneClass';
import { courier, perfFor } from './courierRegistry';

// SLA-breach prediction (REVIEW-SCALE F): a deterministic lookup over (scan-stage lateness x zoneClass
// x courier tier) -> a SEVERITY tag + smart tag. The raw probability is never rendered as a
// percentage in the UI (fake-precision doctrine) - severity carries it.

export type ScanStage = 'delivered' | 'ofd' | 'in_transit' | 'pickup_pending' | 'stalled' | 'terminal';

export function scanStageFor(order: Order): ScanStage {
  switch (order.state) {
    case 'DELIVERED': return 'delivered';
    case 'OUT_FOR_DELIVERY': return 'ofd';
    case 'SHIPPED': case 'HUB_SCAN': return 'in_transit';
    case 'CONFIRMED': case 'PACKED': case 'READY_TO_SHIP': case 'HANDED_OVER': return 'pickup_pending';
    case 'DELIVERY_ATTEMPTED': case 'REATTEMPT_SCHEDULED': return 'stalled';
    default: return order.state.startsWith('RTO') || order.state === 'LOST_IN_TRANSIT' ? 'stalled' : 'terminal';
  }
}

// Lateness ordinal (monotone: later-without-delivery -> higher). delivered/terminal carry no risk.
const LATE_ORDINAL: Record<ScanStage, number> = { delivered: 0, terminal: 0, ofd: 1, in_transit: 2, pickup_pending: 3, stalled: 4 };
const ZONE_STEP: Record<ZoneClass, number> = { metro: 0, tier2_direct: 1, tier2_relay: 2, tier3: 3 };

export type SlaRisk = { severity: Severity; tag: SmartTag; riskIndex: number; pastCutoff: boolean };

export function slaBreachRisk(order: Order, courierId?: string): SlaRisk {
  const stage = scanStageFor(order);
  const zoneClass = zoneClassFor(order.pincode);
  const pastCutoff = new Date(order.dispatchByAt).getTime() < new Date(DEMO_NOW).getTime();
  // courier tier risk: a penalized / weaker-on-time courier adds risk on the active leg.
  let tierRisk = 0;
  if (courierId) {
    const c = courier(courierId);
    const perf = perfFor(c, zoneClass, order.paymentMode);
    tierRisk = (c.penalized ? 1 : 0) + (perf.onTime < 0.88 ? 1 : 0);
  }
  const cutoffRisk = stage === 'pickup_pending' && pastCutoff ? 1.5 : 0;
  const riskIndex = LATE_ORDINAL[stage] + ZONE_STEP[zoneClass] * 0.5 + tierRisk + cutoffRisk;

  const severity: Severity = stage === 'delivered' || stage === 'terminal' ? 'low' : riskIndex >= 4 ? 'high' : riskIndex >= 2.5 ? 'med' : 'low';
  const tag: SmartTag =
    stage === 'delivered' || stage === 'terminal' ? 'on_track'
    : stage === 'stalled' ? 'address_issue'
    : stage === 'pickup_pending' && pastCutoff ? 'pickup_missed'
    : riskIndex >= 2.5 ? 'delayed_in_transit'
    : 'on_track';
  return { severity, tag, riskIndex, pastCutoff };
}

export type RankedRiskOrder = { order: Order; risk: SlaRisk };
const SEV_RANK: Record<Severity, number> = { high: 3, med: 2, low: 1 };

export function slaRiskQueue(orders: Order[], sellerId: string): RankedRiskOrder[] {
  return orders
    .filter((o) => o.sellerId === sellerId)
    .map((o) => ({ order: o, risk: slaBreachRisk(o, o.courierId) }))
    .filter((r) => r.risk.severity !== 'low')
    .sort((a, b) => SEV_RANK[b.risk.severity] - SEV_RANK[a.risk.severity] || b.risk.riskIndex - a.risk.riskIndex);
}

export const SMART_TAG_LABEL: Record<SmartTag, string> = {
  on_track: 'On track', delayed_in_transit: 'Delayed in transit', pickup_missed: 'Warehouse pickup missed', address_issue: 'Address issue',
};
