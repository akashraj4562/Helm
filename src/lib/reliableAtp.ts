import type { AtpSource, Provenance, Sku } from '../types';
import { DEMO_NOW } from './util';
import { sourceProfile } from './sourceRegistry';

// The Inventory Truth engine (BUILD-PLAN-V2 S2) - the v2 spine, alongside the landed-margin engine.
// Pure, integer units, clamp-at-zero. phantom = raw - reliable is the v2 tie-out invariant.
export type AtpLine = { label: string; units: number; provenance: Provenance };
export type ReliableAtp = {
  source: string;
  rawAtp: number;
  reliableAtp: number;
  phantom: number;
  lines: AtpLine[];
  projectedInputs: Provenance[];
};

const measured = (source: string): Provenance => ({ basis: 'measured', source, asOf: DEMO_NOW });
const derived = (source: string): Provenance => ({ basis: 'derived', source, asOf: DEMO_NOW });
const projected = (source: string, confidence: number): Provenance => ({ basis: 'projected', confidence, source, asOf: DEMO_NOW });
const pct = (n: number) => `${Math.round(n * 100)}%`;

export function computeReliableAtp(i: AtpSource): ReliableAtp {
  const p = sourceProfile(i.source);
  const feedAgeUnits = Math.round(i.rawAtp * p.feedAgeRisk);
  const unreliableUnits = Math.round(i.rawAtp * (1 - p.fulfilmentRate));
  const reliable = Math.max(
    0,
    i.rawAtp - i.qcHold - i.damagedBlocked - i.reserved - feedAgeUnits - unreliableUnits - i.scarcityReserve,
  );
  const lines: AtpLine[] = [
    { label: `Raw ATP (${p.label})`, units: i.rawAtp, provenance: measured('feed') },
    { label: 'QC hold (returns not yet QC-passed)', units: -i.qcHold, provenance: measured('returns') },
    { label: 'Damaged-blocked', units: -i.damagedBlocked, provenance: measured('qc') },
    { label: 'Reserved (campaign/wholesale)', units: -i.reserved, provenance: measured('reservations') },
    { label: `Feed-age risk (${pct(p.feedAgeRisk)})`, units: -feedAgeUnits, provenance: projected('feed-age', 1 - p.feedAgeRisk) },
    { label: `Unreliable source (${pct(1 - p.fulfilmentRate)})`, units: -unreliableUnits, provenance: projected('source-reliability', p.fulfilmentRate) },
    { label: 'Scarcity reserve', units: -i.scarcityReserve, provenance: derived('policy') },
  ];
  return {
    source: i.source,
    rawAtp: i.rawAtp,
    reliableAtp: reliable,
    phantom: i.rawAtp - reliable,
    lines,
    projectedInputs: lines.filter((l) => l.provenance.basis === 'projected').map((l) => l.provenance),
  };
}

// Sources for a SKU; falls back to a single own-warehouse source derived from stock if unseeded.
export function skuAtpSources(sku: Sku): AtpSource[] {
  if (sku.sources && sku.sources.length) return sku.sources;
  return [{ source: 'own_wh', rawAtp: sku.stock, qcHold: Math.round(sku.reserved * 0.5), damagedBlocked: 0, reserved: sku.reserved, scarcityReserve: sku.buyBoxWon ? 1 : 0 }];
}

export type SkuAtp = { raw: number; reliable: number; phantom: number; per: ReliableAtp[] };
export function reliableAtpForSku(sku: Sku): SkuAtp {
  const per = skuAtpSources(sku).map(computeReliableAtp);
  const raw = per.reduce((a, r) => a + r.rawAtp, 0);
  const reliable = per.reduce((a, r) => a + r.reliableAtp, 0);
  return { raw, reliable, phantom: raw - reliable, per };
}
