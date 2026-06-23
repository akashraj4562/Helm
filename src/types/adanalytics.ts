import type { Money } from './money';

// AdAnalytics - Brand Performance Intelligence (REVIEW-ADANALYTICS build contract). Brand is a
// FIRST-CLASS principal (P0-1), distinct from a seller; a brand sells through many sellers.

export type AspTier = 'High' | 'Med' | 'Low';
export type BrandVisibility = 'on_platform' | 'external';

export type Brand = {
  id: string;
  name: string;
  categoryId: string; // an existing rateCard category id (no new category - keeps settlement invariants)
  categoryLabel: string; // cosmetic label e.g. "Baby Care"
  aspTier: AspTier;
  gmvRank: number; // 1 = top GMV in the category
  sellerIds: string[];
  visibility: BrandVisibility; // external advertisers have no on-platform purchase data
};

// One funnel stage: unique users, split organic vs ads. organic = total - ads (arithmetic invariant).
export type FunnelStage = { totalU: number; adsU: number; organicU: number };

// Per-brand seeded raw metrics (the engine derives SOV/funnel/Branded-Search-Index from these).
export type BrandMetrics = {
  brandId: string;
  // Awareness
  impressions: number; adsImpressions: number; // home + search + browse
  organicSearchImpr: number; paidSearchImpr: number;
  searchQueries: number; brandFilters: number; // Branded Search Index inputs (absolute count)
  awarenessU: number; adsAwarenessU: number;
  // Consideration
  ppv: number; adsPpv: number; engagedPpv: number;
  considerationU: number; adsConsiderationU: number;
  // Purchase (undefined for external advertisers - P0-5, never 0)
  grossUnits: number | undefined; revenuePaise: Money | undefined;
  purchaseU: number | undefined; adsPurchaseU: number | undefined;
};

export type BrandFunnel = {
  brandId: string;
  awareness: FunnelStage;
  consideration: FunnelStage;
  purchase: FunnelStage | undefined; // undefined for external (renders hatched/modelled)
  views: number; ppv: number; grossUnits: number | undefined;
};

export type FunnelPoint = { period: string; awarenessU: number; considerationU: number; purchaseU: number | undefined };

export type Cohort = { leaders: Brand[]; competitors: Brand[] };

// A funnel metric benchmarked against the two cohorts (P0-4).
export type Benchmarked = { brand: number; leaderAvg: number; competitorAvg: number };

export type SearchTermKind = 'generic' | 'own' | 'competitor';
export type SearchTermRow = {
  keyword: string; kind: SearchTermKind; volume: number;
  organicSovPct: number; adsSovPct: number; adsCtrPct: number; adsCpcPaise: Money;
  topOrganic: string; topPla: string;
};

export type AltPurchaseRow = { brandName: string; sharePct: number };
export type ComplementaryRow = { product: string; category: string; sharePct: number };
export type TopSellerRow = { sellerName: string; unitsPct: number };

// A prioritized n=1 opportunity (the AI layer) - the gap the brand most trails its cohort.
export type BrandOpportunity = {
  id: string; stage: 'Awareness' | 'Consideration' | 'Purchase'; dimension: string;
  gapPts: number; isPaidGap: boolean; keyword?: string; projectedLiftPaise: Money; confidence: number;
  summary: string;
};
