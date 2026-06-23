import type { LedgerEntry, Money } from '../types';

// Precision of a single closed decision: 100 - absolute percentage error.
export function precisionPct(predictedPaise: Money, actualPaise: Money): number {
  if (predictedPaise === 0) return actualPaise === 0 ? 100 : 0;
  const err = Math.abs(actualPaise - predictedPaise) / Math.abs(predictedPaise);
  return Math.max(0, Math.min(100, Math.round((1 - err) * 100)));
}

export type LedgerStats = {
  count: number;
  precisionPct: number; // mean absolute precision over closed entries
  recoveredPaise: Money; // sum of actuals (value the system delivered)
};

export function ledgerStats(entries: LedgerEntry[]): LedgerStats {
  if (entries.length === 0) return { count: 0, precisionPct: 0, recoveredPaise: 0 };
  const sumPrecision = entries.reduce((s, e) => s + e.precisionPct, 0);
  const recovered = entries.reduce((s, e) => s + e.actualPaise, 0);
  return {
    count: entries.length,
    precisionPct: Math.round(sumPrecision / entries.length),
    recoveredPaise: recovered,
  };
}
