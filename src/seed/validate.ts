import type { World } from './generate';
import { iporFor, todayCounts } from '../lib/selectors';
import { reliableAtpForSku } from '../lib/reliableAtp';

// Runs at app startup. Throws on the first broken cross-link so a drilled-into demo never
// shows numbers that do not reconcile (BUILD-PLAN S6).
export function validateSeedConsistency(w: World): void {
  const sellerIds = new Set(w.sellers.map((s) => s.sellerId));
  const skuIds = new Set(w.skus.map((s) => s.sku));

  for (const o of w.orders) {
    if (!sellerIds.has(o.sellerId)) throw new Error(`Order ${o.orderId} references unknown seller ${o.sellerId}`);
    if (!skuIds.has(o.sku)) throw new Error(`Order ${o.orderId} references unknown SKU ${o.sku}`);
  }

  // Settlements must balance exactly: gross - fees = net (derived from the one margin engine).
  for (const s of w.settlements) {
    if (s.grossPaise - s.feesPaise !== s.netPaise) {
      throw new Error(`Settlement ${s.cycleId} does not balance: ${s.grossPaise} - ${s.feesPaise} != ${s.netPaise}`);
    }
  }

  for (const d of w.decisions) {
    if (!sellerIds.has(d.sellerId)) throw new Error(`Decision ${d.decisionId} references unknown seller ${d.sellerId}`);
    if (!d.options.some((o) => o.optionId === d.recommendedOptionId)) {
      throw new Error(`Decision ${d.decisionId} recommended option ${d.recommendedOptionId} is missing`);
    }
  }

  for (const e of w.ledger) {
    if (e.precisionPct < 0 || e.precisionPct > 100) {
      throw new Error(`Ledger ${e.ledgerEntryId} precision ${e.precisionPct} out of range`);
    }
  }

  // Today's three buckets must partition the day's decisions for every seller.
  for (const s of w.sellers) {
    const c = todayCounts(w.decisions, s.sellerId);
    if (c.total !== c.auto + c.oneTap + c.needYou) {
      throw new Error(`Today counts for ${s.sellerId} do not partition: ${JSON.stringify(c)}`);
    }
  }

  // The headline a viewer sees first must hold exactly.
  const s1 = todayCounts(w.decisions, 's1');
  if (s1.total !== 312 || s1.auto !== 287 || s1.oneTap !== 19 || s1.needYou !== 6) {
    throw new Error(`s1 Today headline drifted from 312/287/19/6: ${JSON.stringify(s1)}`);
  }

  // v2: phantom ties out (raw - reliable) for every SKU; IPOR in range for every seller.
  for (const sku of w.skus) {
    const a = reliableAtpForSku(sku);
    if (a.reliable < 0 || a.reliable > a.raw || a.phantom !== a.raw - a.reliable) {
      throw new Error(`Reliable ATP broke for ${sku.sku}: ${JSON.stringify(a)}`);
    }
  }
  for (const s of w.sellers) {
    const ip = iporFor(w.orders, s.sellerId).iporPct;
    if (ip < 0 || ip > 100) throw new Error(`IPOR out of range for ${s.sellerId}: ${ip}`);
  }
}
