import type { Courier, CourierPerf, PaymentMode, Sensitivity, ZoneClass } from '../types';
import { clamp01 } from './util';

// SCALE courier-intelligence register (REVIEW-SCALE build contract). Named illustrative configurable
// defaults for Indian 3PLs (NOT ML, NOT any real carrier's published numbers). Deterministic.

// --- Named constants (REVIEW-SCALE A/D/G) ---
export const COLD_START_SCORE = 0.65; // cold-start / below-observation-floor baseline (tagged projected)
export const DECAY_W7 = 0.6; // 7d weight in the decay blend
export const DECAY_W30 = 0.4; // 30d weight
export const OBS_FLOOR_7D = 50; // min deliveries for the 7d window to count
export const OBS_FLOOR_30D = 200;
export const VOLUMETRIC_DIVISOR = 5000; // chargeable = max(deadGrams, l*b*h(cm)/divisor*1000)
// Learn-loop thresholds with hysteresis (REVIEW-SCALE D).
export const T_DOWN = 0.18; // rolling failure rate above this -> auto-downgrade
export const T_UP = 0.12; // below this for RESTORE_PERIODS -> auto-restore (T_UP < T_DOWN)
export const RESTORE_PERIODS = 3;
export const PENALTY = 0.12; // score points docked on downgrade
// Festival/strike overlay (Supply-Chain M5) - a configurable risk overlay, not a demand model.
export const CONTEXT_RTO_MULTIPLIER = 1.4;

// --- Category risk tiers (drives the COD-RTO matrix) ---
type RiskTier = 'low' | 'mid' | 'high';
const CATEGORY_RISK: Record<string, RiskTier> = {
  electronics: 'high', fashion: 'high', beauty: 'mid', home: 'mid',
  sports: 'mid', toys: 'mid', books: 'low', grocery: 'low',
};

// The 18-cell COD-RTO threshold matrix (Supply-Chain M4): max acceptable RTO% (fraction) for a COD
// order on category-risk-tier x zoneClass x buyerType. A courier above the cell is COD-blocked.
const ZONE_RTO_BASE: Record<ZoneClass, number> = { metro: 0.12, tier2_direct: 0.16, tier2_relay: 0.2, tier3: 0.26 };
export function codRtoThreshold(category: string, zoneClass: ZoneClass, firstTimeBuyer: boolean): number {
  const tier = CATEGORY_RISK[category] ?? 'mid';
  const tierAdj = tier === 'low' ? 0.04 : tier === 'high' ? -0.03 : 0;
  const buyerAdj = firstTimeBuyer ? -0.04 : 0.03;
  return Math.max(0.06, Math.min(0.38, ZONE_RTO_BASE[zoneClass] + tierAdj + buyerAdj));
}

export function requiredCapability(sensitivity: Sensitivity): 'fragile' | 'high_value' | null {
  return sensitivity === 'fragile' ? 'fragile' : sensitivity === 'high_value' ? 'high_value' : null;
}

// --- The roster (base = metro x PREPAID; perfFor derives the rest) ---
const P = (
  onTime: number, fm: number, rto: number, ndr: number, cod: number, dmg: number, zp: number,
): CourierPerf => ({ onTime, firstMilePickupRate: fm, rtoRate: rto, ndrRate: ndr, codSuccess: cod, damageRate: dmg, zonePerf: zp, obs7d: 320, obs30d: 1400 });

export const COURIERS: Courier[] = [
  { id: 'bluedart', name: 'Bluedart', capabilities: ['fragile', 'high_value', 'cold_chain'], zones: ['metro', 'tier2_direct', 'tier2_relay', 'tier3'], volumetricDivisor: 5000, codRemittanceLagDays: 3, baseFreightMultiplier: 1.25, base: P(0.97, 0.98, 0.05, 0.04, 0.96, 0.01, 0.97) },
  { id: 'delhivery', name: 'Delhivery', capabilities: ['fragile', 'high_value'], zones: ['metro', 'tier2_direct', 'tier2_relay', 'tier3'], volumetricDivisor: 5000, codRemittanceLagDays: 4, baseFreightMultiplier: 1.0, base: P(0.94, 0.95, 0.08, 0.06, 0.93, 0.02, 0.94) },
  { id: 'ecom', name: 'Ecom Express', capabilities: ['fragile'], zones: ['metro', 'tier2_direct', 'tier2_relay', 'tier3'], volumetricDivisor: 4500, codRemittanceLagDays: 6, baseFreightMultiplier: 0.92, base: P(0.91, 0.92, 0.11, 0.08, 0.9, 0.03, 0.91) },
  { id: 'xpressbees', name: 'XpressBees', capabilities: [], zones: ['metro', 'tier2_direct', 'tier2_relay', 'tier3'], volumetricDivisor: 4500, codRemittanceLagDays: 5, baseFreightMultiplier: 0.86, base: P(0.89, 0.9, 0.13, 0.1, 0.88, 0.04, 0.89) },
  { id: 'shadowfax', name: 'Shadowfax', capabilities: [], zones: ['metro', 'tier2_direct', 'tier2_relay'], volumetricDivisor: 4000, codRemittanceLagDays: 5, baseFreightMultiplier: 0.82, base: P(0.92, 0.93, 0.12, 0.09, 0.87, 0.05, 0.9) },
  { id: 'delcon', name: 'Delcon Logistics', capabilities: [], zones: ['metro', 'tier2_direct', 'tier2_relay', 'tier3'], volumetricDivisor: 4000, codRemittanceLagDays: 12, baseFreightMultiplier: 0.74, base: P(0.84, 0.85, 0.19, 0.14, 0.8, 0.07, 0.83), penalized: true, deprecatedRoutes: ['tier3'] },
];

export function courier(id: string): Courier {
  return COURIERS.find((c) => c.id === id) ?? COURIERS[1]!;
}

// Deterministic per-lane-class cell from the base profile. As the zone gets remoter, on-time /
// pickup / zonePerf fall and RTO/NDR/damage rise; COD adds an RTO bump (cash-on-delivery refusals).
const ZONE_STEP: Record<ZoneClass, number> = { metro: 0, tier2_direct: 1, tier2_relay: 2, tier3: 3 };
export function perfFor(c: Courier, zoneClass: ZoneClass, payment: PaymentMode): CourierPerf {
  const s = ZONE_STEP[zoneClass];
  const codBump = payment === 'COD' ? 1 : 0;
  const b = c.base;
  return {
    onTime: clamp01(b.onTime - 0.03 * s),
    firstMilePickupRate: clamp01(b.firstMilePickupRate - 0.02 * s),
    rtoRate: clamp01(b.rtoRate + 0.035 * s + 0.05 * codBump),
    ndrRate: clamp01(b.ndrRate + 0.025 * s + 0.03 * codBump),
    codSuccess: clamp01(b.codSuccess - 0.04 * s),
    damageRate: clamp01(b.damageRate + 0.01 * s),
    zonePerf: clamp01(b.zonePerf - 0.035 * s),
    obs7d: Math.max(0, b.obs7d - 60 * s),
    obs30d: Math.max(0, b.obs30d - 250 * s),
  };
}
