import type { Order, SellerReturn } from '../types';

// The fused integrity verdict (BUILD-PLAN-V2 S6): a timestamped event log over the First-Mile chain
// (serialized flyer + packing video + hub scan + ROBD), with a derived verdict that drives
// auto-process / fraud-route. An event log, not a single flag, so SPF claims can auto-assemble.
export type IntegrityEvent = { stage: string; signal: string; result: string; ok: boolean };
export type Integrity = { events: IntegrityEvent[]; verdict: 'clean' | 'flagged' | 'fraud' };

export function returnIntegrity(ret: SellerReturn, order?: Order): Integrity {
  const events: IntegrityEvent[] = [];
  if (order?.flyer) {
    events.push({ stage: 'Pack', signal: 'Serialized flyer', result: order.flyer.serial, ok: true });
    events.push({ stage: 'Pack', signal: 'Packing video', result: 'item + qty verified', ok: true });
    if (order.flyer.hubWeightGrams != null) {
      const ok = !order.flyer.weightDisputeFlagged;
      events.push({ stage: 'Hub', signal: 'Weight scan', result: ok ? 'matches flyer' : `+${order.flyer.hubWeightGrams - order.flyer.measuredWeightGrams}g vs flyer`, ok });
    }
  }
  events.push({ stage: 'Return', signal: 'ROBD open-box', result: ret.robd, ok: ret.robd === 'clean' });
  const verdict: Integrity['verdict'] =
    ret.robd === 'fraud' ? 'fraud' : ret.robd === 'mismatch' || order?.flyer?.weightDisputeFlagged ? 'flagged' : 'clean';
  return { events, verdict };
}
