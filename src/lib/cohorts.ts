import type { Brand, Cohort } from '../types';

// Cohort math (REVIEW-ADANALYTICS P0-4). Within the brand's category, order by GMV (rank 1 = top).
// Leader = top-3 by GMV. Competitor = up to 6 directly above + up to 3 directly below (non-inclusive
// of the brand). Edge cases: a top-3 brand is itself a leader (competitors are the next ranks below);
// a near-bottom brand may have fewer than 3 below. Pure + tested.
export function cohortFor(brands: Brand[], brandId: string): Cohort {
  const me = brands.find((b) => b.id === brandId);
  if (!me) return { leaders: [], competitors: [] };
  const ranked = brands.filter((b) => b.categoryId === me.categoryId).sort((a, b) => a.gmvRank - b.gmvRank);
  const idx = ranked.findIndex((b) => b.id === brandId);
  const leaders = ranked.slice(0, 3);
  const above = ranked.slice(Math.max(0, idx - 6), idx);
  const below = ranked.slice(idx + 1, idx + 1 + 3);
  const competitors = [...above, ...below].filter((b) => b.id !== brandId);
  return { leaders, competitors };
}

// Cohort benchmark = unweighted mean of the cohort brands' metric (P0-4).
export function benchmark(cohort: Brand[], metric: (b: Brand) => number): number {
  if (cohort.length === 0) return 0;
  return Math.round((cohort.reduce((a, b) => a + metric(b), 0) / cohort.length) * 10) / 10;
}

// ASP-tier bucketing helper - group a category's brands into High/Med/Low by GMV-ordered thirds is
// done at seed time; this exposes the tier label for display.
export function tierBrands(brands: Brand[], categoryId: string, tier: Brand['aspTier']): Brand[] {
  return brands.filter((b) => b.categoryId === categoryId && b.aspTier === tier).sort((a, b) => a.gmvRank - b.gmvRank);
}
