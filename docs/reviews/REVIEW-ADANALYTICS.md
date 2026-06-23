# Gate-2 Review + Build Contract - AdAnalytics (Brand Performance Intelligence)

**Reviewers:** product-manager - business-consultant - data-analyst - uiux-designer - tech-lead
**Date:** 2026-06-23. Sections in `docs/reviews/adanalytics-sections/`. Spec: `docs/SPEC-ADANALYTICS.md`.
**Status:** CONDITIONAL APPROVAL -> APPROVED TO BUILD with the P0 contracts below resolved (they are, here). Build as chunk **V2-F**, after V2-D + V2-E.

## Verdicts
| Reviewer | Verdict | Headline |
|---|---|---|
| PM | CONDITIONAL PASS | Brand is a distinct principal (not a seller); name the Gap-to-Campaign hero; depth-tier the 10+ reports |
| Business | CONDITIONAL PASS | Real retail-media wedge + the monetization engine for 0%-commission; rename "Brand Recall" |
| Data | CONDITIONAL PASS | Write the SOV formulas + funnel dedup/monotonic + cohort edge cases BEFORE any seed |
| UX | CONDITIONAL PASS | Lock `<FunnelBar>`; one report template; hide seller nav in brand view; honest modelled state |
| Tech Lead | GREEN | `Brand` is first-class (`sellerIds[]`, `activeBrandId`); `cohorts.ts`+`adFunnel.ts` pure+tested first |

## P0 resolutions (the build contract)

**P0-1 Brand is a first-class entity.** `Brand { id, name, categoryId, aspTier:'High'|'Med'|'Low', gmvRank, sellerIds:string[], visibility:'on_platform'|'external' }`. Store gets `activeBrandId` + `setActiveBrand`, independent of `activeSellerId`. `Persona` union gains `'brand'`. A brand that also sells 1P can switch entities. New types in `src/types/adanalytics.ts`.

**P0-2 The SOV formula table (write before any seed - the most load-bearing).** Each metric, cohort-scoped denominators; Organic and Ads SOV have INDEPENDENT denominators (do not sum to 100%):
- Discovery SOV = brand impressions(home+search+browse, ASP-cohort) / all-brands impressions(same cohort+surfaces+period).
- SOV-in-PPV = brand PPV(subcat,t) / all-brands PPV(subcat,t).
- Engaged-PPV SOV = brand engaged_PPV / all-brands engaged_PPV; engagement = {serviceability_check, ratings_scroll, atc_click, pincode_entry}.
- Organic SOV (search) = brand organic_search_impressions / category organic_search_impressions (excludes PLA).
- Ads SOV (search) = brand paid_search_impressions / category paid_search_impressions.
- **Branded Search Index** (renamed from "Brand Recall", Business-P0): SUM(brand_search_queries) + SUM(brand_filter_applies) - an absolute volume count, NOT a share/gap %.

**P0-3 Funnel contract.** Three unique-user counts (dedup key = user_id+brand_id+period) with the hard monotonic invariant **Purchase_U <= Consideration_U <= Awareness_U**. Split: `ads` = ad-attributable, `organic` = total - ads (so **organic + ads = total** is an arithmetic invariant). Add both invariants to `validateSeedConsistency`.

**P0-4 Cohort math + edge cases.** Within a category: 3 ASP tiers (High/Med/Low by ASP thresholds), order by GMV desc. Leader = top-3 by GMV. Competitor = up to 6 above + up to 3 below the brand (non-inclusive). Benchmark = unweighted mean of the cohort's metric. Edge cases: brand in top-3 -> it is a leader, competitors = next 6 below rank 3; brand near bottom -> fewer than 3 below is allowed. Pure `cohorts.ts` + tests.

**P0-5 External-advertiser honesty.** `adFunnel.ts` returns `undefined` (NOT 0) for missing purchase data; the funnel renders the Purchase stage hatched ("~" + "Modelled") with a "connect D2C data" empty state; purchase-only reports (Sales/Complementary/Top-Seller) show a structured empty state. A persistent data-completeness chip (on-platform green / external amber). A test enforces undefined.

**P0-6 Campaign launch is review-first regardless of confidence** (spend = above-cap). AI recommendations ride `buildDecision` -> the drawer -> on approve launch via Campaign Manager (M13) -> ledger. External advertisers get awareness/consideration recos only (no purchase-stage recos).

**P0-7 `<FunnelBar>` locked first** (the one new visual primitive, like `<ReliabilityBar>`): props `organicCount, adsCount, totalAwareness, leaderAvg, competitorAvg, isModelled`; organic fill `--surface-3`, ads `--accent`; leader line `--auto`, competitor `--text-mute`; modelled = CSS hatch. Projected lift renders `--projected` (dashed, confidence %, "Why this number?"), measured plain.

**P0-8 Engines first** (Tech): `cohorts.ts` + `adFunnel.ts` pure + tested before any surface. Use an existing `rateCard` category id; show the cosmetic category label ("Baby Care") from a constant - do NOT add a real category that shifts commission/settlement invariants. Seeded brand decisions are `createdAt > 24h` (never perturb s1 Today = 312).

## Hero flow (PM) - "The Gap-to-Campaign loop"
Brand lands on the funnel spine -> sees Consideration SOV trailing leaders -> drills into the Search Term Report -> AI surfaces the top generic keyword with the largest Ads-SOV gap, quantifies it, projects lift (tagged projected) -> review-first drawer (confidence %, ROI, landed-margin-aware) -> approve -> Campaign Manager launches with the keyword+bid -> ledger records predicted-vs-actual. The brand-side loop mirrors the seller-side loop: insight to execution closes inside Helm.

## Depth-tiering (PM)
- **Hero-deep:** funnel spine (Awareness/Consideration/Purchase, organic vs paid, benchmarked) - Search Term Report - Alternate Purchase Report - competitive benchmarking.
- **Evidence-surface:** Discovery SOV, Branded Search Index, SOV-PPV, engaged-PPV (+ actionable), Conversion Funnel, Sales, Complementary Purchase, Top Seller. (Seeded + navigable; AI recos on the hero set in v1.)

## Wedge + portfolio (Business)
First-party behavioral depth + competitive context, no SQL, with a closed insight->campaign loop (AMC has data but needs a data team; IRIS has intelligence but no cohort benchmarking; Skai/Helium have benchmarking but scraped data). It is the retail-media revenue engine that makes 0%-commission viable. Portfolio: Helm closes the two-sided loop - seller execution (supply) + brand intelligence (demand) + retail media (monetization) - first-mile ops to CMO budget allocation.

## Build sequence (V2-F)
1. types/adanalytics.ts + Brand entity + Persona 'brand' + store activeBrandId. 2. `cohorts.ts` + `adFunnel.ts` (pure + tests) + the SOV formulas. 3. seed brands (a category, ASP tiers, GMV ranks, on-platform + external) + funnel time-series + reports + validate invariants (org+ads=total, monotonic, external purchase undefined). 4. `<FunnelBar>` + the AdAnalytics Home (funnel spine + benchmark + AI opportunity strip + report GroupedList) + brand-nav scoping. 5. the reused report template (4 hero reports deep, rest evidence) + Download stub. 6. the Gap-to-Campaign hero (reco -> drawer -> launch via Campaign Manager -> ledger). Keep tests + routes green.
