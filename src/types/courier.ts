import type { Money } from './money';
import type { PaymentMode } from './order';

// SCALE - the Smart Courier Allocation Engine (SPEC-SCALE, REVIEW-SCALE build contract).
// Deterministic seeded intelligence in the same mould as reliableAtp/allocation (NOT ML).

export type Sensitivity = 'standard' | 'fragile' | 'high_value';
// Zone-class is the seed granularity for "per-lane" (REVIEW-SCALE Q3). tier2 is split
// direct/relay - the biggest within-class variance at low seed cost.
export type ZoneClass = 'metro' | 'tier2_direct' | 'tier2_relay' | 'tier3';
export type CourierCapability = 'fragile' | 'high_value' | 'cold_chain';
export type SmartTag = 'on_track' | 'delayed_in_transit' | 'pickup_missed' | 'address_issue';
export type Severity = 'high' | 'med' | 'low';

// Per (zoneClass x paymentMode) blended performance (already decay-blended 0.6*7d + 0.4*30d).
// All components are independent axes in [0,1] (see REVIEW-SCALE A: codSuccess is a GATE not a
// score ingredient; rto+ndr are fused to avoid triple-counting).
export type CourierPerf = {
  onTime: number;
  firstMilePickupRate: number;
  rtoRate: number;
  ndrRate: number;
  codSuccess: number;
  damageRate: number;
  zonePerf: number; // delivered_in_zone / shipped_in_zone for this courier x zoneClass
  obs7d: number; // observation count (for decay floors / cold-start)
  obs30d: number;
};

export type Courier = {
  id: string;
  name: string;
  capabilities: CourierCapability[];
  zones: ZoneClass[];
  volumetricDivisor: number; // chargeable = max(dead, lxbxh/divisor)
  codRemittanceLagDays: number; // working-capital blockage for COD
  baseFreightMultiplier: number;
  base: CourierPerf; // metro x PREPAID baseline; perfFor() derives the other lane-class cells
  penalized?: boolean; // freshly auto-downgraded today (the Learn loop)
  deprecatedRoutes?: ZoneClass[]; // auto-deprecated past thresholds
};

export type CourierScorecard = {
  courierId: string;
  zoneClass: ZoneClass;
  paymentMode: PaymentMode;
  score: number; // 0..1
  trend7d: number; // delta vs 7d ago
  subFactors: { label: string; value: number }[];
  projected?: boolean; // cold-start / below observation floor
};

export type SlaContract = {
  id: string;
  courierId: string;
  zoneClass: ZoneClass;
  slaDays: number;
  violations: number;
  lastViolationAt?: string;
  scorecardPenalty: number; // points docked from the courier score
};

export type RoutingRule = {
  weights: { cost: number; sla: number; rto: number }; // sliders, sum ~1
  whitelist: string[];
  ban: string[];
  skuPrefs: { sku: string; courierId: string }[];
  rtoInsurance: boolean;
  codRtoThresholdOverride?: number;
};

export type ExceptionPattern = 'non_movement' | 'looping' | 'wrong_pincode' | 'repeated_fail';
export type ExceptionCase = {
  id: string;
  orderId: string;
  pattern: ExceptionPattern;
  smartTag: SmartTag;
  interventions: string[];
  status: 'auto_recovered' | 'escalated' | 'in_progress';
  attempts: number;
};

export type AddressType = 'residential' | 'office' | 'remote' | 'gated';
export type RoutingDecisionLog = {
  id: string;
  orderId: string;
  chosenCourierId: string;
  chosenScore: number;
  runnerUpId?: string;
  runnerUpScore?: number;
  paymentMode: PaymentMode;
  zoneClass: ZoneClass;
  addressType: AddressType;
  rationale: string;
  expectedLandedCostPaise: Money;
  override?: { by: string; toCourierId: string };
};

export type AddressRisk = {
  pincode: string;
  locality?: string;
  riskLevel: Severity;
  reason: string;
  fraudBlacklisted?: boolean;
};

// The bundle of SCALE entities seeded into the world (standalone; does not mutate order/decision
// counts, so the 312 invariant is untouched in Chunk A).
export type ScaleWorld = {
  couriers: Courier[];
  scorecards: CourierScorecard[];
  slaContracts: SlaContract[];
  exceptions: ExceptionCase[];
  decisionLogs: RoutingDecisionLog[];
  addressRisks: AddressRisk[];
  routingRule: RoutingRule;
};
