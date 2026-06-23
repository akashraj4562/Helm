import type { AgentId, Decision, DecisionOption, Evidence, GuardrailFlag } from '../types';
import { initialStatus, routeTier } from './routeDecision';
import { DEMO_NOW } from './util';

let n = 0;

// Runtime decision factory - used when a surface (e.g. Studio snap-to-live) proposes a new
// decision into the review-first drawer. Routing is computed the same way as the seed, so a
// live-created decision is governed identically to a seeded one.
export function buildDecision(p: {
  sellerId: string;
  agentId: AgentId;
  domainLabel: string;
  title: string;
  rationale: string;
  evidence: Evidence[];
  options: DecisionOption[];
  recommendedOptionId: string;
  writeBackTarget: string;
  guardrails?: GuardrailFlag[];
  sku?: string;
}): Decision {
  const rec = p.options.find((o) => o.optionId === p.recommendedOptionId) ?? p.options[0]!;
  const guardrails = p.guardrails ?? [];
  const tier = routeTier(rec, guardrails);
  const status = initialStatus(tier);
  n += 1;
  return {
    decisionId: `DC-NEW-${n}`,
    sellerId: p.sellerId,
    agentId: p.agentId,
    domainLabel: p.domainLabel,
    title: p.title,
    rationale: p.rationale,
    triggeredBy: 'studio',
    createdAt: DEMO_NOW,
    options: p.options,
    recommendedOptionId: rec.optionId,
    confidence: rec.confidence,
    deltaPaise: rec.deltaPaise,
    evidence: p.evidence,
    policyRefs: guardrails.length ? ['POL-NEW-LISTING'] : [],
    guardrails,
    reversibility: rec.reversible === false ? 'one_way' : 'reversible',
    routingTier: tier,
    status,
    writeBackTarget: p.writeBackTarget,
    writeBackStatus: status === 'AUTO_EXECUTED' ? 'written' : 'pending',
    sku: p.sku,
  };
}
