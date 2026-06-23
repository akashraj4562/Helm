import { describe, expect, it } from 'vitest';
import { routeTier } from './routeDecision';
import type { DecisionOption } from '../types';

const opt = (over: Partial<DecisionOption>): DecisionOption => ({
  optionId: 'o', label: 'x', confidence: 0.99,
  landedMargin: { revenuePaise: 0, lines: [], netPaise: 0, marginPct: 0 },
  deltaPaise: 0, reversible: true, lowValue: true, ...over,
});

describe('routeTier one-way doors', () => {
  it('a one-way (irreversible) action never auto-executes even at 99% confidence', () => {
    expect(routeTier(opt({ reversible: false, confidence: 0.99 }), [])).toBe('REVIEW');
  });
  it('a one-way action below the review threshold escalates', () => {
    expect(routeTier(opt({ reversible: false, confidence: 0.5 }), [])).toBe('ESCALATE');
  });
  it('a reversible high-confidence low-value action still auto-executes', () => {
    expect(routeTier(opt({ reversible: true, lowValue: true, confidence: 0.99 }), [])).toBe('AUTO');
  });
});
