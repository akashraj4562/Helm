import { clamp01 } from './util';

// The single source-reliability register (BUILD-PLAN-V2 S2). feed_age_risk and fulfilment_rate are
// named illustrative configurable defaults (NOT ML). Both these AND the allocation P(cancel) read
// this one register, so the penalties co-move (a downgraded source is both ATP-penalised and
// allocation-penalised).
// shipMultiplier: a closer/cheaper node has lower freight - but freight is not the only cost
// (a cheap-but-unreliable source can lose on Expected_cost once cancellation risk is priced in).
export type SourceProfile = { id: string; label: string; feedAgeRisk: number; fulfilmentRate: number; shipMultiplier: number; downgraded?: boolean };

export const REGISTRY: Record<string, SourceProfile> = {
  own_wh: { id: 'own_wh', label: 'Own warehouse', feedAgeRisk: 0.0, fulfilmentRate: 0.99, shipMultiplier: 1.0 },
  fbf: { id: 'fbf', label: 'FBF', feedAgeRisk: 0.02, fulfilmentRate: 0.97, shipMultiplier: 0.9 },
  threepl_a: { id: 'threepl_a', label: '3PL-A', feedAgeRisk: 0.08, fulfilmentRate: 0.92, shipMultiplier: 0.85 },
  threepl_b: { id: 'threepl_b', label: '3PL-B', feedAgeRisk: 0.2, fulfilmentRate: 0.84, shipMultiplier: 0.8, downgraded: true },
  channel_qc: { id: 'channel_qc', label: 'Quick-commerce feed', feedAgeRisk: 0.1, fulfilmentRate: 0.9, shipMultiplier: 1.05 },
  channel_stale: { id: 'channel_stale', label: 'Stale channel feed', feedAgeRisk: 0.18, fulfilmentRate: 0.85, shipMultiplier: 1.1 },
};

export function sourceProfile(id: string): SourceProfile {
  return REGISTRY[id] ?? REGISTRY.own_wh!;
}

// P(cancel) co-moves with feed-age and fulfilment from the same register.
export function pCancel(id: string): number {
  const p = sourceProfile(id);
  return clamp01(p.feedAgeRisk * 0.5 + (1 - p.fulfilmentRate));
}

export const SOURCES = Object.values(REGISTRY);
