import type { Provenance } from '../types';
import { clamp01 } from './util';

// Confidence is DETERMINISTIC, never an LLM self-score (AI + Data review).
// Weakest-link: the recommendation is only as trustworthy as its least-certain projected input,
// modulated by how clean the agent's own decision signal is.
export function deriveConfidence(projectedInputs: Provenance[], signalQuality: number): number {
  const confidences = projectedInputs
    .filter((p) => p.basis === 'projected' && typeof p.confidence === 'number')
    .map((p) => p.confidence as number);
  const weakest = confidences.length ? Math.min(...confidences) : 1;
  return clamp01(weakest * signalQuality);
}
