import type { BrandFunnel, BrandMetrics, FunnelStage } from '../types';

// AdAnalytics funnel + SOV engine (REVIEW-ADANALYTICS P0-2/P0-3/P0-5). Pure + tested before any seed.

// A stage's organic + ads = total (arithmetic invariant). ads is clamped to total.
export function stage(total: number, ads: number): FunnelStage {
  const adsU = Math.max(0, Math.min(ads, total));
  return { totalU: total, adsU, organicU: total - adsU };
}

// Build the funnel from raw metrics. Purchase is undefined for external advertisers (P0-5, not 0).
export function brandFunnel(m: BrandMetrics): BrandFunnel {
  return {
    brandId: m.brandId,
    awareness: stage(m.awarenessU, m.adsAwarenessU),
    consideration: stage(m.considerationU, m.adsConsiderationU),
    purchase: m.purchaseU === undefined ? undefined : stage(m.purchaseU, m.adsPurchaseU ?? 0),
    views: m.impressions, ppv: m.ppv, grossUnits: m.grossUnits,
  };
}

// Monotonic invariant: Purchase_U <= Consideration_U <= Awareness_U (P0-3). undefined purchase passes.
export function funnelMonotonic(f: BrandFunnel): boolean {
  if (f.consideration.totalU > f.awareness.totalU) return false;
  if (f.purchase && f.purchase.totalU > f.consideration.totalU) return false;
  return true;
}

// SOV = brand value / cohort-scoped denominator (P0-2). Organic and Ads SOV use INDEPENDENT
// denominators (they do not sum to 100%). Returns a percentage to 1 dp.
export function sovPct(brandValue: number, scopeTotal: number): number {
  return scopeTotal <= 0 ? 0 : Math.round((brandValue / scopeTotal) * 1000) / 10;
}

// Branded Search Index (renamed from "Brand Recall", P0-2): an absolute volume count, NOT a share/gap.
export function brandedSearchIndex(m: BrandMetrics): number {
  return m.searchQueries + m.brandFilters;
}

// Conversion: PPV -> ATC proxy via the engaged-PPV share (a real ratio, not invented precision).
export function ppvToAtcPct(m: BrandMetrics): number {
  return m.ppv <= 0 ? 0 : Math.round((m.engagedPpv / m.ppv) * 1000) / 10;
}
