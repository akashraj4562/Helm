# Tech Lead Review - AdAnalytics

**Reviewer:** Tech Lead
**Review date:** 2026-06-23
**Spec:** `docs/SPEC-ADANALYTICS.md` (Section 13 + Brand/Advertiser persona)
**Scope:** AdAnalytics + 4th persona (Brand) -- net-new delta on top of the green V2-C build
  (19/19 tests, 41/41 routes, typecheck clean, `s1 Today = 312` invariant intact).
**Stack:** Vite + React + TS strict (verbatimModuleSyntax) + Tailwind + Zustand, port 5180.

---

## 1. What slots in cleanly vs. what is genuinely net-new

Before specifying new types, the right question (Principle 9) is: which AdAnalytics pieces are
**additive features on top of existing capabilities** and which require a **new foundational layer**?

| Piece | Assessment |
|---|---|
| Brand entity + persona | Net-new type + persona slot (the one genuinely foundational item) |
| Funnel time-series metrics (Awareness/Consideration/Purchase) | Net-new pure engine (`adFunnel.ts`) -- mirrors `landedMargin.ts` pattern |
| ASP cohort + GMV-rank benchmarking | Net-new pure engine (`cohorts.ts`) -- mirrors `reliableAtp.ts` pattern |
| SOV records (Organic / Ads) | New type; feeds `adFunnel.ts`; no existing type collision |
| Campaign Manager at brand scope | Reuses existing M13 `Ads.tsx` and `World.decisions` -- additive |
| Wallet / Billing at brand scope | Reuses existing M28 `WalletFinancing.tsx` + `Settlement` type -- additive |
| Brandstore at brand scope | Reuses existing M26 `Brand.tsx` -- additive |
| BI / Search Term Report at brand scope | Reuses existing M27 `Bi.tsx` shell -- additive |
| Report template (reused across report types) | One new shared component; no existing component conflict |
| AI recommendation -> `buildDecision` -> drawer | Reuses the exact existing pattern from `Bi.tsx` and `Brand.tsx` -- zero net-new infra |
| Audience Manager | New surface (demographic cuts); no type conflict with existing domain types |
| Seeded brand data (funnel TS, cohort ranks) | Additive to `generate.ts` -- must not perturb `s1 Today = 312` or settlement invariants |

**The single load-bearing piece is the Brand entity.** Everything else derives from it. If the Brand
type is ill-defined or ambiguously related to Seller, every surface that renders brand-scope data
will have a fragile coupling. The funnel and cohort engines are the second critical item -- they
are the computation foundation; without them, AdAnalytics is just static numbers.

---

## 2. Proposed types

### 2.1 Brand type (net-new -- `src/types/domain.ts` extension)

A Brand spans multiple Sellers and belongs to a category. It is not a Seller. One Seller can be
associated with one or more Brands (via a brand registry entry). The clearest data model:

```typescript
// src/types/domain.ts -- add:

export type BrandTier = 'leader' | 'competitor' | 'challenger';
// leader: top-3 GMV in category; competitor: 6-above + 3-below the subject brand;
// challenger: rest of category

export type AspCohort = 'high' | 'mid' | 'low';
// Partitioned by category: top third of ASP = high, bottom third = low, middle = mid

export type VisibilityScope = 'full_funnel' | 'awareness_consideration_only';
// full_funnel: on-platform brand with purchase data
// awareness_consideration_only: external advertiser; purchase is partial/modelled

export type Brand = {
  brandId: string;
  name: string;
  categoryId: string;        // must match a CATEGORIES entry in rateCard.ts
  sellerIds: string[];       // sellers who carry this brand's SKUs
  gmvRankInCategory: number; // 1-indexed; used to compute BrandTier + cohort membership
  aspCohort: AspCohort;
  brandTier: BrandTier;      // derived from gmvRankInCategory, but stored for demo clarity
  visibilityScope: VisibilityScope;
  enrolledInRegistry: boolean;
};
```

Rationale for `gmvRankInCategory` as a stored field: the cohort computation (spec Section 13B)
is deterministic given ranks. Storing the rank rather than computing it from GMV totals keeps
the seed simple and the engine pure -- same discipline as storing `returnPropensity` on Sku
rather than deriving it per-order.

### 2.2 Funnel-stage metrics (`src/types/adanalytics.ts` -- new file)

```typescript
// src/types/adanalytics.ts

import type { Money } from './money';

// Organic vs paid split appears on every funnel metric.
export type OrgPaidSplit = {
  organic: number;
  paid: number;
  total: number;   // always organic + paid
};

// One funnel stage snapshot (a point in the time-series).
export type FunnelSnapshot = {
  periodStart: string;       // IST
  periodEnd: string;         // IST
  awareness: OrgPaidSplit;   // unique users who viewed the brand on home/search/browse
  consideration: OrgPaidSplit; // unique users who viewed a brand product page (PPV)
  purchase: OrgPaidSplit;    // unique users who purchased
  viewsHomeSearchBrowse: OrgPaidSplit; // volume counter
  ppvCount: OrgPaidSplit;    // product page views
  grossUnitsSold: OrgPaidSplit; // gross units
  dataScope: 'full' | 'partial'; // 'partial' when visibilityScope = awareness_consideration_only
};

// Share of voice record -- organic and paid SOV for one brand in one period.
export type SovRecord = {
  brandId: string;
  categoryId: string;
  periodStart: string;
  periodEnd: string;
  // Discovery SOV
  discoverySOV: number;      // 0..1, brand's share of category home/search/browse views
  // PPV SOV
  ppvSOV: number;            // 0..1, brand's share of category product page views
  engagedPpvSOV: number;     // 0..1, share of engaged PPV (serviceability checks, scroll-to-ratings)
  // Search SOV split
  organicSearchSOV: number;  // % of organic search impressions attributed to brand
  adsSearchSOV: number;      // % of paid search impressions attributed to brand
};

// ASP cohort benchmark (spec Section 13B) -- the averaged funnel across a cohort.
export type CohortBenchmark = {
  categoryId: string;
  aspCohort: AspCohort;
  brandTier: BrandTier;      // which tier this benchmark represents
  brandCount: number;        // how many brands averaged into this benchmark
  awareness: OrgPaidSplit;
  consideration: OrgPaidSplit;
  purchase: OrgPaidSplit;
  discoverySOV: number;
  ppvSOV: number;
};

// A search term row (spec Section 13C Consideration sub-report).
export type SearchTermRow = {
  keyword: string;
  keywordType: 'generic' | 'own_brand' | 'competitor';
  volume: number;
  organicSOV: number;   // 0..1
  adsSOV: number;       // 0..1
  adsCTR: number;       // 0..1
  adsCPC: Money;        // paise per click
  topRankedOrganicProduct: string;  // SKU title
  topClickedAdsProduct: string;     // SKU title
};

// An AI-generated opportunity for a specific brand (spec Section 13E).
export type BrandOpportunity = {
  opportunityId: string;
  brandId: string;
  funnelStage: 'awareness' | 'consideration' | 'purchase';
  dimension: string;           // e.g. 'women 25-34 in South'
  gapVsCohort: number;         // in SOV points, positive = brand trails
  gapType: 'paid' | 'organic' | 'mixed';
  projectedLiftSOV: number;    // SOV points recoverable
  projectedGmvLiftPaise: Money;
  projectedConfidence: number; // 0..1
  nextStep: string;            // e.g. 'Launch awareness campaign targeting women 25-34'
  nextStepType: 'campaign' | 'content_fix' | 'keyword' | 'pricing';
  anomaly?: string;            // set if this opportunity is also an anomaly vs own trend
};

// Alternate Purchase row (spec Section 13C -- where the brand lost consideration stage).
export type AlternatePurchaseRow = {
  competitorBrandId: string;
  competitorBrandName: string;
  audienceOverlapPct: number;  // 0..1, how many viewers of this brand also bought competitor
  lostVolumeUnits: number;
};

// Complementary Purchase row (spec Section 13C -- bought alongside).
export type ComplementaryPurchaseRow = {
  productTitle: string;
  categoryId: string;
  attachRatePct: number;  // 0..1, among purchasers of this brand
};
```

### 2.3 World extension (`src/seed/generate.ts`)

```typescript
// Extend the World type:
export type World = {
  // ... existing fields ...
  brands: Brand[];                        // new
  brandFunnels: FunnelSnapshot[];         // per brand, per period -- the time-series
  brandSov: SovRecord[];                  // per brand, per period
  cohortBenchmarks: CohortBenchmark[];    // per category, ASP cohort, tier
  brandOpportunities: BrandOpportunity[]; // AI-layer seed (n=1 per brand)
};
```

### 2.4 Persona extension (`src/types/domain.ts`)

```typescript
// Extend the existing Persona union:
export type Persona = 'operator' | 'owner' | 'admin' | 'brand';

// Extend PERSONA_HOME in AppShell.tsx:
// const PERSONA_HOME: Record<Persona, string> = {
//   operator: '/today', owner: '/growth', admin: '/console', brand: '/brand/analytics'
// };
```

Zustand state needs one new field -- `activeBrandId: string` -- alongside `activeSellerId`. The
two switchers are siblings, not nested. A seller who also manages a brand switches between seller-
view and brand-view via the persona switcher; `activeBrandId` determines which brand data renders
in brand surfaces.

---

## 3. Pure engines

### 3.1 `cohorts.ts` -- ASP cohort + GMV-rank engine

```typescript
// src/lib/cohorts.ts

import type { Brand, AspCohort, BrandTier } from '../types';
import type { CohortBenchmark, FunnelSnapshot } from '../types/adanalytics';

// ASP cohort boundaries within a category.
// Input: all brands in the category, sorted by ASP desc.
// Output: each brand's cohort assignment.
// Pure function -- no store reads, no side effects. Deterministic given the input array.
export function assignAspCohorts(brandsInCategory: Brand[]): Map<string, AspCohort>;

// GMV rank -> BrandTier.
// leader: rank 1-3; competitor window: 6 directly above + 3 directly below subject brand;
// challenger: rest.
// Returns the tier of `subjectBrandId` and marks which other brands are in its competitor cohort.
export type CohortMembership = {
  subjectTier: BrandTier;
  leaderBrandIds: string[];      // top 3 by GMV rank
  competitorBrandIds: string[];  // 6-above + 3-below the subject
};
export function computeCohortMembership(
  subjectBrandId: string,
  allBrandsInCategory: Brand[],  // must include the subject
): CohortMembership;

// Compute the benchmark (averaged funnel) for a set of brand IDs over the latest period.
// Pure average -- integer arithmetic, rounds to nearest integer for unit counts.
export function computeCohortBenchmark(
  brandIds: string[],
  snapshots: FunnelSnapshot[],  // filter to the relevant period before passing in
  aspCohort: AspCohort,
  brandTier: BrandTier,
  categoryId: string,
): CohortBenchmark;
```

**Design note:** The competitor window (6-above + 3-below) is the spec's defined rule. Edge cases
are deterministic: if the subject brand is rank 2, there is only 1 brand above; take as many as
exist up to 6. If the subject brand is last, take only the 3 above. These boundary cases must
be explicit in the engine, not silently undefined. Seed data should place the subject brand at
rank 5 in a category of 12+ brands so the full window (6+3) demonstrates cleanly.

### 3.2 `adFunnel.ts` -- funnel metrics + SOV engine

```typescript
// src/lib/adFunnel.ts

import type { FunnelSnapshot, SovRecord, OrgPaidSplit } from '../types/adanalytics';
import type { Brand } from '../types';

// Funnel conversion rates (Awareness->Consideration, Consideration->Purchase).
// Returns rates as fractions 0..1, separately for organic and paid paths.
export type FunnelConversion = {
  awarenessToConsideration: { organic: number; paid: number; blended: number };
  considerationToPurchase: { organic: number; paid: number; blended: number };
  endToEnd: { organic: number; paid: number; blended: number };
};
export function funnelConversion(snapshot: FunnelSnapshot): FunnelConversion;

// SOV gap analysis: brand vs competitor cohort vs leader cohort.
// Returns the gap in SOV points (positive = brand trails, negative = brand leads).
export type SovGap = {
  vsCompetitorCohort: number;
  vsLeaderCohort: number;
};
export function sovGap(
  brandSov: SovRecord,
  competitorBenchmark: CohortBenchmark,
  leaderBenchmark: CohortBenchmark,
  metric: 'discoverySOV' | 'ppvSOV' | 'organicSearchSOV' | 'adsSearchSOV',
): SovGap;

// Organic vs paid share of a combined OrgPaidSplit metric.
export function organicShare(s: OrgPaidSplit): number;  // 0..1
export function paidShare(s: OrgPaidSplit): number;     // 0..1

// Funnel stage where the brand most underperforms vs its competitor cohort.
// Used by the AI layer to focus the n=1 recommendation.
export type WeakestStage = {
  stage: 'awareness' | 'consideration' | 'purchase';
  metric: string;
  gapPoints: number;
  gapType: 'paid' | 'organic' | 'mixed';
};
export function weakestFunnelStage(
  brandSov: SovRecord,
  competitorBenchmark: CohortBenchmark,
): WeakestStage;
```

**Design note:** `adFunnel.ts` and `cohorts.ts` are intentionally separate files. `cohorts.ts`
owns the grouping logic (which brands belong to which bucket); `adFunnel.ts` owns the rate and
gap computation on the resulting data. This mirrors the pattern of `reliableAtp.ts` (computation)
and `sourceRegistry.ts` (configuration) being separate.

---

## 4. The Brand persona and the 4th persona slot

### 4.1 How to add it without breaking the 3-persona system

The existing `Persona` type is `'operator' | 'owner' | 'admin'`. Extending to add `'brand'` is a
one-line union extension. The consequences that must be handled:

- `PERSONA_HOME` in `AppShell.tsx` must map `'brand'` to `/brand/analytics`.
- `personaLabel` in `useStore.ts` must return a label for `'brand'`.
- `TopBar` in `AppShell.tsx` renders a persona switcher. The `'brand'` persona should also surface
  an `activeBrandId` switcher (showing the brands associated with `activeSellerId`). If a seller
  has no associated brand, the brand option should be disabled (not hidden -- hidden options create
  silent confusion in a demo).
- The `viewAs` guard currently gates nothing (all three personas see the same 41 routes). Brand
  should follow the same pattern: the persona changes which surfaces are highlighted/navigated to,
  not which routes are accessible.

Zustand state requires two additive fields:
```typescript
// useStore.ts -- add to State:
activeBrandId: string;       // seed: 'b1' (the on-platform brand)
setActiveBrand: (id: string) => void;
```

No existing state fields are modified. The 312 invariant, seller switcher, and RBAC switcher are
untouched.

### 4.2 Brand vs Seller -- the conceptual boundary

The spec is precise: a Brand spans sellers; a Seller is an operational/legal entity. The store
must respect this. The correct join is: `world.brands.find(b => b.brandId === activeBrandId)`.
A brand surface never reads from `world.skus.filter(s => s.sellerId === activeSellerId)` --
that is seller scope. Brand scope reads from `world.brands[activeBrandId].sellerIds` to find
all relevant sellers, then aggregates across their SKUs.

This boundary must be enforced at the component level, not by convention. The adFunnel engine
takes a `Brand` and `FunnelSnapshot[]` as inputs -- it has no path to `activeSellerId`. This
structural separation prevents the seller-scope leak from ever reaching brand-scope surfaces.

---

## 5. Report template -- one component, many reports

The spec correctly calls for a shared report template. The pattern already exists in the codebase:
`GroupedList.tsx` is a generic list component; `EvidenceDrawer.tsx` is a generic detail panel.
The report template follows the same pattern.

Proposed component: `BrandReportSection.tsx`

```typescript
// src/components/brand/BrandReportSection.tsx
// Props:
// - title: string
// - subtitle?: string
// - downloadable: boolean     // renders a Download Center CTA when true
// - children: React.ReactNode  // the report body (table, chart shell, stat grid)
// - comparisonPanel?: React.ReactNode  // Competitors vs Leaders comparison (optional second column)
// - insight?: string           // plain-language AI summary for this section
```

Every AdAnalytics sub-report (SOV in PPV, Search Term Report, Alternate Purchase, etc.) is
`BrandReportSection` with different children. This is not a new pattern -- it mirrors `PageHeader`
+ `Stat` from `primitives.tsx`. No new dependency required.

The Download Center CTA is a UI affordance (a button that triggers `console.log` or a no-op in
the demo -- download logic is not implemented). The spec says "Download Center everywhere" --
this means the affordance must be present, not that it must be functional.

---

## 6. Seeding -- how to add brand data without perturbing the invariants

### 6.1 The invariant walls

Three invariants are under test in `validate.ts`:
1. `s1 Today = 312 / 287 / 19 / 6`
2. `settlement gross - fees = net` (for all settlements)
3. `phantom = raw - reliable` (for all SKUs) + IPOR range check

AdAnalytics seed data must not touch any of these. The strategy:

- `brands`, `brandFunnels`, `brandSov`, `cohortBenchmarks`, `brandOpportunities` are new arrays
  in `World` -- they do not intersect with `decisions[]` or `settlements[]`.
- Brand-specific `Decision` objects (the AI recommendation -> campaign flow) must be attributed
  to a brand-associated seller (e.g., `sellerId: 's1'`) with `agentId: 'growth'` -- which is
  already an existing `AgentId`. No new agent ID is needed.
- If these brand decisions are created at runtime via `buildDecision` (the correct path), they
  never enter the seeded count and the 312 invariant is unaffected.
- If one brand decision is seeded (for the "at least one recommendation flowing through the
  review-first drawer" requirement in spec Section 13F), it must be attributed to `sellerId: 's1'`
  with `createdAt` set to more than 24h before `DEMO_NOW`. This places it in the historical
  ledger bucket, not the Today bucket, and leaves 312 intact.

### 6.2 Seed shape for one on-platform brand

Minimum viable seed for Section 13F requirements:

- 2 brands in the Diapers & Nappies category (or map to an existing CATEGORIES entry):
  - `b1`: on-platform, `visibilityScope: 'full_funnel'`, rank 5 of 12, mid ASP, `sellerIds: ['s1']`
  - `b2`: external advertiser, `visibilityScope: 'awareness_consideration_only'`, rank 2, high ASP
- 10 other brands (b3-b12) seeded with just `gmvRankInCategory` and `aspCohort` (no funnel data
  needed -- they exist solely to make the cohort math compute correctly)
- 4 `FunnelSnapshot` periods for `b1` (the time-series "2nd fold")
- 1 `FunnelSnapshot` for `b2` (awareness + consideration only; purchase fields = 0, `dataScope: 'partial'`)
- `SovRecord` for `b1` for the latest period
- `CohortBenchmark` for `b1`'s leader cohort (brands b2, b3, b4) and competitor cohort (b4..b12 window)
- 1 `BrandOpportunity` for `b1` (the n=1 AI recommendation) with `nextStepType: 'campaign'`
- Campaigns, wallet, brandstore: `b1`'s campaigns are exactly the seeded campaigns already in M13
  (`CAMPAIGNS` in `Ads.tsx`). Brand scope = reading the same campaigns filtered to `b1.sellerIds`.
  No new data needed -- additive filter, not a new data structure.

### 6.3 Category alignment

The spec says "Diapers & Nappies" as an example category. The existing `CATEGORIES` in
`rateCard.ts` do not include this. Options:

- **Recommended:** use an existing category (e.g., `home` or `grocery`) and rename the brand seed
  to a believable brand in that category. This avoids adding a new category to `rateCard.ts`,
  which would change commission calculations and risk settlement invariants.
- **Alternative:** add `diapers` to `CATEGORIES` with a commission rate and re-run the settlement
  validation. This is more spec-faithful but adds surgery to a tested file.

**Verdict: use an existing category for seeding. The category name in the UI is cosmetic; the
commission rates are load-bearing.** If the demo needs "Diapers & Nappies" as a label, it can be
displayed as the brand's category label without changing the `rateCard.ts` category ID.

### 6.4 New `validate.ts` invariants

```typescript
// Add to validateSeedConsistency:

// Brand-funnel integrity: every FunnelSnapshot for full_funnel brands must have purchase > 0;
// every FunnelSnapshot for awareness_consideration_only brands must have purchase.total === 0.
for (const snap of w.brandFunnels) {
  const brand = w.brands.find(b => b.brandId === snap.brandId); // assume FunnelSnapshot has brandId
  if (!brand) throw new Error(`FunnelSnapshot references unknown brand`);
  if (brand.visibilityScope === 'awareness_consideration_only' && snap.purchase.total !== 0) {
    throw new Error(`External advertiser ${brand.brandId} has non-zero purchase funnel data`);
  }
  if (snap.awareness.total !== snap.awareness.organic + snap.awareness.paid) {
    throw new Error(`FunnelSnapshot awareness split does not sum to total`);
  }
  // same check for consideration and purchase
}

// OrgPaidSplit invariant: total = organic + paid for every split field.
// Cohort benchmark brand count: leaderBrandIds.length <= 3 (spec says top 3).
// SOV records in [0, 1].
```

---

## 7. New routes and surfaces

| Surface | Route | File | Reuses |
|---|---|---|---|
| AdAnalytics Home | `/brand/analytics` | `src/surfaces/brand/AdAnalytics.tsx` | `BrandReportSection`, `GroupedList` |
| Funnel Overview + Time-series | sub-section of `/brand/analytics` | inline in `AdAnalytics.tsx` | `adFunnel.ts`, `cohorts.ts` |
| Search Term Report | `/brand/analytics/search-terms` or tab | `src/surfaces/brand/SearchTermReport.tsx` | `BrandReportSection` |
| Alternate Purchase Report | tab on `/brand/analytics` | inline | `BrandReportSection` |
| Complementary Purchase Report | tab on `/brand/analytics` | inline | `BrandReportSection` |
| Top Seller Report | tab on `/brand/analytics` | inline | `BrandReportSection` |
| Audience Manager | `/brand/audiences` | `src/surfaces/brand/Audiences.tsx` | new surface, minimal |
| Brand Campaign Manager | `/m/m13` filtered to brand scope | reuse existing `Ads.tsx` with brand filter prop | existing |
| Brand Wallet | `/m/m28` filtered to brand scope | reuse existing `WalletFinancing.tsx` | existing |

**Route count impact:** 2 new routes (`/brand/analytics`, `/brand/audiences`). Routes for
Campaign Manager, Wallet, Brandstore at brand scope reuse existing routes with a brand-scope
context flag (passed via state or a URL param). The 41/41 route count becomes 43/43.
`scripts/smoke.mjs` must be extended with these 2 new routes before the chunk is committed.

---

## 8. How an AdAnalytics recommendation reuses `buildDecision` + the drawer

The pattern is already demonstrated in `Bi.tsx` (`actOpportunity`) and `Brand.tsx` (`takedown`).
The AdAnalytics recommendation follows identical mechanics:

```typescript
// In AdAnalytics.tsx, when the user taps "Act on recommendation":
function actOnOpportunity(opp: BrandOpportunity) {
  const lm = computeLandedMargin({ ... }); // use a representative SKU from brand.sellerIds
  const d = buildDecision({
    sellerId: brand.sellerIds[0],       // the brand's primary seller
    agentId: 'growth',
    domainLabel: 'Brand / AdAnalytics',
    title: opp.nextStep,
    rationale: `${opp.funnelStage} SOV trails ${opp.gapPoints.toFixed(1)} pts vs cohort. ${opp.gapType === 'paid' ? 'Gap is paid.' : 'Gap is organic.'}`,
    evidence: [
      { label: 'Funnel gap', value: `${opp.gapPoints.toFixed(1)} SOV pts`, provenance: meas() },
      { label: 'Dimension', value: opp.dimension, provenance: meas() },
      { label: 'Projected lift', value: formatINR(opp.projectedGmvLiftPaise), provenance: proj(opp.projectedConfidence) },
    ],
    options: [{ optionId: 'opt-a', label: opp.nextStep, confidence: opp.projectedConfidence,
      landedMargin: lm, deltaPaise: opp.projectedGmvLiftPaise,
      reversible: true, lowValue: false, recommended: true }],
    recommendedOptionId: 'opt-a',
    writeBackTarget: 'Campaign Manager',  // write-back lands in M13
  });
  addDecision(d);
  openDecision(d.decisionId);
}
```

The approved decision is then visible in M13 Campaign Manager (already the write-back target
for `growth` agent decisions). This closes the loop: AdAnalytics detects the gap -> recommendation
flows through `buildDecision` -> `routeDecision` gates it at the right tier -> approved via
`EvidenceDrawer` -> recorded in the ledger -> visible in M13. No new infrastructure.

---

## 9. Anti-regression strategy

### 9.1 Existing tests must stay green

The 19 existing tests cover:
- `landedMargin.test.ts` (3)
- `orderMachine.test.ts` (3)
- `reliableAtp.test.ts` (4)
- `allocation.test.ts` (3)
- `seed.test.ts` / `validate.ts` invariants (tested at app startup)
- `routeDecision.test.ts` (3)

None of the AdAnalytics additions touch `computeLandedMargin`, `computeReliableAtp`, `orderMachine`,
or `routeDecision`. The `Persona` type extension (`| 'brand'`) will require updating
`personaLabel` in `useStore.ts` and `PERSONA_HOME` in `AppShell.tsx` -- both are compile-time
catches under strict mode.

The one fragile point: if `FunnelSnapshot` is added to `World` without extending `validate.ts`,
the new invariants (OrgPaidSplit sums, external-advertiser purchase = 0) will not be caught.
**Add the new invariants before seeding brand data, not after.**

### 9.2 New tests to add (before scaffolding surfaces)

```
cohorts.test.ts
  T1: top 3 brands by GMV rank assigned tier 'leader'
  T2: competitor window = 6 above + 3 below; edge case rank 2 -> only 1 above, fill with 3 below
  T3: ASP cohort assignment is a partition (every brand in exactly one cohort)
  T4: cohortBenchmark.awareness.total === organic + paid (OrgPaidSplit invariant)
  T5: benchmark of an empty brand set returns zeros, not NaN

adFunnel.test.ts
  T1: funnelConversion blended rate = total_purchase / total_awareness (end-to-end)
  T2: organicShare + paidShare === 1.0 for any non-zero OrgPaidSplit
  T3: sovGap returns positive when brand trails cohort, negative when brand leads
  T4: weakestFunnelStage picks the stage with the largest absolute SOV gap
  T5: external advertiser snapshot with dataScope='partial' -- funnelConversion returns
    undefined for purchase conversions, not 0 (0 is wrong; it implies 0% conversion,
    not missing data -- this is the honesty test from the spec's visibility caveat)

seed.test.ts (extend existing)
  T-brand-1: every FunnelSnapshot.awareness.total === organic + paid
  T-brand-2: external advertiser b2 has purchase.total === 0 across all snapshots
  T-brand-3: b1 cohort membership computed correctly (6 above + 3 below given seed ranks)
  T-brand-4: s1 Today invariant still 312/287/19/6 after brand seed additions
```

That brings total tests to 19 + 10 = 29 minimum before surfaces are scaffolded.

---

## 10. Effort read and critical path

| Task | Size | Depends on |
|---|---|---|
| P0-1: New types (`domain.ts` + `adanalytics.ts`) | S (< 2h) | none |
| P0-2: `cohorts.ts` engine + 5 tests | M (1 day) | P0-1 |
| P0-3: `adFunnel.ts` engine + 5 tests | M (1 day) | P0-1 |
| P0-4: Brand seed in `generate.ts` + `validate.ts` invariants | M (1 day) | P0-1, P0-2, P0-3 |
| P0-5: Persona extension (`Persona` union + `activeBrandId` in store) | S (2h) | P0-1 |
| P1-1: `BrandReportSection.tsx` shared component | S (2h) | none |
| P1-2: `AdAnalytics.tsx` home surface (funnel + time-series + cohort benchmarks) | L (2 days) | all P0s + P1-1 |
| P1-3: Search Term Report + Alternate/Complementary/Top-Seller sub-reports | L (2 days) | P1-2 |
| P1-4: AI recommendation -> `buildDecision` -> drawer flow | S (2h) | P1-2 |
| P1-5: Brand scope on M13 / M28 / M26 (filter props) | S (2h) | P0-5 |
| P1-6: `Audiences.tsx` surface | S (2h) | P0-5 |
| P1-7: Route additions + `smoke.mjs` update | S (1h) | P1-2, P1-6 |

**Realistic total:** 3 days for the foundation (P0-1 through P0-5 + P1-1); 4 more days for all
surfaces and sub-reports. 7 days end-to-end for a complete, demo-ready AdAnalytics build.

The build is safely parallelisable after P0-4: `adFunnel.ts` and `cohorts.ts` can be written
concurrently; surfaces can be scaffolded while seed tests are running.

---

## 11. Technical risk register

```
Risk R1: OrgPaidSplit.total drift (total != organic + paid in seed)
  Likelihood: Medium (easy arithmetic mistake when seeding 12 brands x 4 periods)
  Impact: High -- funnel conversion rates will be wrong; the cohort benchmark will compound the error
  Mitigation: validate.ts OrgPaidSplit invariant (T-brand-1 above) catches all instances
  Residual: Low with the invariant in place

Risk R2: External advertiser purchase data rendered as 'partial' but displayed as a percentage
  Likelihood: High (easy to render 0% purchase conversion for the external advertiser)
  Impact: High -- violates the spec's explicit honesty requirement; "do not render a complete
    funnel where the data does not exist"; the UI must show a 'data not available' state,
    not a 0% bar
  Mitigation: adFunnel.ts T5 enforces undefined vs 0 distinction; AdAnalytics.tsx must
    conditionally render the purchase stage with a 'Partial data' badge, not a zero bar
  Residual: Low with the test + conditional render

Risk R3: Brand decisions inflate s1 Today count above 312
  Likelihood: Medium (tempting to seed one branded demo decision in today window)
  Impact: High -- validate.ts will throw at app startup
  Mitigation: brand decisions that are seeded go into the historical bucket (createdAt > 24h ago);
    live decisions via buildDecision never enter the seeded count
  Residual: Low

Risk R4: `cohorts.ts` competitor window undefined at edge ranks (rank 1 or rank N)
  Likelihood: Medium (the 6-above window at rank 1 is empty; 3-below at rank N is empty)
  Impact: Medium -- benchmark with n=1 brand is misleading, not crashed
  Mitigation: cohorts.ts T2 enforces the edge-case behavior; clamp to available brands
    and surface the actual `brandCount` on the CohortBenchmark type
  Residual: Low

Risk R5: Brand scope leaks into seller-scope surfaces via activeSellerId
  Likelihood: Low (the data model separates them structurally)
  Impact: Medium -- a brand-scope surface would show seller-specific settlement data
  Mitigation: adFunnel.ts and cohorts.ts have no path to activeSellerId by design;
    brand surfaces read from world.brands[activeBrandId], never from world.skus[activeSellerId]
  Residual: Low

Risk R6: 'Diapers & Nappies' category not in rateCard.ts -- commission calculations break
  Likelihood: High if the category name is taken literally from the spec
  Impact: High -- settlement invariant will drift if a new commission rate is introduced
  Mitigation: use an existing category ID for seeding; display 'Diapers & Nappies' as a
    cosmetic label in the UI only (see Section 6.3)
  Residual: None with the recommended approach

Risk R7: BrandOpportunity.projectedGmvLiftPaise displayed without 'projected' provenance tag
  Likelihood: Medium (easy to render a number without the measured/projected badge)
  Impact: Medium -- violates the doctrine "every input tagged measured vs projected"
  Mitigation: the adFunnel.ts engine returns projectedConfidence as a separate field;
    the UI must always render it alongside the projected lift figure as a provenance badge
  Residual: Low
```

---

## 12. ADR

```
ADR-AA-001: Brand as a separate entity, not a Seller subtype
Date: 2026-06-23
Status: Proposed

Context:
The spec introduces a Brand entity that "spans sellers." Two implementation paths:
(A) Add a `brandId` field to Seller -- a brand is a facet of a seller.
(B) Brand is a first-class entity in World with a sellerIds array.

Decision: Option B -- first-class Brand entity.

Rationale:
Option A collapses the many-to-many relationship (one brand, many sellers) into a one-to-one.
A brand like 'MamyPoko' might be sold by 15 different sellers on the marketplace; tagging each
Seller with brandId would require brand-level aggregation to be computed at query time, coupling
every brand-scope surface to a filter over the seller list. More critically, Option A makes the
brand persona implicit -- the 4th persona becomes a filtered view of an existing seller, not a
first-class context. This violates the spec's intent: a CMO logging in as 'brand' is not logging
in as any specific seller. Option B keeps the brand context separate; the persona switcher sets
activeBrandId independently of activeSellerId.

Runner-up: Option A.
Against: cannot model a brand with multiple sellers; couples brand analytics to seller filtering;
prevents a 'brand' persona from existing independently of a seller.

Consequences:
  Positive: clean data model; brand surfaces compose from world.brands, never from world.sellers;
    the seller-scope invariants (312, settlements) are structurally isolated from brand data.
  Negative: one new entity type in World; one new switcher in AppShell.
  Risks: the activeBrandId / activeSellerId switchers must be kept independent in the store
    to prevent cross-contamination.
```

---

### Technical feasibility verdict: GREEN

AdAnalytics slots into the existing architecture cleanly. The two pure engines (`cohorts.ts`,
`adFunnel.ts`) follow the established `landedMargin.ts` / `reliableAtp.ts` pattern exactly --
pure functions, integer arithmetic where relevant, deterministic given the input, testable before
surfaces. The Brand entity is a first-class type addition that does not require surgery to any
existing tested type. The 4th persona is a one-line union extension with compile-time enforcement
at every missed construction site. The recommendation -> `buildDecision` -> drawer -> M13 flow
reuses the exact mechanism already demonstrated in `Bi.tsx` and `Brand.tsx`. The `s1 Today = 312`
invariant is structurally safe: brand decisions go into the historical bucket or are created at
runtime (never seeded into the today window). The OrgPaidSplit sum invariant and the external-
advertiser purchase = 0 invariant are new `validate.ts` checks that cost 1 hour to add and
prevent the highest-impact seeding mistakes.

The only item requiring care is the visibility caveat (external advertiser purchase data): the
`adFunnel.ts` engine must return `undefined` (not 0) for missing purchase data, and the surface
must render a 'Partial data' state, not a zero bar. This is a one-line engine decision and a
conditional render -- but if it is done wrong it violates the product's core honesty doctrine.

---

## P0 contributions (before any AdAnalytics scaffolding)

**P0-1: Define `Brand`, `BrandOpportunity`, `FunnelSnapshot`, `SovRecord`, `CohortBenchmark`,
`OrgPaidSplit`, `SearchTermRow` in `src/types/adanalytics.ts` + extend `domain.ts` with
`Brand`, `AspCohort`, `BrandTier`, `VisibilityScope`, extend `Persona` with `'brand'`.**
The type contract governs everything. No engine, no surface, no seed can be built correctly
without a stable type first. Under `verbatimModuleSyntax` + strict, every missed field is a
compile error. Do this before writing a single line of engine or seed code.

**P0-2: Build and test `cohorts.ts` (5 tests) + `adFunnel.ts` (5 tests) before any surface reads
funnel or cohort data.**
These engines are the computation foundation. A surface reading pre-engine data will display
incorrect numbers that will not be caught by the TypeScript compiler -- only by looking at the
rendered output. The tests are the guard. Same principle as `reliableAtp.ts` being built before
any v2 inventory surface.

**P0-3: Add `brands`, `brandFunnels`, `brandSov`, `cohortBenchmarks`, `brandOpportunities` to
`World` in `generate.ts` + add the new `validate.ts` invariants (OrgPaidSplit sums, external-
advertiser purchase = 0, brand references valid sellers) before the brand seed data is written.**
The invariants are the net that catches seeding mistakes. Adding them after the seed means the
net is not in place when the highest-risk work happens.

**P0-4: Add `activeBrandId` + `setActiveBrand` to Zustand state + extend the persona switcher
in `AppShell.tsx` before any brand surface reads from the store.**
A surface that reads `activeBrandId` before it exists in the store will throw a runtime error
(undefined property access). The store extension is S-sized (< 2h) and must precede all surfaces.

---

## P1 contributions (before the relevant surface)

| # | Finding | Before |
|---|---|---|
| P1-1 | `adFunnel.ts` must return `undefined` (not 0) for purchase conversion when `dataScope === 'partial'`; AdAnalytics.tsx must render a 'Partial data' badge, not a zero bar -- test T5 enforces the engine side | `AdAnalytics.tsx` |
| P1-2 | `BrandReportSection.tsx` must accept a `downloadable: boolean` prop and render a non-functional Download CTA when true -- this is the affordance the spec requires without a working download system | Before any report sub-surface |
| P1-3 | Cohort competitor window must handle edge ranks (rank 1, rank N) by clamping to available brands and surfacing `brandCount` on the benchmark -- test T2 enforces the engine side, but the UI must display "Benchmark based on N brands" to avoid false precision | `AdAnalytics.tsx` (benchmark panel) |
| P1-4 | `BrandOpportunity.projectedGmvLiftPaise` must be rendered with a 'projected' provenance badge (same treatment as all projected numbers in the existing system) -- not a bare number | AdAnalytics AI section |
| P1-5 | One seeded `BrandOpportunity` for `b1` must have `nextStepType: 'campaign'` and the "Act on it" CTA must call `buildDecision` -> `addDecision` -> `openDecision` (the full review-first loop), demonstrated end-to-end before the chunk is marked done | Before chunk is complete |
| P1-6 | `scripts/smoke.mjs` must be extended to cover `/brand/analytics` and `/brand/audiences` before the AdAnalytics chunk is committed as done | Commit |
| P1-7 | Category alignment: seed brands use an existing CATEGORIES entry; the UI displays a cosmetic category label ('Diapers & Nappies' or similar) from a separate `BRAND_CATEGORY_LABELS` constant -- never modify `rateCard.ts` commission rates as part of this build | Seed |
| P1-8 | Persona switcher: when `viewAs === 'brand'` and `activeBrandId` is set, the TopBar seller badge should be replaced by a brand badge showing `brand.name` + `brand.aspCohort` -- this is a cosmetic change but critical for demo clarity | AppShell |
