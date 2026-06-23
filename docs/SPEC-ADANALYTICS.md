# Helm - AdAnalytics (Brand Performance Intelligence) + Brand/Advertiser persona

> The NEW delta in the latest spec (section 13 + the Brand/Advertiser persona in section 5). Everything else in that spec = already built (v1) or reviewed (v2 A-E). This is the only part needing a fresh Product Staff review before build. Source: owner spec, 2026-06-23.

## New persona (section 5)
A 4th "View as" persona - **Brand / Advertiser** (brand manager / CMO, or a KAM on their behalf). A brand may sell through many sellers; it cares how *its products* perform across the whole marketplace - awareness, consideration, purchase, organic AND paid - vs competitors and category leaders. Primary surfaces: **AdAnalytics**, **Campaign Manager**, **Audiences**, **Brandstore**, **Wallet/Billing**, **Simulate**, **Ask**. (A brand that also sells 1P can switch between its seller and brand views.)

## Section 13 - AdAnalytics

A brand-facing **report card a brand uses to calibrate its performance across the whole marketplace, not just its ads.** The deep version of M26 Brand Suite's brand analytics; **reuses** Campaign Manager (M13), wallet/billing (M28), Brandstore (M26), and search-term/SOV/benchmarking (M27) at brand + full-funnel scope. Governed by the same doctrine (deterministic numbers, measured-vs-projected, no self-touting); recommendations ride Helm's decision loop (review-first, confidence-gated, ledger).

**Core insight:** the marketplace logs huge volumes of consumer behaviour as **first-party data**; compiling **25+ signals** (ad clicks, ATC, product views, browse/view/search/purchase) into **150+ data points** lets the product surface each brand's opportunities at **n=1** so the brand spends smarter.

**Visibility caveat (be honest):** on-platform brands -> **full funnel visible**. External/general advertisers (value transaction off-platform) -> **awareness + consideration visible, purchase partial/modelled**. Do not render a complete funnel where the data does not exist.

### A. The funnel spine (Awareness -> Consideration -> Purchase)
Each stage shows **unique users**, actions split **organic vs ads**:
- **Awareness** - unique users who viewed the brand's product on home, search, browse.
- **Consideration** - unique users who viewed the brand's product page.
- **Purchase** - unique users who purchased.
AdAnalytics Home shows these + volume counters (Views home/search/browse, PPV product-page-views, Gross units sold), each organic vs ads. Strategic takeaway: is awareness/consideration/purchase strong or weak, and is the weak part organic or paid - so the brand knows *where* to spend next.

### B. Competitive benchmarking - Brand vs Competitors vs Leaders
Every funnel metric vs two cohorts, built deterministically per category:
- Within the category, group all brands into **3 ASP cohorts (High/Med/Low)**, order by **GMV desc**.
- **Leader cohort** = top 3 by GMV. **Competitor cohort** = 9 brands (6 directly above + 3 directly below the brand).
- Each cohort benchmark = the average of its brands' awareness/consideration/purchase.
- Provide a time-series ("2nd fold") of the full funnel over time.

### C. Metric taxonomy (with cuts: Competitors vs Leaders, Ads vs Organic, Gender, Age, Location; Download Center everywhere)
**Awareness:** Discovery Share of Voice (% share of views the brand captures vs category across home/search/browse); Brand Recall (sum of abs value of brand search queries + brand filters applied).
**Consideration:** SOV in PPV (% of PPV of brand vs category/subcat/vertical); SOV engaged-PPV (% engaged PPV - serviceability checks, scroll-to-ratings - vs category, paired with an actionable for the product page); Search Term Report (top keywords Generic/Own/Competitor by volume; cols: Keyword, Volume, Organic SOV, Ads SOV, Ads CTR, Ads CPC, top-ranked organic/PLA product, top-clicked organic/PLA product); Alternate Purchase Report (what the audience bought after viewing the brand - where it lost them); Conversion Funnel (PPV -> ATC).
**Purchase:** Sales Report (revenue + gross units); Complementary Purchase Report (bought alongside, across all categories); Top Seller Report (% split of the brand's sellers by units).
(Search SOV: Organic SOV = % of organic search-page impressions of the category attributed to the brand; Ads SOV = paid equivalent.)

### D. Supporting surfaces (mostly reused)
Campaign Manager (= M13 at brand scope - where a reco becomes a launched campaign); Audience Manager (demographic/geographic/age signals powering every cut); Brandstore (M26), Wallet/Billing & Invoices (M28), Account/User mgmt (M17) reused at brand scope.

### E. AI elevation (n=1, actionable, on the loop)
Turn the 150+ data points into prioritized, personalized opportunities per brand: detect the funnel-stage + dimension where the brand most trails its cohort and quantify the gap (e.g. "Awareness SOV trails leaders by 9 pts among women 25-34 in the South - the gap is paid, not organic"); translate each gap into a concrete next step (awareness campaign, product-page content fix, a keyword) with a **projected** lift; summarize each section in plain language; flag anomalies vs own trend + cohort. **Recommendations ride Helm's decision loop** - review-first, confidence %, ROI/landed-margin-aware; on approval **executed by launching a campaign via Campaign Manager**, outcome recorded in the ledger.

### F. Seeding
Seed several brands in >=1 category (e.g. Diapers & Nappies) across High/Med/Low ASP with GMV ranks (so leader top-3 + competitor 6-above/3-below cohorts compute for a chosen brand); one on-platform brand (full funnel) + one external advertiser (awareness/consideration only). Seed the full funnel (unique users per stage, organic vs ads, Views/PPV/Gross-units) over a time-series; populate every report with demographic/geographic/age cuts + Download Center; seed campaigns, an audience, a Brandstore, a wallet with transactions/invoices; seed the AI layer (a few n=1 opportunities + projected lift, an insight summary, an anomaly alert) - at least one recommendation flowing through the review-first drawer and launching a campaign.
