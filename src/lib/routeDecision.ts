import type { DecisionOption, DecisionStatus, GuardrailFlag, RoutingTier } from '../types';

// The confidence gates (spec section 7 / BUILD-PLAN S4).
export const GATES = { AUTO: 0.97, ONE_TAP: 0.9, REVIEW: 0.75 } as const;

// Any guardrail flag means a human must act, regardless of confidence.
export function hasGuardrail(guardrails: GuardrailFlag[]): boolean {
  return guardrails.length > 0;
}

// The ONLY place a routing tier is decided. Agents never set this themselves.
export function routeTier(opt: DecisionOption, guardrails: GuardrailFlag[]): RoutingTier {
  // One-way doors never auto-execute or 1-tap, regardless of confidence (BUILD-PLAN-V2 S3).
  if (!opt.reversible) {
    return opt.confidence >= GATES.REVIEW ? 'REVIEW' : 'ESCALATE';
  }
  if (hasGuardrail(guardrails)) {
    return opt.confidence >= GATES.REVIEW ? 'REVIEW' : 'ESCALATE';
  }
  if (opt.confidence >= GATES.AUTO && opt.reversible && opt.lowValue) return 'AUTO';
  if (opt.confidence >= GATES.ONE_TAP) return 'ONE_TAP';
  if (opt.confidence >= GATES.REVIEW) return 'REVIEW';
  return 'ESCALATE';
}

// Initial status from the tier: AUTO acts immediately; ESCALATE needs a human now;
// ONE_TAP / REVIEW sit PENDING in the queue.
export function initialStatus(tier: RoutingTier): DecisionStatus {
  if (tier === 'AUTO') return 'AUTO_EXECUTED';
  if (tier === 'ESCALATE') return 'ESCALATED';
  return 'PENDING';
}

export const TIER_LABEL: Record<RoutingTier, string> = {
  AUTO: 'Auto-executed',
  ONE_TAP: '1-tap assist',
  REVIEW: 'Review',
  ESCALATE: 'Escalate',
};
