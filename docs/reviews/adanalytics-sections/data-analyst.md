# Data Analyst Review - AdAnalytics

**Reviewer:** Senior Data Analyst, Product Staff
**Spec:** `docs/SPEC-ADANALYTICS.md` (Section 13 + Brand/Advertiser persona)
**Review date:** 2026-06-23
**Scope:** Funnel definition + organic/ads split + SOV formula family + cohort benchmarking math + visibility caveat enforcement + seeding integrity + the "150+ data points / 25+ signals" substantiation. Not UX, not tech stack, not AI recommendation design.

---

## 1. Funnel Definition - Unique-User Counting and Monotonic Consistency

The spec defines three funnel stages but does not write the counting rule. Before any builder touches a seed row or a metric, the funnel must be defined as a set of precise counting predicates. Here it is:

### 1.1 Stage definitions - canonical

```
Awareness_U(t):
  Count of DISTINCT user_ids who had >= 1 impression of any product
  belonging to brand B during period t,
  where impression surface IN {home_feed, search_results, browse_page}.
  An "impression" = the product card was rendered in the user's viewport
  (not just a page load).

Consideration_U(t):
  Count of DISTINCT user_ids who visited the product detail page (PDP)
  of any product belonging to brand B during period t.

Purchase_U(t):
  Count of DISTINCT user_ids who completed >= 1 order containing
  >= 1 unit of any product belonging to brand B during period t.
  "Completed" = order_state = confirmed (not cancelled_before_dispatch).
```

### 1.2 The monotonic constraint - why it matters and how to enforce it

A brand's purchaser is necessarily aware. A brand's purchaser is necessarily a considerer. This gives:

```
Purchase_U(t) <= Consideration_U(t) <= Awareness_U(t)   [always true]
```

This is a hard constraint, not a statistical expectation. The spec does not state it. A builder can accidentally violate it if Awareness and Consideration are counted from different event tables with different dedup windows (e.g., Awareness deduplicated on session, Consideration deduplicated on user-day). The result is a funnel that narrows "backwards" on a bad day - which will invalidate the entire report card in a live demo.

**Enforcement rule:** All three stages use the same deduplication key: (user_id, brand_id, calendar_period). A user is counted at most once per stage per period regardless of how many qualifying events they trigger. The period must be the same calendar window for all three stages simultaneously.

**Flag: no cross-stage user-join is specified.** The spec says "unique users" per stage but does not specify whether the funnel is a cohort funnel (same users flowing through) or a parallel-count funnel (independently counted unique users per stage). For a brand report card, a parallel-count funnel is standard and correct - brands care about reach at each stage, not strict cohort survival. But this must be stated explicitly. If the builder implements cohort semantics, Awareness_U will collapse to the much smaller "users who both saw AND considered AND purchased" set, which is wrong.

**Recommended spec addition:** "Funnel stages are independently counted (parallel unique-user counts per stage, same deduplication window). A user may appear in Purchase but not Awareness if they arrived via a direct URL outside the tracked surfaces - this is expected and the funnel is not required to be strictly nested in the seed data."

---

## 2. The Organic vs Ads Split - Attribution Contract

Each stage must split into organic-sourced users and ads-sourced users. The spec names the split but does not define the attribution rule. Without it, a builder will implement three different attribution models across three modules.

### 2.1 Attribution definitions (canonical)

```
For Awareness:
  Awareness_ads(t)     = DISTINCT user_ids where the qualifying impression
                         was served by the ad system (ad_impression_id IS NOT NULL).
  Awareness_organic(t) = Awareness_U(t) - Awareness_ads(t).

For Consideration:
  Consideration_ads(t)     = DISTINCT user_ids where the PPV was reached via
                              a click on an ad unit (referrer_source = 'ads').
  Consideration_organic(t) = Consideration_U(t) - Consideration_ads(t).

For Purchase:
  Purchase_ads(t)     = DISTINCT user_ids where the completed order's last
                         qualifying touch before purchase was an ad click
                         within the declared attribution window (default: 7-day
                         click-through, 1-day view-through -- same window as
                         M13 Ads ACoS/ROAS attribution, per P1-DA-3 in the
                         v1 Data Analyst review).
  Purchase_organic(t) = Purchase_U(t) - Purchase_ads(t).
```

**Critical:** ads and organic must sum to the stage total:

```
Awareness_ads(t) + Awareness_organic(t) = Awareness_U(t)
Consideration_ads(t) + Consideration_organic(t) = Consideration_U(t)
Purchase_ads(t) + Purchase_organic(t) = Purchase_U(t)
```

These are three arithmetic invariants the seed must satisfy. If the builder creates organic and ads as independently seeded rows rather than deriving organic = total - ads, these invariants will not hold.

**Attribution-window consistency requirement:** The attribution window for Purchase_ads must match the ADS term attribution window in the Helm landed-margin engine (defined in v1 review P1-DA-3). If the Ads module (M13) uses a 7-day click-through window and AdAnalytics uses a 30-day window, ACoS in M13 and the "ads-sourced purchase" count in AdAnalytics will be inconsistent for the same brand, the same campaign, and the same period. This is a cross-module coherence P1.

---

## 3. The SOV Formula Family - Explicit Numerators and Denominators

The spec names seven SOV-family metrics across Awareness and Consideration. None have a formula. Below is the complete formula table. A builder who deviates from these will produce numbers that do not add up across competitive benchmarks, cannot be compared across brands, and cannot support the "gap quantification" in the AI layer.

### 3.1 SOV formula table

| Metric | Numerator | Denominator | Period | Unit | Notes |
|--------|-----------|-------------|--------|------|-------|
| Discovery SOV | Total impressions of brand B across home/search/browse surfaces | Total impressions of ALL brands in brand B's category (same ASP cohort) across the same surfaces | Same calendar period | % (0-100) | "Category" = the ASP-cohort-scoped category, not the entire marketplace. Denominator is cohort-total, not platform-total. |
| Brand Recall | SUM(brand_search_query_count) + SUM(brand_filter_apply_count) for queries/filters explicitly referencing brand B | No denominator - absolute volume count | Same calendar period | Count (integer) | Not a share-of-voice. An absolute volume signal. The spec correctly says "abs value." Do not convert to a % without a denominator; display as raw count with a trend. |
| SOV in PPV | Total PPVs of brand B's products in the category/subcat | Total PPVs of ALL products in the same category/subcat | Same calendar period | % (0-100) | Denominator scope: "category/subcat/vertical" - spec lists three options. Pick one hierarchy level and hold it constant. Recommend: subcat level. If the brand spans subcats, sum brand PPVs across its subcats / sum total PPVs across those same subcats. |
| SOV engaged-PPV | Total engaged PPVs of brand B (where engaged_ppv = PPV with >= 1 engagement event: serviceability check, scroll-to-ratings, ATC click, pincode entry) | Total engaged PPVs of ALL products in the same subcat | Same calendar period | % (0-100) | "Engagement event" must be an enumerated list in the schema, not an open definition. Minimum required events: serviceability_checked, ratings_scrolled, atc_clicked, pincode_entered. |
| Organic SOV (Search) | Total organic search-result impressions of brand B's products in the category | Total organic search-result impressions of ALL products in the category | Same calendar period | % (0-100) | "Organic impression" = search result slot filled by algorithm, NOT a PLA/sponsored slot. This is the pure algorithmic rank share. |
| Ads SOV (Search) | Total paid search impressions (PLA/sponsored slots) of brand B's products in the category | Total paid search impressions of ALL products in the category | Same calendar period | % (0-100) | Symmetric to Organic SOV. Ads SOV + Organic SOV will NOT sum to 100% because their denominators include different brands (a brand with no ads has Ads SOV = 0 but its organic impressions still count in the denominator of Organic SOV for other brands). Do not present them as complements. |
| Ads CTR | Clicks on brand B's paid search results | Impressions of brand B's paid search results | Same calendar period | % (0-100) | Per-brand metric, not a share. From Search Term Report. |
| Ads CPC | Total ad spend of brand B in the category | Total clicks on brand B's paid search results | Same calendar period | ₹ per click | From Search Term Report. Must use same spend data as M13 wallet. |

### 3.2 Underspecified metrics that need resolution before build

**Brand Recall - no denominator, which is correct but anomalous in a SOV family.**
Brand Recall is the only non-SOV metric in the Awareness section. It must be clearly labeled as a volume metric, not a share. The risk: if the AI layer computes "brand B trails cohort leader by 9 pts" on Brand Recall, that statement only makes sense if it is a gap in absolute count (leader has 4,200 brand queries/month, brand B has 1,100). The AI must not express a percentage gap on Brand Recall unless it first normalizes by a denominator (e.g., total brand queries in the category). If normalization is added, the metric becomes "Brand Query Share" and should be renamed accordingly. The spec should pick one: absolute count or named share - not leave it ambiguous for the AI layer to interpret.

**SOV in PPV - hierarchy level ambiguous.**
"Category/subcat/vertical" is three possible denominators with potentially different magnitudes. A brand operating in a niche subcat will have high SOV-in-subcat but low SOV-in-category. The AI gap quantification will produce different numbers depending on which level is used. The spec must fix the hierarchy level before seeding. Recommend: subcat, with a toggle to category in the UI (secondary view, not the primary metric driving AI recommendations).

**SOV engaged-PPV - "engaged" not enumerated.**
The spec gives two examples (serviceability checks, scroll-to-ratings). A builder will implement whichever events are easiest to instrument and call them "engagement." The metric will not be reproducible across brands or time periods unless the engagement event list is fixed.

---

## 4. The Cohort Benchmarking Math - Edge Cases

The spec states: 3 ASP cohorts (High/Med/Low), ordered by GMV desc; leader = top 3; competitor = 6-above + 3-below the brand. The benchmark = average of the cohort's brands' metric.

### 4.1 The benchmark computation

```
Let brands_in_ASP_cohort = list of brands in brand B's ASP tier,
                           sorted by GMV_last_30d descending.
Let rank(B) = B's position in that sorted list (1 = highest GMV).

Leader_cohort     = brands_in_ASP_cohort[1..3]
                    (top 3 by GMV; if brand B is in positions 1-3,
                    leader_cohort still = brands[1..3],
                    and brand B is a leader -- see edge case below)

Competitor_cohort = brands_in_ASP_cohort[max(1, rank(B)-6) .. rank(B)-1]
                    UNION
                    brands_in_ASP_cohort[rank(B)+1 .. min(N, rank(B)+3)]
                    where N = total brands in ASP cohort.

Benchmark_leader   = mean(metric_value) for all brands in Leader_cohort
Benchmark_competitor = mean(metric_value) for all brands in Competitor_cohort
```

**Benchmark = simple arithmetic mean, not GMV-weighted mean.** The spec says "average of its brands' metric." Arithmetic mean is correct here - a GMV-weighted mean would cause the leader's benchmark to be dominated by the #1 brand and make the benchmark meaningless for smaller competitors in the leader cohort. Specify: unweighted arithmetic mean.

### 4.2 Edge cases the spec does not address

**Edge case 1: Brand B is in the top 3 (rank 1, 2, or 3).**
Brand B is itself a leader. The competitor cohort reduces to brands_in_ASP_cohort[4..7] (6 below, none above). The "6-above" slot is 0 or fewer brands. The spec should explicitly state: if rank(B) <= 3, brand B is in the leader cohort; competitor cohort = next 6 brands below rank 3 + 3 below brand B. The UI should show "You are a leader" with benchmark vs the other two leaders, not brand B vs itself.

**Edge case 2: Brand B is near the bottom of the GMV list (rank N-2 or lower).**
The "3 below" slot has fewer than 3 brands. Competitor_cohort = 6 above + however many exist below (0, 1, or 2). The spec says "9 brands" but must allow fewer. The benchmark remains the arithmetic mean of however many competitor brands exist. The UI must show "N = X competitors" not "vs 9 competitors" if the cohort is smaller.

**Edge case 3: Total brands in ASP cohort < 9.**
If a category's High-ASP cohort has only 5 brands total and brand B is rank 3, the competitor cohort is at most 4 brands (ranks 1-2 above, ranks 4-5 below). The benchmark still computes as the arithmetic mean of those 4. The spec must not require exactly 9 competitors - it must specify "up to 6 above and up to 3 below, non-inclusive of brand B."

**Edge case 4: Brand B is the only brand in the ASP cohort.**
No competitor cohort is possible. The UI must show "Insufficient cohort data - fewer than 3 comparable brands in your ASP tier and category." Do not display a benchmark. Do not interpolate from other ASP tiers.

**Edge case 5: ASP cohort assignment for a brand with a wide price range.**
A brand selling diapers at ₹180/unit (Low) and premium diapers at ₹650/unit (High) - which cohort is it in? The spec is silent. Recommendation: ASP cohort = median ASP of the brand's GMV-weighted product mix in the category. A brand is in exactly one ASP cohort per category per reporting period. If a brand's median ASP crosses a tier boundary from one period to the next, it moves tiers and the competitor cohort rebuilds. This must be seeded consistently.

### 4.3 ASP tier boundaries - must be declared in the spec

The spec names "High/Med/Low ASP cohorts" but does not define the boundaries. For a seeded build this is a critical gap: the builder will pick arbitrary boundaries that produce the right number of brands per cohort on the seed data but which may not be described consistently if a second builder reads the spec. The boundaries must be stated as configurable category-level thresholds (not fixed absolute ₹ values, because ₹500 is low-ASP for consumer electronics but high-ASP for toilet paper). For the Diapers & Nappies seed category, define explicit thresholds: e.g., High > ₹500/unit, Med ₹200-500, Low < ₹200.

---

## 5. The Visibility Caveat - Rendering Honesty

The spec states correctly: "on-platform brands -> full funnel visible. External/general advertisers -> awareness + consideration visible, purchase partial/modelled. Do not render a complete funnel where the data does not exist." This is the right instinct. Here is how to enforce it as a data contract, not just a principle.

### 5.1 Brand type classification

```
Brand.platform_status:
  "on_platform"   -- sells through marketplace; purchase events are
                     first-party, complete, measured.
  "external"      -- advertises on marketplace but transacts off-platform;
                     purchase events are absent or modelled.
  "hybrid"        -- some products sold on-platform, some off.
                     Purchase data is partial (on-platform products only).
```

### 5.2 Rendering rules by platform_status

| Stage | on_platform | external | hybrid |
|-------|-------------|----------|--------|
| Awareness | Full (measured) | Full (measured) | Full (measured) |
| Consideration | Full (measured) | Full (measured) | Full (measured) |
| Purchase (count) | Measured | "~N (modelled)" with tag | "N on-platform (partial)" with tag |
| Purchase (organic/ads split) | Measured | "~N ads / ~N organic (modelled)" | Measured for on-platform products; modelled tag for off-platform |
| Conversion rate (Consid -> Purchase) | Measured | Do not display or display with "modelled" tag | Display for on-platform subset only |

**The "modelled" tag must carry a ProvenanceTag consistent with the v1 review's ProvenanceTag contract:**
```
ProvenanceTag {
  value:       N,
  basis:       "projected",
  confidence:  X%,
  source:      "purchase_propensity_model_v1",
  as_of:       <date>
}
```

**What to never do:** Do not display a complete conversion funnel (Awareness -> Consideration -> Purchase -> Conversion%) for an external brand without tagging purchase as modelled. A complete-looking funnel for an external brand is a false claim about data completeness.

### 5.3 The "no data" state

If a brand is external AND the purchase propensity model has insufficient signal for the brand (fewer than N qualifying impression-to-conversion proxy events), the purchase stage must render as "Insufficient data to model purchase" - not a grey bar at zero, not a zero count. A zero count and a "no data" state are different things: zero means we measured and found no purchases, no-data means we do not have the measurement.

---

## 6. The Seeding Integrity Requirements

The spec (§F Seeding) describes what to seed at a high level. Here is the precise integrity contract a valid seed must satisfy.

### 6.1 Minimum brand/GMV/ASP structure for cohorts to compute

For a single category (Diapers & Nappies as the spec suggests), the seed must include:

```
Minimum required:
  - 1 High-ASP brand (the focal brand for the demo, on-platform)
  - 3+ additional High-ASP brands (to enable a 3-brand leader cohort)
  - 6+ High-ASP brands ranked above the focal brand (for competitor cohort)
  - 3+ High-ASP brands ranked below the focal brand (for competitor cohort)
  Total High-ASP: at minimum 13 brands (1 focal + 3 leader-only + 6 above + 3 below)
    -- but some of the leader-top-3 may overlap with the 6-above set.
  
  Simplest valid seed:
    rank 1: BrandA (High)
    rank 2: BrandB (High)
    rank 3: BrandC (High)         <-- leader cohort top-3
    rank 4..9: BrandD-I (High)    <-- 6 above focal brand
    rank 10: FocalBrand (High)    <-- brand being reviewed
    rank 11..13: BrandJ-L (High)  <-- 3 below focal brand
  Total: 13 High-ASP brands, focal brand at rank 10.
  
  Plus: at minimum 3 Med-ASP brands + 3 Low-ASP brands (enough for distinct
  cohort existence proofs; not required to have full leader/competitor depth).
  
  Plus: 1 external advertiser brand (for visibility-caveat demo).
```

### 6.2 Funnel time-series integrity

The spec requires "a time-series of the full funnel over time." For the time-series to be meaningful:

```
Constraint TS-1 (monotonic per period):
  For every period t in the time-series:
    Purchase_U(t) <= Consideration_U(t) <= Awareness_U(t)

Constraint TS-2 (organic + ads = total per period):
  Awareness_ads(t) + Awareness_organic(t) = Awareness_U(t)
  [same for Consideration and Purchase]

Constraint TS-3 (reasonable trend shape):
  The time-series must not be uniformly flat -- flat trends cannot demonstrate
  AI anomaly detection. Seed at minimum: one period with a visible Awareness
  spike (a campaign launch), one period with a Consideration dip (a competitor
  review surge), one period with an Awareness/Purchase decoupling (awareness
  high, purchase low = conversion problem). These are the AI opportunities.

Constraint TS-4 (SOV moves with the funnel):
  If Awareness_U(t) spikes in period t, Discovery_SOV(t) must also increase
  proportionally (unless the entire category spiked identically -- in which
  case SOV is flat while volume rises). Do not seed a SOV spike without a
  corresponding impression volume movement.
```

### 6.3 Dimensional cuts reconciliation

The spec requires "populate every report with demographic/geographic/age cuts." These cuts must reconcile to the funnel totals:

```
Constraint CUT-1 (gender):
  Awareness_male(t) + Awareness_female(t) + Awareness_other(t) = Awareness_U(t)
  [same for Consideration and Purchase, and for each SOV metric]

Constraint CUT-2 (age):
  sum(Awareness_18-24, 25-34, 35-44, 45-54, 55+) = Awareness_U(t)
  [all age brackets must be exhaustive and mutually exclusive]

Constraint CUT-3 (location):
  sum(Awareness_by_state or by_region) = Awareness_U(t)
  [location hierarchy must be consistent: use state or metro-tier, not a mix]

Constraint CUT-4 (no sub-group exceeds total):
  No demographic cut value for a metric may exceed the total metric value.
  This sounds obvious but is the most common seeding error when cuts are
  seeded independently of the total.
```

**The correct seeding sequence is top-down, not bottom-up:**
1. Seed total funnel (Awareness_U, Consideration_U, Purchase_U) first.
2. Derive organic/ads split from the total (ads = seeded ad impression count; organic = total - ads).
3. Derive demographic cuts from the total (apply a distribution: e.g., 58% female, 37% male, 5% other for Diapers - a plausible category demographic).
4. Do not seed demographic cuts independently and then sum them to a total - the sum will never exactly match the pre-seeded total.

### 6.4 SOV reconciliation across brands

The single most common seeding error for a multi-brand SOV dataset: seeding each brand's SOV independently, which causes the sum to deviate from 100%.

```
Constraint SOV-1:
  sum(Discovery_SOV for all brands in ASP cohort in period t) = 100%

Constraint SOV-2:
  sum(Organic_SOV for all brands in category in period t) = 100%
  sum(Ads_SOV for all brands in category in period t) = 100%
  [Organic SOV and Ads SOV each independently sum to 100% within their
  respective impression pools. They do not sum to each other.]

Constraint SOV-3:
  SOV_in_PPV for all brands in subcat in period t must sum to 100%.
```

**Seeding method:** seed the focal brand's SOVs. Seed a plausible distribution for the remaining brands that fills the remainder to 100%. Do not seed all brands independently and accept whatever sum results.

### 6.5 AI layer seed - opportunity grounding

The spec requires "a few n=1 opportunities + projected lift, an insight summary, an anomaly alert." For the AI opportunities to be credible, they must be derivable from the seeded numbers, not asserted independently:

```
AI opportunity validity check:
  For every AI opportunity O with the form
    "Metric M trails cohort C by X points in dimension D":
    1. M(focal_brand, t_current) must be seeded as a specific value V1
    2. benchmark_C(metric_M, t_current) must be seeded as a specific value V2
    3. X = V2 - V1 (gap must equal the arithmetic difference in the seed data)
    4. "projected lift" P must be expressed as: if brand closes gap by Y%,
       estimated incremental [awareness users / PPVs / purchases] = Z
       where Z is derived from the seeded total, not asserted independently.
```

**An AI opportunity that cites a gap not derivable from seed data violates the "deterministic numbers" doctrine.** This is the AdAnalytics-specific version of P0-DA-2 from the v1 review (arbitrary confidence).

---

## 7. The "150+ Data Points / 25+ Signals" Claim - Substantiation

The spec's "core insight" states: "compiling 25+ signals (ad clicks, ATC, product views, browse/view/search/purchase) into 150+ data points."

### 7.1 What counts as a "signal" and what counts as a "data point"

The spec does not define either term. This matters because the claim is the product's positioning anchor. If "signal" and "data point" are not defined, the numbers are marketing copy, not a measurable spec commitment.

**Proposed definitions:**

```
Signal: a distinct event type that the platform captures as a first-party
        data source. Each signal has a named schema (event_name, user_id,
        timestamp, entity_id, and signal-specific properties).

Data point: a computed metric value derived from one or more signals,
            for one brand, for one dimension (total / gender cut / age cut /
            location cut), for one time period.
```

### 7.2 Signal inventory (ground-up count)

Based on the spec's metric taxonomy, here is the actual signal inventory:

| Signal | Source | Count |
|--------|---------|-------|
| home_impression | Awareness | 1 |
| search_impression | Awareness | 1 |
| browse_impression | Awareness | 1 |
| brand_search_query | Brand Recall | 1 |
| brand_filter_apply | Brand Recall | 1 |
| product_detail_view (PPV) | Consideration | 1 |
| engaged_ppv (serviceability_check, scroll_to_ratings, atc_click, pincode_entry) | Engaged SOV | 4 (4 distinct engagement sub-events) |
| search_result_organic_impression | Organic SOV | 1 |
| search_result_ads_impression | Ads SOV | 1 |
| search_result_click_organic | Search Term Report | 1 |
| search_result_click_ads | Search Term Report CTR | 1 |
| add_to_cart | Conversion Funnel | 1 |
| order_confirmed | Purchase | 1 |
| alternate_purchase (purchased competitor product after PPV) | Alt Purchase Report | 1 |
| complementary_purchase (purchased alongside) | Complementary Purchase Report | 1 |
| ad_spend_event | CPC / budget | 1 |

**Total distinct signals: approximately 19 named event types** (counting the 4 engaged-PPV sub-events separately).

This is materially below "25+." To reach 25, the spec would need to add: return events, wishlist events, share/save events, coupon redemption events, notification click events. If those signals are tracked, 25 is achievable. If they are not, the claim is overstated.

**Recommendation:** Either enumerate 25 specific signals in the spec (so the builder knows what to instrument) or revise the claim to "19+ signals." A "25+" claim that a builder cannot reproduce from the spec is a self-touting violation of Helm doctrine §1.7.

### 7.3 Data point count (ground-up)

```
For a single brand, a single category, a single reporting period:

Per-metric base values (funnel + SOV family):
  Funnel stages: 3 stages x 2 splits (organic/ads) x 2 types (users/volume) = 12 base values
  SOV family: 7 metrics x 1 value each = 7
  Search Term Report: top 10 keywords x 7 columns = 70 values
  Alt Purchase Report: top 10 competitors x 3 columns (brand, units, %) = 30 values
  Complementary Purchase Report: top 10 products x 3 columns = 30 values
  Top Seller Report: top 10 sellers x 3 columns = 30 values
  Conversion Funnel (PPV->ATC): 2 values (PPV total, ATC total)
  Sales Report: 2 values (revenue, gross units)
  Total base values: approximately 183 values per period, per brand.

With demographic cuts (gender x 3 + age x 5 + location x top-10-states = 18 cut dimensions):
  For the funnel stages alone: 6 base values x 18 cuts = 108 values
  For SOV family: 7 x 18 cuts = 126 values
  Combined with the base values: easily 400+ per period.
```

**The "150+ data points" claim is actually conservative.** The funnel + SOV family + Search Term Report + demographic cuts produces well over 150 per period per brand even before the time-series. This claim is defensible.

**However:** "150+ data points" covers a single period. Across a 13-period time-series with demographic cuts, the count is 1,500+. The spec should clarify: 150+ per metric view / per reporting period. Not a total corpus count.

**Verdict on the claim:** "25+ signals" is marginally overstated unless return/wishlist/save events are in scope (they should be added explicitly). "150+ data points" is accurate for a single reporting period and conservative over a time-series. Recommend: specify all signals explicitly; revise "25+" to a named signal count; retain "150+" with a clarifying footnote.

---

## 8. Metric Definition Table - Complete Inventory for AdAnalytics

| Metric | Section | Formula (Num / Denom) | Basis | Dimension splits | Issues |
|--------|---------|----------------------|-------|-----------------|--------|
| Awareness unique users | A | DISTINCT user_ids with impression(brand, surface IN {home,search,browse}, period t) / n/a | measured (on-platform); partial/modelled (external) | organic/ads; gender; age; location | Dedup window must match Consideration and Purchase |
| Consideration unique users | A | DISTINCT user_ids with PPV(brand, period t) / n/a | measured | organic/ads; gender; age; location | Same dedup key as Awareness |
| Purchase unique users | A | DISTINCT user_ids with confirmed_order(brand, period t) / n/a | measured (on-platform); modelled (external) | organic/ads; gender; age; location | ProvenanceTag required if external |
| Home/Search/Browse views (volume) | A | COUNT impression events(brand, surface, period t) / n/a | measured | organic/ads | Volume ≠ unique users; both needed |
| PPV volume | A | COUNT PPV events(brand, period t) / n/a | measured | organic/ads | Volume count, not unique-user count |
| Gross units sold | A | SUM(quantity) for confirmed_orders(brand, period t) | measured | organic/ads | Not unique purchasers; units |
| Discovery SOV | C.Awareness | impressions(brand B, category, surfaces) / impressions(all brands, same ASP cohort, same surfaces, t) | measured | competitor vs leader cohort | Denominator = ASP-cohort-scoped, not platform-wide |
| Brand Recall | C.Awareness | SUM(brand_search_queries) + SUM(brand_filter_applies), period t | measured | n/a (absolute volume, no %) | Not a SOV; display as count with trend |
| SOV in PPV | C.Consideration | PPV(brand B, subcat, t) / PPV(all brands, subcat, t) | measured | competitor vs leader | Hierarchy level must be fixed (subcat recommended) |
| SOV engaged-PPV | C.Consideration | engaged_PPV(brand B, subcat, t) / engaged_PPV(all brands, subcat, t) | measured | competitor vs leader | Engagement event list must be enumerated |
| Organic SOV (search) | C.Consideration | organic_search_impressions(brand B, category, t) / organic_search_impressions(all brands, category, t) | measured | competitor vs leader | Excludes PLA/paid slots |
| Ads SOV (search) | C.Consideration | paid_search_impressions(brand B, category, t) / paid_search_impressions(all brands, category, t) | measured | competitor vs leader | Independent denominator from Organic SOV |
| Ads CTR | C.Consideration | clicks(brand B, paid search, t) / impressions(brand B, paid search, t) | measured | keyword level | Per-brand, not a share |
| Ads CPC | C.Consideration | ad_spend(brand B, t) / clicks(brand B, paid search, t) | measured | keyword level | Must reconcile with M13 wallet |
| Conversion rate (PPV -> ATC) | C.Consideration | ATC_events(brand B, t) / PPV(brand B, t) | measured | organic/ads | Different from purchase conversion |
| Sales revenue | C.Purchase | SUM(SP for confirmed orders, brand B, t) | measured | - | Same definition as v1 GMV for this brand |
| Gross units | C.Purchase | SUM(quantity for confirmed orders, brand B, t) | measured | - | |
| Benchmark (leader) | B | MEAN(metric value for top-3 brands in ASP cohort by GMV) | derived from measured | - | Arithmetic mean, not GMV-weighted |
| Benchmark (competitor) | B | MEAN(metric value for up-to-6-above + up-to-3-below brands) | derived from measured | - | Arithmetic mean; edge cases per §4.2 |

---

## 9. Open Flags

**F1-ADA -- Attribution window cross-module coherence not stated.**
The organic/ads split for Purchase uses a click-attribution window. This window must match the ADS term in the Helm landed-margin engine (v1 P1-DA-3). AdAnalytics and Campaign Manager (M13) will otherwise show different "ads-sourced purchases" for the same campaign in the same period. Add a single declared attribution window to the shared rate config, referenced by both.

**F2-ADA -- Alternate Purchase Report definition underspecified.**
"What the audience bought after viewing the brand" - what time window after the PPV? Same session? Same day? 7 days? What if the user bought a product from the same brand (not a competitor)? Is that an "alternate purchase" or an "additional brand purchase"? The report's strategic value is measuring competitive substitution - it should be scoped to competitor brand purchases within a defined post-PPV window (recommend: same session or same-day, to capture intent-level switching not unrelated purchases).

**F3-ADA -- Complementary Purchase Report scope ambiguous.**
"Bought alongside, across all categories" - alongside in the same cart/order or within the same session? If it is same-order, complementary purchases for an on-platform brand are fully measurable. If it is same-session-different-order, it requires cross-session linking. Specify: same confirmed order, brand-agnostic (any product in the same cart as a brand B product). This is the most tractable definition and surfaces basket composition signals.

**F4-ADA -- ASP tier boundaries not defined in spec.**
The spec names three tiers but provides no thresholds. A builder will pick arbitrary boundaries. For the seed category (Diapers & Nappies), define explicit thresholds in the spec. For other categories, document that tier boundaries are category-configurable business rules.

**F5-ADA -- Time-series period granularity not specified.**
"A time-series of the full funnel over time" - weekly? monthly? rolling 4-week? The granularity determines how many data points are seeded, how anomaly detection works, and what the AI layer can say about trends. Recommend: weekly periods, trailing 13 weeks (one quarter). Specify the period type before seeding.

**F6-ADA -- Signal count claim (25+) not grounded in an enumerated list.**
The spec asserts 25+ signals but the metric taxonomy maps to approximately 19 distinct event types. Either enumerate all 25 signals explicitly (adding return events, wishlist/save events, share events, notification events) or revise the claim. An ungrounded signal count is a self-touting violation.

---

### Data Analyst verdict: CONDITIONAL PASS

The spec has the right structural instincts - full-funnel, organic/ads split, ASP-cohort benchmarking, honest visibility caveats. But seven formulas are named without numerators and denominators, the monotonic funnel constraint is unstated, the cohort edge cases are unhandled, the ASP tier boundaries are absent, and the attribution window is not tied to the shared engine. A builder reading this spec today will produce three different SOV implementations across Awareness, Consideration, and the Search Term Report because the formula family is not unified. The P0s below are pre-build blockers; the P1s must be resolved before the relevant report section is seeded.

---

## P0/P1 Contributions

### P0 - Must resolve before any AdAnalytics code is written

**P0-DA-ADA-1 -- SOV formula family has no numerators or denominators.**
Seven SOV-family metrics are named (Discovery SOV, SOV-in-PPV, SOV-engaged-PPV, Organic SOV, Ads SOV, CTR, CPC) with no formula. A builder will implement each independently, producing metrics that do not reconcile across modules and cannot support AI gap quantification.
Fix: adopt the formula table in §3.1 of this review as the canonical definition. Write each formula into SPEC-ADANALYTICS.md before any report section is built. Special attention: Discovery SOV denominator is ASP-cohort-scoped, not platform-wide; Organic SOV and Ads SOV have independent denominators and must not be presented as summing to 100%.

**P0-DA-ADA-2 -- Funnel deduplication contract and monotonic constraint not written.**
The spec says "unique users" per stage but does not specify the dedup key, the dedup window, or the constraint Purchase_U <= Consideration_U <= Awareness_U. A builder can seed stages from different event tables with different dedup windows and produce an incoherent funnel.
Fix: adopt the stage definitions in §1.1 and the monotonic constraint in §1.2 of this review. Specify: dedup key = (user_id, brand_id, calendar_period). Document whether the funnel is parallel-count (recommended) or cohort-survival, and add it to the spec before seeding.

**P0-DA-ADA-3 -- Organic/ads split arithmetic invariant not stated.**
The spec splits each funnel stage into organic and ads but does not specify that organic = total - ads (not independently seeded values that may not sum to the total). A builder who seeds organic and ads as independent rows will produce funnels where organic + ads != total.
Fix: add the three arithmetic invariants (§2.1 of this review) to the spec and to the seed validator (Helm's `validateSeedConsistency` function). The validator already enforces the 312=287+19+6 invariant - the funnel split invariants must be added as named assertions in the same validator.

**P0-DA-ADA-4 -- Cohort edge cases unresolved; ASP tier boundaries absent.**
The spec defines the leader/competitor cohort algorithm but does not handle: brand in top-3, brand near bottom, fewer than 9 competitors, brand spanning multiple ASP tiers. No ASP tier thresholds are defined.
Fix: adopt the edge case definitions in §4.2 of this review. Define ASP tier boundaries for the seed category (Diapers & Nappies) explicitly in the spec. Add a cohort computation guard: if competitor_cohort.size < 3, display "Insufficient cohort data" rather than a benchmark.

### P1 - Resolve before the relevant report section is seeded

**P1-DA-ADA-1 -- Brand Recall ambiguity: volume vs share.**
The spec is inconsistent - Brand Recall is described as "abs value" (volume) but sits in a SOV family where everything else is a share. The AI layer cannot produce a "gap" statement on Brand Recall without resolving this.
Fix: declare Brand Recall as an absolute volume count (display with trend, not as a %). If a share version is needed, name it separately as "Brand Query Share" with an explicit denominator.

**P1-DA-ADA-2 -- SOV-in-PPV hierarchy level must be fixed.**
"Category/subcat/vertical" is three different denominators with different magnitudes. The AI gap quantification will be inconsistent if the hierarchy level is left to the builder.
Fix: fix the primary level at subcat. Add a UI toggle for category view (secondary). Document this in the spec before the Consideration section is seeded.

**P1-DA-ADA-3 -- Engaged-PPV event list must be enumerated.**
The metric is undefined until the engagement events are listed. Without a fixed list, engaged-PPV will not be reproducible across brands or time periods.
Fix: enumerate engagement events in the spec: {serviceability_check, ratings_scroll, atc_click, pincode_entry}. This list is the contract; additions require a spec revision.

**P1-DA-ADA-4 -- Attribution window for organic/ads Purchase split must match M13 and the margin engine.**
This is the AdAnalytics-specific extension of v1 P1-DA-3. If the attribution window differs between AdAnalytics (Purchase_ads) and Campaign Manager (M13 ACoS/ROAS), the same campaign will show different attributed purchase counts on two adjacent screens.
Fix: declare the attribution window in the shared rate config (7-day click-through, 1-day view-through is the recommended default). Both AdAnalytics and M13 must import the same constant.

**P1-DA-ADA-5 -- Seeding sequence must be top-down to preserve reconciliation.**
The spec says "seed brands + funnel time-series + demographic cuts." Without a specified seeding order, demographic cuts will be seeded independently and will not sum to the stage totals.
Fix: add the seeding sequence to the spec (§F Seeding): (1) total funnel, (2) organic/ads split as total minus ads, (3) demographic cuts as distributions applied to the total. Add SOV-1 through SOV-3 and CUT-1 through CUT-4 as named assertions in `validateSeedConsistency`.

**P1-DA-ADA-6 -- Alternate Purchase Report and Complementary Purchase Report time windows not defined.**
Both reports are named but the time window and scope (same order vs same session vs N-day) are absent. The AI layer cannot reliably cite "where the brand lost them" without a reproducible definition.
Fix: adopt §9 F2-ADA and F3-ADA definitions: Alternate Purchase = competitor brand purchases within same session post-PPV; Complementary Purchase = products in the same confirmed order as a brand B product.

**P1-DA-ADA-7 -- "25+ signals" claim must be grounded in an enumerated signal list or revised.**
The metric taxonomy supports approximately 19 named event types. The claim is in the spec's "core insight" section and will be visible to brand managers.
Fix: either add return, wishlist/save, share, and notification events to the signal list (reaching 25+) with their schema defined, or revise the claim to the actual enumerated count. A signal without a defined event schema is not a signal.

**P1-DA-ADA-8 -- External advertiser purchase modelling method not specified.**
The spec says "partial/modelled" but does not describe the model: propensity model? conversion rate lookup? category benchmark? Without a declared method, the ProvenanceTag source field cannot be populated, the confidence % is arbitrary, and the "no data" fallback condition (§5.3) cannot be evaluated.
Fix: specify the modelling method (recommend: category-average PPV-to-purchase conversion rate from the on-platform cohort, applied to the external brand's Consideration_U). State the confidence basis.
