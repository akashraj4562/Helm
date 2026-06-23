import type { Decision, Order, OrderState } from '../types';
import { DEMO_NOW } from './util';
import { cancellationTrueCost } from './landedMargin';

const DAY_MS = 24 * 60 * 60 * 1000;

export function isToday(d: Decision): boolean {
  return new Date(DEMO_NOW).getTime() - new Date(d.createdAt).getTime() < DAY_MS;
}

export type TodayCounts = {
  total: number;
  auto: number;
  oneTap: number;
  needYou: number;
  clusters: number;
};

// Every today decision is exactly one of: auto-executed / one-tap / needs-you. They partition.
export function todayCounts(decisions: Decision[], sellerId: string): TodayCounts {
  const today = decisions.filter((d) => d.sellerId === sellerId && isToday(d));
  const auto = today.filter((d) => d.status === 'AUTO_EXECUTED').length;
  const oneTap = today.filter((d) => d.routingTier === 'ONE_TAP').length;
  const needYou = today.filter((d) => d.routingTier === 'REVIEW' || d.routingTier === 'ESCALATE').length;
  const clusters = new Set(today.filter((d) => d.clusterId).map((d) => d.clusterId)).size;
  return { total: today.length, auto, oneTap, needYou, clusters };
}

export function needYouDecisions(decisions: Decision[], sellerId: string): Decision[] {
  return decisions
    .filter(
      (d) =>
        d.sellerId === sellerId &&
        (d.routingTier === 'REVIEW' || d.routingTier === 'ESCALATE') &&
        (d.status === 'PENDING' || d.status === 'ESCALATED'), // unresolved only
    )
    .sort((a, b) => Math.abs(b.deltaPaise) - Math.abs(a.deltaPaise));
}

// --- v2: IPOR (Inventory Perfect-Order Rate) + Promise-Fallout (BUILD-PLAN-V2 S5) ---
const ACCEPTED_EXCLUDE: OrderState[] = ['PENDING', 'CANCELLED_PRE_SHIP'];
const PROMISE_BROKEN: OrderState[] = ['CANCELLED_POST_SHIP', 'LOST_IN_TRANSIT', 'RTO_INITIATED', 'RTO_IN_TRANSIT', 'RTO_RECEIVED'];

export type Ipor = { numerator: number; denominator: number; iporPct: number; acceptanceRatePct: number };
export function iporFor(orders: Order[], sellerId: string): Ipor {
  const mine = orders.filter((o) => o.sellerId === sellerId);
  const accepted = mine.filter((o) => !ACCEPTED_EXCLUDE.includes(o.state));
  const broken = accepted.filter((o) => PROMISE_BROKEN.includes(o.state)).length;
  const kept = accepted.length - broken;
  return {
    numerator: kept,
    denominator: accepted.length,
    iporPct: accepted.length ? Math.round((kept / accepted.length) * 1000) / 10 : 100,
    acceptanceRatePct: mine.length ? Math.round((accepted.length / mine.length) * 1000) / 10 : 100,
  };
}

export type FalloutMechanism = 'phantom_stock' | 'qc_blocked' | 'source_oos' | 'oversell' | 'stale_feed' | 'promise_date_miss';
export type FalloutItem = { order: Order; mechanism: FalloutMechanism; preventable: boolean; firstTimeBuyer: boolean; impactPaise: number };

function hashStr(s: string): number {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

export function promiseFallout(orders: Order[], sellerId: string): FalloutItem[] {
  const broken = orders.filter((o) => o.sellerId === sellerId && PROMISE_BROKEN.includes(o.state));
  return broken
    .map((o): FalloutItem => {
      const preventable = (o.reliableAtpAtConfirm ?? 999) < o.qty;
      const h = hashStr(o.orderId);
      const mechanism: FalloutMechanism = preventable
        ? (['phantom_stock', 'oversell', 'stale_feed'] as const)[h % 3]!
        : (['qc_blocked', 'source_oos', 'promise_date_miss'] as const)[h % 3]!;
      const firstTimeBuyer = h % 2 === 0;
      const impactPaise = cancellationTrueCost(
        { category: o.category, sellingPricePaise: o.sellingPricePaise, qty: o.qty, weightGrams: o.weightGrams, zone: o.zone, returnPropensity: 0.1 },
        firstTimeBuyer ? 'first_time' : 'repeat',
      ).totalPaise;
      return { order: o, mechanism, preventable, firstTimeBuyer, impactPaise };
    })
    .sort((a, b) => a.impactPaise - b.impactPaise);
}
