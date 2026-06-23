import type { Order, Seller, SellerType } from '../types';
import { zoneClassFor } from './zoneClass';
import { courier, perfFor } from './courierRegistry';
import { slaRiskQueue } from './slaRisk';

// SHI ≡ MHI (REVIEW-SCALE H): ONE construction, two labels - 'SHI' for marketplace sellers, 'MHI'
// for D2C merchants. Guarded by a test so the two never diverge.
export function healthIndexLabel(t: SellerType): 'SHI' | 'MHI' {
  return t === 'D2C' ? 'MHI' : 'SHI';
}

// The composite (0..100): Order-Fulfilment + Return-Rate (Cost); sNPS + Engagement + Retention
// (Experience); Revenue-Growth (Growth). Unchanged from V2-E - SCALE metrics are NOT folded in here.
export function shiFor(s: Seller, iporPct: number): number {
  const ofr = iporPct;
  const returnInv = 100 - (s.health === 'healthy' ? 12 : 19);
  const snps = Math.max(0, s.healthScore - 8);
  const engagement = s.tier === 'Gold' || s.tier === 'Platinum' ? 80 : s.tier === 'Silver' ? 60 : 45;
  const revGrowth = s.health === 'healthy' ? 72 : 46;
  return Math.round(ofr * 0.25 + returnInv * 0.2 + snps * 0.2 + engagement * 0.1 + s.healthScore * 0.1 + revGrowth * 0.15);
}

function avg(a: number[]): number { return a.reduce((x, y) => x + y, 0) / Math.max(1, a.length); }

// Courier Health Index (REVIEW-SCALE H / Data-Analyst Q6): a SEPARATE index built from SCALE's L1
// metrics (COD-RTO, on-time, damage, SLA-breach share) - deliberately NOT merged into SHI, so the
// tested SHI distribution stays intact. The UI bridges them ("CHI is dragging SHI by ~Z points").
export function chiFor(orders: Order[], sellerId: string): number {
  const os = orders.filter((o) => o.sellerId === sellerId);
  if (os.length === 0) return 80;
  const fleet = ['bluedart', 'delhivery'];
  let rto = 0, onTime = 0, dmg = 0;
  for (const o of os) {
    const z = zoneClassFor(o.pincode);
    const ps = fleet.map((id) => perfFor(courier(id), z, o.paymentMode));
    rto += avg(ps.map((p) => p.rtoRate));
    onTime += avg(ps.map((p) => p.onTime));
    dmg += avg(ps.map((p) => p.damageRate));
  }
  const n = os.length;
  const breachShare = slaRiskQueue(orders, sellerId).filter((q) => q.risk.severity === 'high').length / n;
  return Math.round(100 * (0.3 * (1 - rto / n) + 0.25 * (onTime / n) + 0.2 * (1 - dmg / n) + 0.25 * (1 - Math.min(1, breachShare))));
}

// The estimated SHI points the courier gap is dragging (the bridge narrative).
export function chiDragOnShi(chi: number): number {
  return Math.max(0, Math.round((82 - chi) * 0.25));
}
