// Every number that reaches a screen carries where it came from.
// This is what makes "never fake precision" enforceable rather than aspirational.
export type ProvenanceBasis = 'measured' | 'projected' | 'derived';

export type Provenance = {
  basis: ProvenanceBasis;
  confidence?: number; // 0..1, present when basis is 'projected'
  source: string; // e.g. 'rate-card', 'forecasting', 'vision'
  asOf: string; // IST ISO timestamp
};
