import type {
  AltPurchaseRow, Brand, BrandMetrics, BrandOpportunity, ComplementaryRow, FunnelPoint,
  SearchTermRow, TopSellerRow,
} from '../types';
import { brandFunnel, funnelMonotonic } from './adFunnel';

// AdAnalytics seeded world (REVIEW-ADANALYTICS P0-8). Standalone + deterministic (like scaleWorld),
// so generate.ts and the sacred 312 are untouched. Category uses an existing rateCard id ('beauty')
// with a cosmetic label "Baby Care" - no new category that would shift settlement invariants.

const CAT = 'beauty';
const CAT_LABEL = 'Baby Care';
// 12 on-platform brands ranked by GMV (1 = top) + 1 external advertiser (rank 13, no purchase data).
const BRAND_NAMES = [
  'Pampers', "Johnson's Baby", 'Himalaya Baby', 'Mamaearth', 'Huggies', 'Sebamed',
  'Mother Sparsh', 'TinyTots', 'Chicco', 'Pigeon', 'MeeMee', 'LuvLap',
];
export const ACTIVE_BRAND_ID = 'br-08'; // TinyTots - a mid-rank Med-tier brand, so cohorts compute
const EXTERNAL_BRAND_ID = 'br-ext';

function tierFor(rank: number): Brand['aspTier'] {
  return rank <= 4 ? 'High' : rank <= 8 ? 'Med' : 'Low';
}

const BRANDS: Brand[] = [
  ...BRAND_NAMES.map((name, i): Brand => ({
    id: `br-${String(i + 1).padStart(2, '0')}`, name, categoryId: CAT, categoryLabel: CAT_LABEL,
    aspTier: tierFor(i + 1), gmvRank: i + 1, sellerIds: [`s${(i % 4) + 1}`], visibility: 'on_platform',
  })),
  { id: EXTERNAL_BRAND_ID, name: 'GlowBaby (external)', categoryId: CAT, categoryLabel: CAT_LABEL, aspTier: 'Med', gmvRank: 13, sellerIds: [], visibility: 'external' },
];

function metricsFor(b: Brand): BrandMetrics {
  const strength = 13 - b.gmvRank; // 12 (top) .. 1 (bottom)
  const aw = 800 + strength * 160;
  const adsAw = Math.round(aw * (0.22 + b.gmvRank * 0.008));
  const co = Math.round(aw * (0.34 + strength * 0.006));
  const adsCo = Math.round(co * (0.26 + b.gmvRank * 0.006));
  const ext = b.visibility === 'external';
  const pu = ext ? undefined : Math.round(co * (0.32 + strength * 0.004));
  const adsPu = pu === undefined ? undefined : Math.round(pu * 0.3);
  return {
    brandId: b.id, impressions: aw * 3, adsImpressions: adsAw * 3,
    organicSearchImpr: aw, paidSearchImpr: adsAw,
    searchQueries: 120 + strength * 30, brandFilters: 40 + strength * 12,
    awarenessU: aw, adsAwarenessU: adsAw,
    ppv: co * 2, adsPpv: adsCo * 2, engagedPpv: Math.round(co * 0.8),
    considerationU: co, adsConsiderationU: adsCo,
    grossUnits: pu === undefined ? undefined : Math.round(pu * 1.2),
    revenuePaise: pu === undefined ? undefined : pu * 150000,
    purchaseU: pu, adsPurchaseU: adsPu,
  };
}

function timeSeriesFor(b: Brand): FunnelPoint[] {
  const m = metricsFor(b);
  return ['Mar', 'Apr', 'May', 'Jun'].map((period, i) => {
    const g = 0.85 + i * 0.05; // grows over time
    return {
      period,
      awarenessU: Math.round(m.awarenessU * g),
      considerationU: Math.round(m.considerationU * g),
      purchaseU: m.purchaseU === undefined ? undefined : Math.round(m.purchaseU * g),
    };
  });
}

const SEARCH_TERMS: SearchTermRow[] = [
  { keyword: 'baby lotion', kind: 'generic', volume: 48200, organicSovPct: 9.4, adsSovPct: 6.1, adsCtrPct: 1.8, adsCpcPaise: 1400, topOrganic: 'Himalaya Baby Lotion', topPla: 'Pampers' },
  { keyword: 'baby wipes', kind: 'generic', volume: 39800, organicSovPct: 7.1, adsSovPct: 4.3, adsCtrPct: 2.1, adsCpcPaise: 1100, topOrganic: 'Pampers Wipes', topPla: 'Huggies' },
  { keyword: 'tinytots lotion', kind: 'own', volume: 6200, organicSovPct: 71.0, adsSovPct: 58.0, adsCtrPct: 4.7, adsCpcPaise: 800, topOrganic: 'TinyTots Lotion', topPla: 'TinyTots' },
  { keyword: 'mamaearth lotion', kind: 'competitor', volume: 21400, organicSovPct: 2.2, adsSovPct: 1.1, adsCtrPct: 1.4, adsCpcPaise: 1600, topOrganic: 'Mamaearth Lotion', topPla: 'Mamaearth' },
  { keyword: 'newborn diapers', kind: 'generic', volume: 33100, organicSovPct: 5.6, adsSovPct: 3.2, adsCtrPct: 2.4, adsCpcPaise: 1900, topOrganic: 'Pampers New Baby', topPla: 'Pampers' },
  { keyword: 'baby massage oil', kind: 'generic', volume: 27600, organicSovPct: 8.8, adsSovPct: 5.0, adsCtrPct: 1.9, adsCpcPaise: 1300, topOrganic: 'Sebamed Oil', topPla: 'Mother Sparsh' },
];
const ALT_PURCHASE: AltPurchaseRow[] = [
  { brandName: 'Mamaearth', sharePct: 28 }, { brandName: 'Himalaya Baby', sharePct: 22 },
  { brandName: 'Sebamed', sharePct: 17 }, { brandName: 'Mother Sparsh', sharePct: 12 },
];
const COMPLEMENTARY: ComplementaryRow[] = [
  { product: 'Baby wipes', category: 'Baby Care', sharePct: 34 }, { product: 'Diapers', category: 'Baby Care', sharePct: 26 },
  { product: 'Baby shampoo', category: 'Baby Care', sharePct: 19 }, { product: 'Feeding bottle', category: 'Feeding', sharePct: 11 },
];
const TOP_SELLERS: TopSellerRow[] = [
  { sellerName: 'Kanha Lifestyle', unitsPct: 41 }, { sellerName: 'Adarsh Home', unitsPct: 33 }, { sellerName: 'Volt Electronics', unitsPct: 26 },
];
const OPPORTUNITIES: BrandOpportunity[] = [
  { id: 'OPP-1', stage: 'Consideration', dimension: 'women 25-34, South', gapPts: 9, isPaidGap: true, keyword: 'baby lotion', projectedLiftPaise: 21000000, confidence: 0.82, summary: 'Consideration SOV trails leaders by 9 pts among women 25-34 in the South - the gap is paid, not organic. The generic "baby lotion" has your largest Ads-SOV gap.' },
  { id: 'OPP-2', stage: 'Awareness', dimension: 'overall', gapPts: 2, isPaidGap: false, projectedLiftPaise: 0, confidence: 0.9, summary: 'Awareness is organically strong (within 2 pts of leaders) - do not over-spend here; redeploy to Consideration.' },
];

export type BrandWorld = {
  brands: Brand[];
  metrics: Record<string, BrandMetrics>;
  timeSeries: Record<string, FunnelPoint[]>;
  searchTerms: SearchTermRow[];
  altPurchases: AltPurchaseRow[];
  complementary: ComplementaryRow[];
  topSellers: TopSellerRow[];
  opportunities: BrandOpportunity[];
};

let _bw: BrandWorld | null = null;
export function brandWorld(): BrandWorld {
  if (_bw) return _bw;
  const metrics: Record<string, BrandMetrics> = {};
  const timeSeries: Record<string, FunnelPoint[]> = {};
  for (const b of BRANDS) { metrics[b.id] = metricsFor(b); timeSeries[b.id] = timeSeriesFor(b); }
  _bw = { brands: BRANDS, metrics, timeSeries, searchTerms: SEARCH_TERMS, altPurchases: ALT_PURCHASE, complementary: COMPLEMENTARY, topSellers: TOP_SELLERS, opportunities: OPPORTUNITIES };
  return _bw;
}

// Brand-world invariants (REVIEW-ADANALYTICS P0-3/P0-5) - runs at startup + in seed.test.ts.
export function validateBrandWorld(): void {
  const bw = brandWorld();
  for (const b of bw.brands) {
    const m = bw.metrics[b.id]!;
    const f = brandFunnel(m);
    if (!funnelMonotonic(f)) throw new Error(`Brand funnel not monotonic for ${b.id}`);
    for (const s of [f.awareness, f.consideration, ...(f.purchase ? [f.purchase] : [])]) {
      if (s.organicU + s.adsU !== s.totalU) throw new Error(`Brand ${b.id} stage organic+ads != total`);
    }
    if (b.visibility === 'external' && f.purchase !== undefined) throw new Error(`External brand ${b.id} must have undefined purchase`);
  }
}
