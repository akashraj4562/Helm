# UX Designer Review - AdAnalytics

**Reviewer:** Senior UX Designer (Product Staff)
**Spec reviewed:** `docs/SPEC-ADANALYTICS.md` (section 13 + Brand/Advertiser persona)
**Review date:** 2026-06-23
**Scope:** AdAnalytics Home anatomy + funnel viz + 10+ report de-cluttering strategy +
Brand persona switch in the existing top-bar + AI opportunity surfacing into the
EvidenceDrawer + honest no-data states + single design decision to lock.
**Gate:** 2 (pre-build review). Owner will build after this review.

---

## 0. Starting point

Helm ships with: `tokens.css` (dark design system, routing-tier semantics, measured/projected
provenance tokens), `EvidenceDrawer` (review-first, fused evidence, confidence-gated footer),
`GroupedList` (collapsible tier-summaries), and `AppShell` (left nav of AI surfaces + 31 module
groups; top-bar View-as persona/seller/1P-3P/tenant switcher; right Decision Terminal rail).

AdAnalytics is a brand-facing surface, not a seller-facing surface. That is the structural
asymmetry the design must solve cleanly. Everything else is solved by reuse.

The failure mode here is **accretion without reuse**: 10+ reports each getting a bespoke
page, a custom chart library, and independent nav entries, turning AdAnalytics into a
fragmented microsite stapled onto Helm. The correct move is the opposite: one report
template, one funnel component, the existing GroupedList, the existing EvidenceDrawer --
all applied to brand data instead of seller data.

---

## 1. The AdAnalytics Home -- anatomy and ASCII sketch

### 1.1 What the Home must answer in one screen

A brand CMO or KAM opens AdAnalytics. The one question they need answered before anything
else: "Where in my funnel am I leaking, and is the leak paid or organic?" That is the
decision basis for the next budget call. The Home exists to answer that question without
requiring drill-down.

Secondary questions (surfaced on the same Home, second-fold): "How do I compare to the
leaders and my direct competitors?" and "What should I do first?"

### 1.2 Component anatomy

The Home is a single scrollable page with four zones:

**Zone 1 -- Context bar (48px, sticky)**
Brand name + category + ASP cohort + date-range picker + data-completeness indicator
(on-platform full-funnel vs. external awareness-only -- honest, always visible).

**Zone 2 -- Funnel spine (the above-the-fold hero, ~280px tall)**
Three-stage funnel (Awareness -> Consideration -> Purchase) rendered as a horizontal
stacked-bar trio. Each stage = one bar showing organic vs ads split + benchmark overlays
(brand bar, leader cohort average, competitor cohort average). Funnel volume numbers
(unique users) sit above each bar. The weakest stage (largest drop from brand vs. leader)
gets a `--review` (#f5a623) highlight on the stage header -- no extra badge needed, the
color is the signal.

**Zone 3 -- AI opportunity strip (48px per card, collapsible)**
1-3 prioritized n=1 opportunities, each a compact card: gap in plain language + Rs/pts
projected lift + confidence % + one CTA: "Review opportunity" (routes to EvidenceDrawer).
Rendered using the `--projected` token (#b08cf0) for the lift number, dashed underline,
tappable for "why this number?" This is NOT a separate AI panel -- it is between the
funnel and the reports, in the natural reading flow.

**Zone 4 -- Report index (GroupedList)**
10+ reports grouped by funnel stage (Awareness / Consideration / Purchase / Supporting).
Each group header = group label + report count + at-a-glance worst signal. Each report
row = report name + primary metric + last-updated timestamp + "Open" CTA. Collapsed by
default; at-risk group auto-expanded. No flat list of 10 reports.

### 1.3 ASCII sketch -- AdAnalytics Home (desktop, 1280px)

```
+---------------------------------------------------------------------+
| [Helm AppShell -- left nav | top-bar | terminal rail]               |
| Top-bar: [View as: Brand / Priya K. / Nike India  [BRAND badge] v]  |
+---------------------------------------------------------------------+

+-- ADANALYTICS HOME (main content area) ---------------------------+
|                                                                   |
| [Context bar - sticky, 48px]                                      |
| Nike India   Footwear > Running   ASP: High   Jun 2025 v          |
| [full-funnel data - on platform] [Download Center]               |
|                                                                   |
+-- Zone 2: Funnel Spine (280px) -----------------------------------+
|                                                                   |
|  AWARENESS           CONSIDERATION        PURCHASE               |
|  1.2M users          340K users [!]       82K users              |
|                                                                   |
|  [=====OOO====]      [====OOO===]         [=======OOO]           |
|  Brand  Leader Comp  Brand  Leader Comp   Brand  Leader Comp     |
|                                                                   |
|  Organic [dark fill]  Ads [accent fill]  Leader [line]           |
|  Competitor [muted]                                               |
|                                                                   |
|  [Consideration stage trails leaders by 18 pts - review]         |
+-------------------------------------------------------------------+

+-- Zone 3: AI Opportunity strip (collapsible) ----------------------+
|                                                                   |
|  3 opportunities identified                             [v]      |
|  [!] Consideration - Women 25-34, South: SOV trails leaders      |
|      by 9 pts. Gap is paid, not organic.                         |
|      Projected lift: +Rs 4.2L GMV (conf: 81%)  [Review >]       |
|  [>] Show 2 more                                                  |
+-------------------------------------------------------------------+

+-- Zone 4: Report Index (GroupedList) -----------------------------+
|                                                                   |
|  [v] CONSIDERATION  (3 reports)  SOV-PPV: 14% vs leader 22%      |
|      SOV in PPV                  14%    Jun 22   [Open >]        |
|      SOV Engaged-PPV             11%    Jun 22   [Open >]        |
|      Search Term Report          ---    Jun 22   [Open >]        |
|                                                                   |
|  [>] AWARENESS      (2 reports)  Discovery SOV: 8% vs leader 17% |
|  [>] PURCHASE       (4 reports)  Sales Report: Rs 9.2L           |
|  [>] SUPPORTING     (1 report)   Top Seller: 3 sellers           |
+-------------------------------------------------------------------+
```

Legend:
- `[=====]` = organic fill (--text-dim / muted dark tone)
- `[OOO]` = ads fill (--accent #4f8cff)
- `[!]` = --review chip (amber, weakest funnel stage or gap alert)
- `[BRAND badge]` = 2-character inline badge in top-bar View-as trigger

---

## 2. The funnel viz -- how it reads at a glance

### 2.1 The three-stage stacked-bar trio

Each stage is a horizontal stacked bar. Width = proportional to unique users (normalized
to the Awareness stage = 100% width; Consideration and Purchase shrink accordingly,
making the funnel shape spatial, not just numerical). Two fills per bar: organic
(`--text-dim`, neutral dark) and ads (`--accent`, blue). Total bar length = brand's
total unique users for that stage.

Two benchmark lines overlay each bar:
- Leader cohort average: a short vertical tick mark at the position the leader cohort
  reaches. Color: `--auto` (#2bd07a) -- green, "this is what good looks like."
- Competitor cohort average: a short vertical tick mark. Color: `--text-mute`
  (#647488) -- muted, "nearby but not aspirational."

No legend panel is needed. Three inline labels below the funnel diagram: one swatch each
for Organic / Ads / Leader / Competitor -- four items, within Hick's Law limit. The
leader and competitor lines are recognizable by position (taller = leader, shorter =
competitor at most stages for a mid-market brand). Labels confirm what position implies.

### 2.2 The funnel shape communicates the conversion story

Because bar widths are normalized to Awareness = 100%, the funnel shape (narrowing
faster or slower between stages) is immediately readable as a conversion-efficiency
signal. A brand with strong Awareness but weak Consideration shows a rapid taper
between stage 1 and stage 2 -- the shape IS the diagnosis. No number needed.

The drop-rate between stages is shown as a small percentage below each connector:
"28% -> Consideration" / "24% -> Purchase". These are measured facts, `--measured`
token treatment (neutral gray).

### 2.3 The organic/ads split is the budget signal

The organic vs ads fill within each bar answers "where to spend next" without a
separate section:
- Consideration stage bar that is mostly organic (wide `--text-dim` fill, thin `--accent`
  fill) AND trails the leader benchmark means: the brand has organic presence but the
  gap vs. leader is in paid. The signal: increase ads at Consideration.
- Awareness stage bar where ads fill extends past the leader line means: the brand is
  over-investing in paid awareness relative to leaders. The signal: rebalance to
  Consideration or Purchase.

The split-bar + benchmark line combination answers the budget question spatially.

### 2.4 Time-series (second fold, not on Home)

A "View trend" link below the funnel spine opens a time-series panel (the "2nd fold"
specified in section B of the spec). This is NOT on the Home by default -- it would
double the cognitive load of the above-the-fold view. The trend panel expands inline
below the funnel spine on click, showing a 4-week sparkline per stage per split. Same
tokens, no new component.

---

## 3. The 10+ reports -- one template, progressive disclosure

### 3.1 The single report template

Every report (Discovery SOV, Brand Recall, SOV-PPV, SOV Engaged-PPV, Search Term
Report, Alternate Purchase, Conversion Funnel, Sales, Complementary Purchase,
Top Seller) uses one component: a report page with three fixed zones.

```
+-- REPORT PAGE: [Report Name] ------------------------------------+
|                                                                  |
| [Report header, 48px]                                           |
| [Report name]   [Cut selector]   [Date range v]   [Download]   |
|                                                                  |
+-- Summary strip (measured facts, 1 row, 64px) ------------------+
| Primary metric: 14%   vs leader: 22%   vs competitor: 17%      |
| Trend: -2pts MoM [--neg]                                        |
+------------------------------------------------------------------+
|                                                                  |
| [Data table]                                                     |
| Col headers: [dimension]   [volume/value]   [Org SOV]   [Ads SOV]|
| ...rows...                                                       |
|                                                                  |
| [Pagination or "show more" if >20 rows]                         |
+------------------------------------------------------------------+
```

**Cut selector** (inline chip group, `repeat(N, 1fr)` grid, max 4 chips visible):
Default = Total. Chips: Ads/Organic | Gender | Age | Location. Switching a chip
re-renders the table without a page reload. The cut selector is Hick's Law-managed:
4 cuts visible at once, within the 4-option limit before grouping.

**Download**: a single button in the report header. No separate Download Center page
needed for individual reports. The Download Center in the spec is a consolidated
batch export surface, separate from per-report download -- it belongs under a
"Download Center" entry in the left nav grouping for AdAnalytics, not per-report.

### 3.2 Report-specific table schema only

Each report's distinctiveness lives entirely in the table columns and the summary
strip metrics. The shell is identical. Examples:

| Report | Primary metric | Table key columns |
|---|---|---|
| Discovery SOV | % share of views | Channel, Organic SOV, Ads SOV, Brand SOV |
| Search Term | Top keyword volume | Keyword, Volume, Org SOV, Ads SOV, CTR, CPC |
| Alternate Purchase | % lost to competitor | Brand, Category, % share of lost buyers |
| Sales | Gross units + Rs | SKU, Units, Revenue, Avg order value |
| Top Seller | Seller split % | Seller, Units, % share, Health |

The template handles all of these. The builder implements ONE report component with
props: `reportName`, `summaryMetrics[]`, `columns[]`, `rows[]`, `cuts[]`. No bespoke
screens.

### 3.3 Progressive disclosure in the report index

The Home GroupedList is the primary access point for all reports. The report detail
page is the drill-down. There is no "reports overview" interstitial. The navigation
path is: Home -> tap report name in GroupedList -> report page. Back returns to Home.

This means the Home GroupedList IS the report index. No separate nav item for each
report. The left nav shows one "AdAnalytics" group, which collapses to: Home |
Campaign Manager | Audiences | Brandstore | Wallet | Download Center. The 10+ reports
are all accessed from the Home GroupedList, never from the nav.

---

## 4. The Brand persona switch in the existing top-bar

### 4.1 The core problem

The v2 top-bar View-as dropdown already manages: Tenant (MaaS) / Persona (Operator/
Owner/Admin) / Seller (SellerA/SellerB with 1P/3P badge). Brand is a fourth entity
type -- it is not a seller, it is not a persona role. A brand (Nike India) may span
multiple sellers, and the person holding the Brand view is a CMO or KAM, not a
warehouse operator.

If Brand is naively added as a fourth seller row in the existing dropdown, it will be
visually indistinguishable from a 1P seller -- which is wrong. Brand is a different
entity class, not a seller variant.

### 4.2 Recommended treatment -- a visible badge + a separate entity group in the dropdown

**In the View-as trigger (top-bar button label):**

```
[View as: Brand / Priya K. / Nike India  [BRAND]  v]
```

The `[BRAND]` badge is a 5-character inline label in `--review-bg` / `--review`
(amber tint, not red or green -- neutral but distinctive). It appears where the 1P/3P
badge sits for sellers. It communicates entity class, not risk. Amber is used here
because it is the most neutral of the routing tokens (auto=green=safe, escalate=red=
problem, review=amber=attention). Brand is neither safe nor a problem -- it is a
different lane.

The `[BRAND]` badge is removed when the session is in a Seller view. The `[3P]` or
`[1P]` badge is removed when the session is in a Brand view. Never both at once.

**In the View-as dropdown:**

The existing dropdown has sections: Tenant / Persona / Seller. Brand adds a new
section: BRAND ENTITY. It appears below Persona and above Seller (or replaces Seller
entirely when the session has no associated sellers):

```
+--- Context -------------------------------------------+
| PERSONA                                               |
|  [O] Brand Manager (Priya K.)               active   |
|  [O] KAM (Vijay M.)                                  |
|                                                       |
| BRAND ENTITY                                          |
|  [B] Nike India -- Footwear -- ASP High    active    |
|  [B] Nike India Running (sub-brand)                   |
|                                                       |
| SELLER (if brand also sells 1P)                       |
|  [.] SellerA -- 1P -- Gold       switch to seller v  |
+-------------------------------------------------------+
```

The `[B]` icon distinguishes brand rows from seller rows (`[.]`) and persona rows
(`[O]`). This is a letter icon using the existing `--text-dim` style -- no new icon
library requirement.

The "switch to seller v" affordance at the bottom of the dropdown appears ONLY when
the brand entity has an associated 1P seller view. It is a one-tap entity-class switch,
not buried in the seller list. This answers the spec's "a brand that also sells 1P can
switch between its seller and brand views" requirement.

### 4.3 What changes on the main surface when Brand is active

When the Brand view is active:
- Left nav AI surfaces: Today, Decisions, Ask, Simulate, AdAnalytics (expanded),
  Campaign Manager, Audiences, Brandstore, Wallet. The 31 seller-operational module
  groups (Orders, Inventory, Listings, etc.) are HIDDEN entirely. The nav is brand-
  relevant only. Switching to a Seller view restores the full seller nav.
- The Decision Terminal rail: shows brand-level decisions only (campaign proposals,
  budget shift recommendations, content-fix opportunities). No seller operational
  decisions.
- The context chip at bottom-left: "Brand Manager / Priya K. / Nike India [BRAND]"

Nav hiding is the correct pattern here. Showing seller modules to a brand CMO adds
cognitive load with no upside -- the CMO cannot act on them. Hiding is not progressive
disclosure; it is entity-appropriate scoping. The entity switch in the dropdown
restores full seller nav instantly.

---

## 5. AI opportunity surfacing into the EvidenceDrawer

### 5.1 The n=1 opportunity card

Each AI opportunity on the Home strip is a compact card (72px tall, single-line
primary label + sub-line). On tap, it opens the EvidenceDrawer -- the same component
used for every other Helm decision. No new drawer type needed.

**EvidenceDrawer anatomy for an AI brand opportunity:**

```
+-- SECTION 1: RECOMMENDATION ----------------------------------+
| Increase Consideration ads - Women 25-34, South India        |
| Routing: REVIEW   conf: 81%   [ONE-WAY DOOR? No]            |
+---------------------------------------------------------------+

+-- SECTION 2: EVIDENCE (funnel data) -------------------------+
| [M] Consideration SOV (brand): 14%                          |
| [M] Consideration SOV (leader avg): 22%                     |
| [M] Gap: -8 pts                                             |
| [M] Organic SOV (Women 25-34, South): 16%  [near-leader]   |
| [P] Paid SOV (Women 25-34, South): 6%      [leader: 18%]   |
| [P] Projected GMV lift at gap closure: +Rs 4.2L            |
| [P] Confidence: 81%  (n=1 model, 6-week data window)       |
|     [Why this number? v]                                    |
+---------------------------------------------------------------+

+-- SECTION 3: PROPOSED ACTION --------------------------------+
| Launch Consideration campaign                               |
| Target: Women 25-34 | Geo: South India                     |
| Suggested budget: Rs 1.2L / week   [P]                     |
| Expected ACoS: 14%  [P]                                    |
+---------------------------------------------------------------+

+-- DRAWER FOOTER (repeat(2, 1fr)) ---------------------------+
| [Review in Campaign Manager]   [Dismiss opportunity]        |
+-------------------------------------------------------------+
```

"Review in Campaign Manager" routes to M13 (Campaign Manager) with the audience
target, geo, and budget pre-populated. This is the "launch a campaign" path the
spec requires. It is not a new launch flow -- it is a state handoff to the existing
Campaign Manager module (same pattern as Simulate -> Decisions queue handoff in v1).

### 5.2 Measured vs projected in the opportunity

The [M] / [P] treatment is the existing EvidenceDrawer row pattern. Applied here:
- SOV numbers (brand and leader): measured (first-party marketplace data), `--measured`
  (#9db0c6), rendered plain.
- Projected lift and suggested budget: projected (model output), `--projected`
  (#b08cf0), dashed underline, tappable "Why this number?" tooltip.
- Confidence %: shown in the drawer header chip at 81%. Below 75%, the routing
  chip shifts to ESCALATE -- same confidence-gated routing as every other decision.

### 5.3 The "Review in Campaign Manager" handoff

The CTA creates a Campaign Manager decision pre-populated with the recommended
parameters and routes it into the Decisions queue with REVIEW routing (same as the
Simulate -> Decisions path). The brand user does not go directly to Campaign Manager
forms; they approve a decision, and the decision executes the campaign-creation on
approval. Review-first doctrine holds for brand decisions the same way it holds for
seller decisions.

---

## 6. The on-platform vs external honest no-data state

### 6.1 The visibility caveat is a design primitive, not a footnote

The spec is explicit: on-platform brands = full funnel visible; external/general
advertisers = awareness + consideration visible, purchase partial/modelled. This is
not a disclaimer to hide in a tooltip. It is a design input that shapes what is
rendered.

### 6.2 The data-completeness indicator (Zone 1, always visible)

The context bar (Zone 1 of the Home) shows a data-completeness chip, always visible,
never dismissable:

```
[full-funnel - on platform]    <- green, --auto-bg / --auto
[awareness + consideration only - external advertiser]   <- amber, --review-bg / --review
```

This is a 1-line inline chip in the context bar. It is present on every AdAnalytics
surface (Home, every report page, Campaign Manager when viewed from Brand persona).
It is not a modal, not a banner, not a tooltip. It is ambient -- always visible to
anyone reading the numbers.

### 6.3 The partial/modelled purchase stage

For external advertisers, the Purchase stage of the funnel spine renders differently:

```
PURCHASE
[~] ~28K users  (modelled)
[===========///////////]
    Modelled fill (hatched or dashed pattern, not solid)
```

The hatched/dashed fill is a new visual treatment -- the only new visual primitive
required by AdAnalytics. It communicates "this fill is modelled, not measured" without
a text label on every bar. A legend entry below the funnel: "/// Modelled (purchase
data not available for external advertisers)" makes the pattern self-explanatory on
first encounter.

This is the minimum honest rendering. Rendering a solid bar for modelled purchase
data would violate the "never fake precision" doctrine. Hiding the stage entirely
would make the funnel incomplete and unreadable. The hatched fill is the correct
middle path.

Reports that are purchase-stage-only (Sales Report, Complementary Purchase, Top
Seller) render an honest empty state for external advertisers:

```
+-- Sales Report -----------------------------------------------+
| No purchase data available for external advertisers.          |
| Purchase reporting requires on-platform seller integration.   |
| [Learn about on-platform setup >]                             |
+---------------------------------------------------------------+
```

No skeleton, no spinner, no grey table. A text empty state with a next action. The
Onboarding module (M1) pattern for missing data already handles this -- the same
"what's missing and what to do" pattern applies here.

---

## 7. Issue log

**Issue 1 -- Brand nav: seller modules must be hidden on Brand entity switch**
Severity: Major
Heuristic: Cognitive load (Miller's Law -- 31 module groups not relevant to CMO)
Observed: Spec does not specify nav behavior on Brand entity switch.
Problem: Showing the full 31-module seller nav to a brand CMO creates a menu with
30+ irrelevant items. Finding AdAnalytics becomes a search task, not a recognition
task.
Recommendation (P0): When Brand entity is active, left nav renders only brand-
relevant surfaces. 31 seller module groups are hidden. Switch to Seller view restores
full nav. This is entity-scoped nav, not a new nav component.

**Issue 2 -- Funnel stacked bar: no chart library in v1**
Severity: Major
Heuristic: Consistency (Jakob's Law -- must look like the host product)
Observed: v1 has no chart or visualization components. The funnel viz requires a
stacked-bar with benchmark lines.
Problem: If the builder introduces a chart library (Recharts, Chart.js, Victory),
it will look visually different from the rest of Helm (which uses div-fills and CSS
for all visual indicators). A chart library also adds a dependency for a single
surface.
Recommendation (P0): The funnel viz is built as CSS-only. Each stage bar = a
flex row with two div fills (organic: `--surface-3` / ads: `--accent`), widths set
as inline percentage styles. Benchmark lines = absolute-positioned 2px divs at the
calculated percentage position. No chart library. Same technique as the ReliabilityBar
from v2. Builder MUST canonicalize a `<FunnelBar>` component before building any
funnel surface (same discipline as `<ReliabilityBar>` in v2).

**Issue 3 -- Report cut selector: 4 cuts is the limit; spec has more dimensions**
Severity: Minor
Heuristic: Hick's Law (decision time increases with options)
Observed: Spec lists cuts: Ads/Organic, Gender, Age, Location -- that is 4 cuts.
Within each cut, further sub-dimensions exist (Gender: M/F/Other; Age: buckets;
Location: state/city). The cut selector as described is manageable at 4.
Problem: If sub-cut drilling is surfaced at the same level as the primary cut
selector, the selector grows beyond 4 items and decision time increases.
Recommendation (P1): Primary cut selector = 4 chips (Total / Gender / Age /
Location). The Ads/Organic split is always visible as the bar fill, not a separate
cut chip -- it is never a cut filter, it is always a visual encoding. Once a cut
is selected (e.g., Gender), the table rows become sub-groups (Male / Female / Other)
via the existing GroupedList pattern. No second-level filter UI needed.

**Issue 4 -- Download Center: spec is ambiguous on placement**
Severity: Minor
Heuristic: IA / progressive disclosure
Observed: "Download Center everywhere" in the spec suggests per-report download
buttons AND a consolidated Download Center surface.
Problem: If Download Center is a top-level nav item in AdAnalytics AND every report
also has a download button, the download path is duplicated and users are confused
about which to use.
Recommendation (P1): Per-report download = a [Download] button in the report header
(single CSV/Excel export of the current table + cut). The consolidated Download
Center = a separate AdAnalytics sub-nav entry for scheduled/bulk exports and saved
report packages. Two distinct use cases, two distinct entry points. The per-report
button handles 90% of sessions; the Download Center handles power-user batch exports.

**Issue 5 -- AI opportunity: projected lift is a model output, not a measured fact**
Severity: Major
Heuristic: Mark doubt, not AI
Observed: Spec says "quantify the gap...with a projected lift." The projected lift
(e.g., "+Rs 4.2L GMV") is a model output with genuine uncertainty.
Problem: If projected lift renders as a plain number at the same visual weight as
measured SOV data, the brand manager cannot distinguish fact from projection. This
is the most consequential number on the opportunity card -- it is the budget
justification. Misrepresenting its uncertainty directly affects spend decisions.
Recommendation (P0): Projected lift MUST render with `--projected` token treatment
(#b08cf0, dashed underline) + confidence % inline + "Why this number?" tappable
tooltip. Measured SOV gaps render in `--measured` (#9db0c6) without special treatment.
The visual distinction is the honesty mechanism -- not a disclaimer at the bottom.

---

## 8. The single design decision to lock before build

**Lock the `<FunnelBar>` component before any AdAnalytics module is scaffolded.**

This is the one new visual primitive in AdAnalytics. It will appear on the Home
(three-stage funnel spine), in the time-series second fold (sparkline variant), and
potentially in the Simulate surface if brand-level what-if scenarios are added.

If it is not canonicalized before the first surface, the Home will have one bar
implementation, any future time-series will have another, and the Simulate integration
will have a third. The `<ReliabilityBar>` precedent from v2 proves this discipline
works.

The lock requires:
1. A `<FunnelBar>` component accepting: `organicCount: number`, `adsCount: number`,
   `totalAwareness: number` (denominator for normalization), `leaderAvg: number`,
   `competitorAvg: number`, `isModelled?: boolean` (for the hatched fill).
2. Organic fill: `--surface-3` (#1a2436) -- neutral dark, "this is baseline."
3. Ads fill: `--accent` (#4f8cff) -- brand blue, "this is paid spend."
4. Leader benchmark line: absolute-positioned 2px div, `--auto` (#2bd07a) color.
5. Competitor benchmark line: absolute-positioned 2px div, `--text-mute` (#647488).
6. Modelled fill: CSS `repeating-linear-gradient` hatching using `--surface-3` and
   `--line` (#212c3f) -- no new token needed, existing surface tokens produce the
   hatched effect.
7. The `isModelled` prop triggers the hatched fill + a "~" prefix on the count.

This component, built once and reused, is the entire AdAnalytics visual language.
Every other surface in AdAnalytics is existing Helm: GroupedList, EvidenceDrawer,
the report template (a table + cut selector chips + a Download button).

The `<FunnelBar>` plus the `[BRAND]` badge in the View-as trigger plus the data-
completeness chip in the context bar -- these three are the only net-new design
elements in AdAnalytics. Everything else is reuse.

---

### UX Designer verdict: CONDITIONAL PASS

AdAnalytics is architecturally sound as a design extension of Helm. The funnel spine
+ benchmark overlays answer the primary brand question (where to spend next) in one
screen without a chart library or new component type. The 10+ reports are de-cluttered
by a single report template -- one component with data-driven columns, not 10 bespoke
pages. The Brand persona switch is legible in the existing top-bar dropdown with a
`[BRAND]` badge and entity-scoped nav hiding. The AI opportunity surfacing reuses the
EvidenceDrawer exactly, with a "Review in Campaign Manager" handoff that preserves
the review-first doctrine for brand decisions.

Three P0 blockers must be resolved before any build starts. Five P1 issues must be
resolved before the first module ships to a demo-ready state.

---

## P0/P1 contributions

**P0-1 [Brand nav scoping: hide seller modules when Brand entity is active]**
When the Brand/Advertiser entity is selected in the View-as dropdown, the left nav
renders ONLY brand-relevant surfaces (Today, Decisions, Ask, Simulate, AdAnalytics,
Campaign Manager, Audiences, Brandstore, Wallet). The 31 seller module groups are
hidden. Switching to a Seller view restores the full nav. This must be implemented
as an entity-type condition on the nav render, not a new nav component. Build before
the first AdAnalytics page is scaffolded -- the brand user's landing experience
depends on it.

**P0-2 [Lock FunnelBar component before any AdAnalytics module is scaffolded]**
The `<FunnelBar>` is the only new visual primitive. Props: `organicCount`,
`adsCount`, `totalAwareness` (normalization denominator), `leaderAvg`, `competitorAvg`,
`isModelled`. Fills: `--surface-3` (organic), `--accent` (ads). Benchmark lines:
`--auto` (leader), `--text-mute` (competitor). Modelled state: CSS hatching
(`repeating-linear-gradient`, existing surface tokens). One canonical component.
Build before the Home, before any report, before any time-series fold.

**P0-3 [Projected lift must render with --projected treatment + confidence -- not plain]**
Every AI-generated lift figure (e.g., "+Rs 4.2L GMV") is a model output. It MUST
render with `--projected` token (#b08cf0), dashed underline, inline confidence %,
and "Why this number?" tappable tooltip opening the evidence. Measured SOV gaps
render plain in `--measured`. The visual distinction is the honesty mechanism. If
the builder renders projected lift as a plain number in `--text` (#e7eef8) at the
same weight as measured facts, the brand manager cannot distinguish budget
justification from observed data. This is a doctrine violation, not a style
preference.

**P1-1 [Data-completeness chip: always visible in context bar, never dismissable]**
The on-platform vs external advertiser data availability chip must appear in the
sticky context bar on every AdAnalytics page (Home + every report). It renders as:
`[full-funnel - on platform]` in `--auto-bg`/`--auto` or `[awareness + consideration
only]` in `--review-bg`/`--review`. Not a modal, not a tooltip, not a one-time
banner. Ambient, persistent, honest.

**P1-2 [Purchase stage for external advertisers: hatched fill + honest empty state]**
When `isModelled: true`, the FunnelBar renders a CSS hatched fill with a "~" prefix
on the count. Purchase-stage-only reports (Sales, Complementary Purchase, Top Seller)
render a structured empty state: label + one-line explanation + CTA to onboarding.
No grey table, no spinner. Design the empty state before the reports are built so
the builder does not improvise a placeholder.

**P1-3 [Report cut selector: 4 chips max; Ads/Organic is always a bar encoding, not a cut]**
The cut selector on every report page = 4 chips: Total / Gender / Age / Location.
Ads/Organic split is always encoded in the bar fill, never a cut chip. Sub-cut
drilling (e.g., Gender -> Male/Female/Other) uses GroupedList row grouping, not a
second filter row. Specify this before any report component is built.

**P1-4 [Download Center: two distinct entry points -- per-report button vs consolidated]**
Per-report download = one [Download] button in the report header (current-table
CSV export). Consolidated Download Center = a separate AdAnalytics sub-nav entry
for batch/scheduled exports. Both are needed; they serve different use cases. Do not
collapse them into one or duplicate them everywhere.

**P1-5 [Brand View-as dropdown: add BRAND ENTITY section + [B] row icon]**
The existing View-as dropdown gains a BRAND ENTITY section (below Persona, above
Seller). Brand entity rows use `[B]` as the icon prefix (plain letter, `--text-dim`
style, no new icon library). The "switch to seller v" affordance appears at the
bottom of the dropdown ONLY when the brand has an associated 1P seller. Implement
before the Brand persona is exercised in any demo flow.
