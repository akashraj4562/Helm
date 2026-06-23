import type { Money } from './money';
import type { Provenance } from './provenance';

// One line of a landed-margin breakdown. Positive = revenue, negative = a deduction.
export type MarginLine = { label: string; valuePaise: Money; provenance: Provenance };

export type LandedMargin = {
  revenuePaise: Money;
  lines: MarginLine[];
  netPaise: Money; // sum of all lines, ties out to the paisa
  marginPct: number; // netPaise / revenuePaise (fraction)
};

export type RoutingTier = 'AUTO' | 'ONE_TAP' | 'REVIEW' | 'ESCALATE';

export type DecisionStatus =
  | 'PENDING' // in the queue, awaiting a human (ONE_TAP / REVIEW)
  | 'AUTO_EXECUTED' // acted at >=97%, now a View-record
  | 'APPROVED'
  | 'DENIED'
  | 'OVERRIDDEN'
  | 'ESCALATED'; // < 75% or guardrail-forced, needs a human now

export type AgentId =
  | 'listing' | 'pricing' | 'inventory' | 'fulfilment' | 'returns'
  | 'finance' | 'logistics' | 'growth' | 'health' | 'compliance' | 'voc';

export type Evidence = { label: string; value: string; provenance: Provenance };

export type DecisionOption = {
  optionId: string;
  label: string;
  confidence: number; // 0..1, deterministic (see lib/confidence.ts)
  landedMargin: LandedMargin;
  deltaPaise: Money; // net ₹ change vs the status quo (can be negative)
  reversible: boolean;
  lowValue: boolean; // below the auto-execute money cap
  recommended?: boolean;
};

// Reasons a decision can never auto-act, regardless of confidence (spec section 7).
export type GuardrailFlag =
  | 'person_impacting' | 'cross_authority' | 'policy_violating'
  | 'above_cap' | 'store_offline' | 'bulk_deactivation' | 'floor_breach';

export type Decision = {
  decisionId: string;
  sellerId: string;
  agentId: AgentId;
  domainLabel: string;
  title: string; // imperative one-liner
  rationale: string;
  triggeredBy: string; // SenseEvent id
  createdAt: string; // IST
  options: DecisionOption[];
  recommendedOptionId: string;
  confidence: number; // confidence of the recommended option
  deltaPaise: Money; // delta of the recommended option
  evidence: Evidence[];
  policyRefs: string[];
  guardrails: GuardrailFlag[];
  reversibility: 'reversible' | 'one_way';
  routingTier: RoutingTier;
  status: DecisionStatus;
  writeBackTarget: string; // 'Pricing' | 'Orders' | 'Claims' ...
  writeBackStatus: 'written' | 'pending' | 'na';
  ledgerEntryId?: string;
  resolvedAt?: string;
  resolvedBy?: string;
  clusterId?: string; // Today clustering
  sku?: string;
  orderId?: string;
};

export type SenseEvent = {
  id: string;
  sellerId: string;
  kind: string;
  summary: string;
  at: string; // IST
};

export type LedgerEntry = {
  ledgerEntryId: string;
  decisionId: string;
  agentId: AgentId;
  sellerId: string;
  metric: string; // what was predicted, e.g. 'GMV uplift'
  predictedPaise: Money;
  actualPaise: Money;
  precisionPct: number; // 100 - abs%err
  closedAt: string;
};
