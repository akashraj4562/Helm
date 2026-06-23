# PM Review - AdAnalytics

**Reviewer:** Head of Product (Product Staff)
**Review date:** 2026-06-23
**Feature:** SPEC-ADANALYTICS.md - AdAnalytics (Brand Performance Intelligence) + Brand/Advertiser persona
**Gate:** 2 - PRD review before scaffolding

---

## 1. Persona model fit - does a 4th "View as" fit cleanly?

The existing "View as" switcher (SPEC-HELM.md section 5) already spans three conceptually distinct principal types: Operator (runs the ops), Owner (runs the P&L), Platform-Admin (runs the platform). The sellers and MaaS tenants hang off those. The extension to a **Brand/Advertiser** view is a structurally different principal: a brand is not a seller account, it is an entity that spans many seller accounts and whose claim on the platform is its consumer-facing identity, not its fulfilment capability.

**Assessment: it fits, but it must be declared cleanly as a different axis, not squeezed into the current model.**

The spec correctly identifies the primary surfaces for a brand persona (AdAnalytics, Campaign Manager, Audiences, Brandstore, Wallet/Billing, Simulate, Ask). These map to existing modules (M13, M26, M27, M28) being re-scoped from seller-account level to brand-aggregate level. That reuse is the right call - it avoids a parallel surface hierarchy and positions AdAnalytics as a lens, not a new product.

**The strain point:** the spec notes "a brand that also sells 1P can switch between its seller and brand views." This is non-trivial. The current switcher operates on seller identity + tenant context. A brand switching to its seller view means one principal operating two different identity models in one session. This is not a P0 blocker for a demo (seeded separation is sufficient) but it is a P1 architectural note: the persona model needs an explicit declaration that Brand is a *marketplace-principal type* distinct from a seller-entity, not just another View-as option. The SPEC-HELM.md section 5 should be updated to reflect this before the brand-persona surfaces are built. Cite: mental model section 6 (true identity before feature), mental model section 9 (foundational capability before additive feature).

**Verdict on fit:** Fits with a P1 clarification. The brand-is-not-a-seller boundary must be stated in the spec, not just implied.

---

## 2. Product identity - "a report card to calibrate performance across the marketplace, not just its ads" (principle 6)

This is the right identity claim and it is the most important product-positioning decision in the spec.

The conventional framing for retail-media analytics is an ads performance dashboard: ROAS, ACoS, impressions, clicks. That is a tactical tool for a media buyer. AdAnalytics as specified goes one level up: it asks "where in the consumer decision journey is this brand leaking, and is the leak paid or organic?" That is a strategic tool for a brand P&L owner. The difference matters for portfolio positioning (Akash's Flipkart background is directly on the demand side of this problem) and for the demo's talk-track.

The spec earns this identity claim through three elements that hold together:
- The full-funnel spine (Awareness -> Consideration -> Purchase) giving a single integrated view, not three separate reports
- The competitive benchmarking (Leaders/Competitors by ASP cohort + GMV rank) giving relative context, not just absolute numbers
- The AI elevation that synthesises 150+ data points into one prioritised gap with a "where to spend next" recommendation

All three must be present for the identity claim to hold. If only the funnel spine is built, it becomes a reporting dashboard. If only benchmarking is built without AI synthesis, it becomes a competitive tracker. The combination is what makes it a calibration instrument. This is a build-sequencing note: do not stub any of the three.

---

## 3. On-platform vs external-advertiser distinction (principle 11 - expose unknowns)

The spec handles this honestly and correctly: "on-platform brands -> full funnel visible; external/general advertisers (awareness + consideration visible, purchase partial/modelled). Do not render a complete funnel where the data does not exist."

This is the right call. The seeding instruction reinforces it: "one on-platform brand (full funnel) + one external advertiser (awareness/consideration only)." The distinction must be rendered visibly in the UI - not just a footnote, but a clear labelling of the purchase stage as "not available - this brand's transactions are off-platform" or equivalent. Suppressing that difference would violate the Helm doctrine of "measured vs projected" and "no fake precision."

One gap the spec does not address: what happens to the AI elevation for an external advertiser? The recommendation layer (section E) is specified in full-funnel terms ("translate each gap into a concrete next step - awareness campaign, product-page content fix, a keyword"). For an external advertiser, "product-page content fix" and "conversion funnel" recommendations are not actionable - the product page and purchase conversion exist off-platform. The AI layer needs an explicit scope rule: for external advertisers, recommendations are restricted to awareness + consideration interventions. This is P1 - not a blocker for scaffolding, but it must be resolved before the AI elevation surface is built.

---

## 4. Metric taxonomy depth-tiering - hero-deep vs evidence-surface

The spec lists 10+ reports with dimensional cuts (Competitors vs Leaders, Ads vs Organic, Gender, Age, Location). For a demo, attempting to make every report hero-deep is the wrong call - it distributes attention across too many surfaces and dilutes the "where to spend next" moment. The right split:

**Hero-deep (fully built, with AI synthesis, seeded with a live recommendation flowing through the decision loop):**
- **Funnel spine** (section A) - the one view that shows Awareness/Consideration/Purchase with organic vs paid split. This is the entry point every brand stakeholder will land on first.
- **Search Term Report** (section C, Consideration) - this is the single most operationally actionable report in the taxonomy. A brand manager can immediately see which competitor keywords they are losing organic SOV on and what the bid gap is. It also directly feeds the hero flow (a keyword recommendation that launches a campaign via Campaign Manager). Make this fully interactive with the seeded data.
- **Alternate Purchase Report** (section C, Consideration) - highest informational surprise for a demo audience. "Here are the three brands your audience went to after viewing your product" is a concrete, emotionally resonant insight that no brand can currently get from their own seller dashboard.
- **Competitive benchmarking** (section B) - the 3-ASP-cohort + GMV-rank construct is analytically rigorous and visually strong. Make the Leader/Competitor cohort comparison render as a chart, not just a table.

**Evidence-surface (present, seeded, readable, but not hero-deep for the demo):**
- Discovery SOV, Brand Recall (section C, Awareness) - important for completeness, not the primary action surface
- SOV in PPV, SOV engaged-PPV (section C, Consideration) - useful signal, secondary to Search Term and Alternate Purchase
- Sales Report, Complementary Purchase Report, Top Seller Report (section C, Purchase) - present in the seeded data, but these are closer to reporting than intelligence for the demo
- Conversion Funnel PPV -> ATC - evidence of a gap, but the decision on what to do about it flows through the AI layer, not directly

**Build order implication:** scaffold the full taxonomy (all reports navigable, seeded data present) but invest the AI elevation and review-drawer depth only in the four hero-deep reports. The other reports should render correctly but do not need AI-generated recommendations in v1.

---

## 5. The AdAnalytics hero flow - named

**"The Gap-to-Campaign loop"**

The spec describes this in sections A, C, and E but does not name it or define it as a single end-to-end journey. Here it is:

1. Brand lands on AdAnalytics home. The funnel spine shows Consideration SOV trailing Leaders by 9 points. The organic vs paid split shows the gap is paid - the brand is under-investing in sponsored search relative to its cohort.
2. Brand clicks into the Search Term Report. The AI layer has already identified the top 3 generic keywords where the brand's Ads SOV is below the leader average, quantified the gap (e.g., "diaper rash cream: your Ads SOV = 6%, leaders avg = 18%"), and projected a lift (e.g., "+Rs 4.2L GMV/month at 85% confidence" tagged as projected).
3. The recommendation rides the decision loop: it surfaces in the review-first drawer with a Confidence %, a projected ROI, and a landed-margin-aware spend estimate. The brand reviews it.
4. On approval, the recommendation executes by launching a campaign via Campaign Manager (M13) with the recommended keyword and bid. A ledger entry is created (predicted lift, date, campaign ID).
5. The outcome records against the ledger in subsequent sessions.

This is the moment that validates the entire AdAnalytics product identity: the insight-to-execution loop closes inside Helm, not in a spreadsheet or a separate tool. It also directly demonstrates the decision loop doctrine (review-first, confidence-gated, ledger) on the brand side, mirroring what the seller-side hero flows demonstrate.

**Seeding requirement:** the spec's section F correctly specifies "at least one recommendation flowing through the review-first drawer and launching a campaign." That is the minimum. The hero flow above is the specific sequence to seed - not just any recommendation, but the Consideration-gap -> Search Term Report -> keyword recommendation -> Campaign Manager launch path.

---

## 6. Portfolio value assessment

This strengthens Akash's portfolio in three specific ways:

First, it completes the marketplace intelligence stack. v1 + v2 demonstrate Helm as a seller execution layer. AdAnalytics demonstrates the demand-side view of the same platform - how the marketplace's first-party data becomes a brand intelligence asset. This is the retail media thesis (Amazon DSP, Flipkart Ads Intelligence, Walmart Connect) applied as a product spec. Akash's Flipkart background makes him a credible author of this problem.

Second, the competitive benchmarking construct (ASP-cohort + GMV-rank + Leader/Competitor cohort averaging) is the kind of analytically precise mechanism that distinguishes a strong spec from a vague requirements document. It shows product thinking, not just product listing.

Third, the on-platform vs external-advertiser distinction (section 14 of the spec as framed in principle 11) shows intellectual honesty about data limitations - which is increasingly a differentiating signal in PM interviews where candidates often over-promise AI capabilities.

---

## 7. One flag on the spec as written

Section C defines the Search Term Report with columns: "Keyword, Volume, Organic SOV, Ads SOV, Ads CTR, Ads CPC, top-ranked organic/PLA product, top-clicked organic/PLA product." This is the most information-dense report in the taxonomy. For a demo, the seeded data must tell a story across at least 8-10 keywords (a mix of generic, own-brand, competitor) with visible contrast between the brand's SOV and the leader cohort's SOV. A 3-row seed will not surface the insight. This is a seeding depth note, not a spec flaw.

---

### PM verdict: CONDITIONAL PASS

The spec earns a Conditional Pass on product identity, funnel architecture, and competitive benchmarking design. Three conditions must be resolved before scaffolding begins (P0) and two before the AI elevation surface is built (P1).

---

## P0/P1 contributions

### P0 - resolve before scaffolding

**P0-1 - Brand persona type declaration missing from SPEC-HELM.md section 5.**
The spec introduces a Brand/Advertiser persona but does not update the foundational persona model in SPEC-HELM.md section 5 to declare Brand as a marketplace-principal type distinct from a seller entity. The current "View as" model is seller/operator/admin. Brand spans many sellers and holds a different identity claim. Without this declaration, the switcher implementation will make an implicit architectural assumption that may be wrong. Fix: add a paragraph to SPEC-HELM.md section 5 defining Brand as a distinct principal type, its relationship to seller accounts (a brand may have 0 or N seller accounts beneath it), and the session-switching contract for a brand-that-also-sells-1P.

**P0-2 - Hero flow not named or sequenced in the spec.**
Section E describes AI elevation in general terms but does not name or sequence the single end-to-end flow that must work on demo day. Without a named hero flow, the seeding spec (section F) risks being under-seeded for the most important moment (the Gap-to-Campaign loop described above). Fix: add a paragraph to section E naming the hero flow as "Consideration-gap -> Search Term Report -> keyword recommendation -> Campaign Manager launch -> ledger entry" and confirming that section F's seeding instructions are calibrated to make this flow demonstrable in one session with realistic numbers.

**P0-3 - AI elevation scope for external advertisers undefined.**
Section E specifies the AI elevation in full-funnel terms without carving out external advertisers. For a brand whose purchase data is off-platform, recommendations about product-page content, conversion funnel optimization, and purchase-stage gaps are not actionable and violate the "no fake precision" doctrine. Fix: add a scope rule to section E: for external advertisers, AI recommendations are restricted to awareness and consideration interventions only; purchase-stage gap recommendations are suppressed or replaced with a "purchase data not available - this brand transacts off-platform" note.

### P1 - resolve before AI elevation surface is built

**P1-1 - Depth-tiering not specified.**
The spec lists 10+ reports at the same apparent priority level. Without explicit depth-tiering, the builder may distribute effort evenly and produce a surface-level implementation of every report instead of a hero-deep implementation of the four most important ones. Recommended fix: annotate the spec with hero-deep / evidence-surface labels per the tiering in section 4 of this review. Specifically mark: Funnel spine, Search Term Report, Alternate Purchase Report, and Competitive benchmarking as hero-deep.

**P1-2 - Search Term Report seeding depth.**
The seeded data for the Search Term Report must cover at least 8-10 keywords with a visible SOV gap between the brand and its leader cohort to surface the "where to spend next" insight. The current seeding instruction ("populate every report with demographic/geographic/age cuts") does not specify minimum keyword count or the SOV story the seed should tell. Recommended fix: add a seeding note to section F specifying 8-10 keywords for the chosen brand's Search Term Report, with 3-4 generic keywords showing clear Ads SOV gap vs leader cohort average.
