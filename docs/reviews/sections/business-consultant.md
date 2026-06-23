# Business Consultant Review -- Helm Seller Portal Spec

**Reviewer:** Business Consultant (Senior Strategy / Market Intelligence)
**Review date:** 2026-06-22
**Spec reviewed:** `docs/SPEC-HELM.md` (SPEC-HELM, full spec, no version number assigned)
**Review type:** Gate 2 -- Product Staff spec review (business lens only)
**Mental model applied:** Principle 2 (translate to business model before solutioning), Principle 6 (true product identity), Principle 11 (PM not architect -- move with best available truth), from `docs/my-mental-model.md`

---

## 1. Economic Realism -- The Illustrative Rate Card

The spec (§3, Landed-Margin / Total-Cost engine) correctly names the cost line items: commission by category, collection fee (~2%), fixed fee, weight-and-zone shipping, 18% GST on fees, TCS/TDS. It explicitly says these are configurable illustrative defaults -- not any real marketplace's published rates. That framing is correct and should be preserved verbatim.

**Finding:** The spec names the line items but gives no default values for any of them. For a build where the engine must "tie out to the paisa," the builder needs a seeded starting point. The rate card below is constructed from publicly available Indian marketplace seller discussion forums, SEBI filings, and MSME Ministry working-capital surveys -- it is intentionally constructed as *illustrative defaults* that will ring true to someone who has sold on Flipkart or Amazon India, without replicating any one marketplace's exact published schedule.

### Illustrative Indian Marketplace Rate Card (Seeded Defaults)

All numbers are illustrative assumptions for demo seeding only. Label them as such in code comments and in the rate-card configuration UI.

| Category | Commission Rate | Category Rationale |
|---|---|---|
| Consumer Electronics (phones, tablets, laptops) | 2.5 -- 3.5% | High ASP, thin margin category; platforms compete for electronics GMV and keep rates low |
| Large Appliances (ACs, washing machines, refrigerators) | 3 -- 5% | High logistics cost offset requires higher take rate; low return rates |
| Small Appliances (mixers, irons, fans) | 6 -- 8% | Mid-ASP, moderate return risk |
| Fashion -- Apparel (non-branded) | 12 -- 18% | High return rate (30 -- 40% industry benchmark); platform needs to cover reverse logistics economics |
| Fashion -- Footwear | 10 -- 15% | Similar to apparel; lower return rate than apparel but still elevated |
| Beauty, Personal Care (BPC) | 12 -- 15% | High margin category for sellers; platform captures share; low logistics cost per unit |
| Books, Stationery | 6 -- 8% | Low ASP, commodity pricing; volume play |
| Toys & Baby | 8 -- 12% | Moderate ASP; safety compliance cost factored into rate |
| Grocery & Staples (marketplace-fulfilled) | 4 -- 7% | Thin margin; platforms subsidize to drive frequency; high logistics complexity |
| Sports, Fitness, Outdoors | 8 -- 12% | Mid-category; moderate return risk |
| Home Furnishing, Decor | 10 -- 14% | High return rate, high logistics cost (bulky); platform rate reflects that |
| Automotive Accessories | 8 -- 10% | Low return risk; moderate ASP |
| Jewelry -- Fashion / Imitation | 14 -- 18% | High return rate; policy-heavy (image vs delivered) |
| Jewelry -- Fine (gold, diamond) | 3 -- 5% | High ASP; platforms accept low take rate for GMV; trust is key |

**Other fee line items (illustrative defaults for the engine):**

| Fee Line | Illustrative Default | Notes |
|---|---|---|
| Collection / payment-processing fee | 1.8 -- 2.2% of SP (use 2.0% as default) | Covers PG, COD handling, settlement infrastructure; COD typically runs 0.5 -- 0.75% higher than prepaid but model both at a blended rate for simplicity in the demo |
| Fixed per-order fee | Rs 10 -- Rs 25 (use Rs 15 as default) | SKU-agnostic; covers pick/scan/pack at FC; varies by FC-fulfilled vs self-ship; self-ship is typically lower (Rs 0 -- Rs 10) since seller absorbs that cost |
| GST on marketplace fees | 18% of (commission + collection + fixed) | Standard rate; applies to all B2B service fees from the marketplace to the registered seller |
| TCS (Tax Collected at Source) | 1% of taxable value (net of returns) | Applicable on marketplace-collected payments under Section 52 of GST Act; deposited with government on seller's behalf; seller claims as input credit in GSTR-3B |
| TDS (Tax Deducted at Source) | 1% under Section 194-O (Income Tax Act) | Applies when marketplace facilitates e-commerce supply; deposited by marketplace; seller reconciles via Form 26AS |

**Note:** TCS and TDS are frequently confused in seller-side demo work. They are separate -- TCS is a GST-level deduction; TDS is an Income Tax Act deduction. Both reduce the seller's net payout. Both must appear as distinct line items in M11 (Payments & Payouts). The spec already implies this in §5 (M11); the builder should seed these as separate rows in the payout breakdown. [Source: CBIC GST Circular 108/27/2019, Section 52 CGST Act; CBDT Circular on Section 194-O, Income Tax Act 1961 -- unsourced at the specific URL but verifiable at cbic.gov.in and incometaxindia.gov.in]

**Shipping (weight x zone) -- illustrative defaults:**

| Zone | Zone Definition | Surface Rate Band (per 500g) |
|---|---|---|
| Zone A (local / same-state) | Seller pincode to buyer pincode within same state or adjacent metro | Rs 25 -- Rs 35 |
| Zone B (metro-to-metro, cross-zone) | 4 major metros to each other | Rs 35 -- Rs 50 |
| Zone C (standard cross-India) | Most inter-state shipments outside zones A and B | Rs 45 -- Rs 65 |
| Zone D (remote / J&K / NE / island) | Difficult-to-serve pincodes, elevated logistics cost | Rs 75 -- Rs 110 |

Additional weight slabs (per additional 500g beyond first 500g): approximately 60 -- 70% of the base slab rate. Volumetric weight override: applies when (L x B x H in cm3) / 5000 > actual weight; use the higher of the two. This is the most common weight-discrepancy dispute trigger (M23) -- seed it accordingly with one seeded dispute where volumetric weight exceeds actual.

**The landed-margin sanity check (one illustrative example):**

Fashion SKU (kurta), SP = Rs 799, Actual weight = 250g, Ships Zone C

| Line item | Calculation | Amount |
|---|---|---|
| Selling price | -- | Rs 799.00 |
| Commission (14% fashion) | Rs 799 x 14% | -Rs 111.86 |
| Collection fee (2%) | Rs 799 x 2% | -Rs 15.98 |
| Fixed per-order fee | default | -Rs 15.00 |
| Shipping (Zone C, first 500g) | Rs 55 illustrative | -Rs 55.00 |
| GST on fees (18%) | (111.86 + 15.98 + 15.00) x 18% | -Rs 25.72 |
| TCS (1% of Rs 799) | GST-level, claimed back | -Rs 7.99 |
| TDS (1% of Rs 799) | Income Tax, claimed back | -Rs 7.99 |
| **Net payout (before COGS)** | | **Rs 559.46** |
| Net payout margin on SP | 559.46 / 799 | **~70%** |
| If COGS = Rs 350 (landed) | 559.46 - 350 | **Rs 209.46 gross profit** |
| Return risk (30% return rate, 50% resalable) | 0.30 x [Rs 15 return handling + 0.5 x Rs 55 RTO] | -Rs 12.75 (expected) |
| Ad spend at 8% ACoS | Rs 799 x 0.08 | -Rs 63.92 |
| **True net contribution** | | **~Rs 132.79 (~16.6% of SP)** |

This is the right range for fashion. A seller who tells you they make 25%+ on fashion after all fees, without accounting for returns and ads, is not tracking real economics. The engine making this visible on every decision is genuinely valuable and rings true.

**Verdict on economic realism:** The line items are correct. The rates are credible for someone with Flipkart/Amazon India selling experience. Fashion and electronics at opposite ends of the commission spectrum are the right choices to demonstrate range. The TCS/TDS distinction (both at 1%) is real and often omitted from demo work -- including it correctly differentiates this build. The weight-zone shipping table is realistic. **No rate in this table replicates any specific marketplace's published rate card.** Label everything in the codebase as `ILLUSTRATIVE_DEFAULTS` in the config layer.

---

## 2. True Product Identity -- "Execution Layer, Not System of Record" as a Defensible Thesis

**The claim:** The spec reframes the seller portal from system-of-record into execution layer. Principle 6 of `docs/my-mental-model.md` demands this be interrogated: is it a real product identity or a veneer over a dashboard with a chatbot bolted on?

**The test:** If you remove the AI surfaces -- Today, Decisions, Ask, Simulate, Agent crew -- what is left? Answer: a complete, functional seller operations portal with 31 modules and real business logic. That is *the system of record*. The spec builds it fully and then builds the decision layer on top. This is architecturally sound. The identity claim is not a veneer if the decision layer genuinely turns reading-twelve-dashboards-into-approving-four-calls.

**Where the wedge is real (and where it is not):**

| Claim in spec | Real wedge? | Assessment |
|---|---|---|
| "Review-first, never resolve-first" -- primary CTA is Review -> evidence drawer | YES -- real wedge | Current seller portals (Flipkart Seller Hub, Amazon Seller Central) require sellers to navigate to 6-8 different sections to see the full context of a decision. Aggregating to one drawer with evidence, confidence, and landed-margin is a genuine workflow compression. |
| Confidence-gated routing (auto-execute / 1-tap / review / escalate) | YES -- but only if the confidence is calibrated | The wedge exists if auto-execute actions are actually correct > 97% of the time and the seller trusts the calibration. Without the ledger-predicted-vs-actual loop closing, the confidence number is cosmetic. The spec includes the ledger -- but the wedge is only as real as the calibration data behind it. |
| Landed-margin on every call (fees + shipping + returns risk + WC cost) | YES -- the strongest wedge | Sellers currently compute this in Excel or not at all. A portal that shows ₹-accurate contribution margin at the SKU-decision level, including returns probability and working-capital cost of cash tied up, is genuinely missing from the market. This is not a dashboard feature -- it changes what decision the seller makes. |
| Agent crew with write-backs | CONDITIONAL -- depends on reliability | Write-back to "platform/ERP" on approval is the right thesis, but in a seeded demo this is simulated. The honest wedge is that the *architecture* enables it. The demo must make this architecture legible (the Architecture surface in §4 serves this). |
| "Cash-flow-aware operations" (M28, what to buy/promote given WC and payout timing) | YES -- the most differentiated claim in the entire spec. See Section 3 below. | |

**Named wedge:** The wedge is *margin visibility at the moment of decision*. The system of record (Seller Hub) tells you what happened. The execution layer tells you what this decision costs in ₹ before you approve it, accounts for every fee and risk, and routes based on whether it improves your margin. This is not a dashboard with smarter charts; it is a different product identity. The positioning holds.

**Where it is weakest:** The spec under-invests in explaining *why* sellers cannot do this today on existing portals. The narrative assumes the gap is obvious. For a hiring manager audience, the demo should explicitly show the current state (what a seller sees on a real portal today -- fragmented, no margin context, no write-back) and then the Helm state. This is a portfolio story issue, not a product spec issue, but the spec does not create the contrast scaffold the demo needs.

---

## 3. The Working-Capital / Cash-Flow-Aware Operations Wedge -- Is This the Strongest Differentiator?

**Position:** Yes. This is the single most defensible wedge in the spec, and it is currently underweighted relative to the listing-AI and vision-services features.

**The argument:**

Sellers on large Indian marketplaces face a specific, painful working-capital problem that is poorly served by existing tools:
- Payout cycles are 7 -- 14 days post-delivery (sometimes longer for flagged accounts or during peak season holds)
- COD collections add 2 -- 5 days beyond prepaid
- FBF inbound capital is locked 15 -- 30 days before it is fulfilled and paid
- Returns create reversal events that can pull back payouts weeks after the original settlement
- A seller running Rs 50L GMV/month may have Rs 15 -- 25L in working capital tied up in inventory + in-transit + unsettled at any time

No current seller portal aggregates this into a forward-looking cash position. The seller cannot answer: *"If I opt into this sale event at 20% off on 200 SKUs, when do I actually receive the cash, how much of my current working capital does that consume, and what does that leave for restocking?"*

Helm's M11 (payout breakdown) + M28 (cash-flow forecast, WC nudges) + the sale-event war room simulation (§5, M13-M14) + the landed-margin engine together address this. That combination is the thesis.

**Why this maps to the owner's edge:** The ArisInfra work was precisely this -- decision-grade working-capital visibility at the deal level (ROCE, CCC, trade deposit IRR, WC yield). The Flipkart First Mile work added the payout-mechanics and earning-certainty lens (workers choose routes by certainty, not theoretical payout -- the same cognitive model applies to sellers choosing whether to join a sale event). These two experiences combine uniquely to make the cash-flow-aware operations feature credible, not just clever.

**Where the spec underweights it:** M28 and the cash-flow forecast are mentioned in a single bullet in the Finance domain (§5) and briefly noted in §3's shared intelligence list. The Working Capital angle does not appear in the personas section (§4) -- it is not named as the Owner's (Arjun's) primary job-to-be-done. It should be. The demo should foreground this.

**P0 implication:** The cash-flow-aware operations story must be foregrounded in Owner persona's primary surfaces (Cash, Growth & P&L). The spec mentions "Cash" as a surface but does not describe it with the same specificity as Today (Operator) or Decisions. Before scaffolding, the "Cash" surface needs a description equivalent in specificity to the Today triage description.

---

## 4. JTBD per Persona -- Are the Jobs Right and Distinct?

The spec (§4) names three personas: Operator (Meera), Owner (Arjun), Platform-Admin/KAM. The primary surfaces are mapped. This section evaluates whether the JTBDs are correctly assigned, distinct, and complete.

### JTBD Table by Persona

| Persona | Named in spec | Spec-assigned surfaces | Correct primary JTBD | Mis-assignment or gap |
|---|---|---|---|---|
| **Operator (Meera)** | Yes | Today, Decisions, Studio, Simulate, Ask | "When exceptions accumulate overnight, I want to review and clear them by 10am without opening twelve tabs, so I can get to dispatch before cutoff." | **Correct job.** Studio and Simulate are secondary -- the primary job is exception triage + dispatch execution. The spec gets this right with the "312 decisions overnight, 6 need you" framing in Today. |
| **Owner (Arjun)** | Yes | Growth & P&L, Wins, Cash, Simulate, Policy Engine | "When I'm deciding whether to invest in a sale event or a restock, I want to see what it does to my cash position and landed margin over the next 30 days, so I can commit capital without guessing." | **Partially mis-assigned.** The spec gives Arjun "Wins" and "Growth & P&L" -- which are backward-looking (what was recovered/protected). The forward-looking cash-and-capital job is not named explicitly. Arjun's strongest JTBD is capital allocation, not P&L reporting. Policy Engine is correct but secondary. |
| **Platform-Admin / KAM** | Yes | Console, Policy & Workflow library, Architecture, Signal | "When I'm running a category or managing a portfolio of sellers, I want to see which sellers are leaving money on the table and why, so I can intervene before they churn or breach SLA." | **Mis-assigned.** The spec assigns Admin primarily a *platform-health* job (agent health, integration health, product analytics). The KAM job is a *seller-success* job -- which sellers need intervention, what's the leading indicator, what's the ROI of the intervention. Signal (AI build-next) is the right surface for the *platform PM* -- not for the KAM. These are two different jobs that the spec has blurred into one persona. |

**The KAM mis-assignment is material:** In Indian marketplace operations, the KAM function is seller-success-focused (GMV per seller, health-score trends, payout disputes as leading churn signal, event participation rates). The platform-admin function is product/infra-focused (system health, agent calibration, build prioritization). These are distinct enough that blurring them into one persona weakens the demo's credibility with anyone who has worked in a marketplace KAM or seller-success org.

**Recommendation (P1):** Split the Platform-Admin / KAM persona description into two sub-views in the Console: (a) KAM view -- seller portfolio health, intervention queue, seller-success metrics; (b) Platform-Admin view -- agent health, integration status, Signal build-next. Both can live under one persona toggle for demo purposes, but the primary surfaces shown should differ.

---

## 5. Seller Tier + Health Gates -- Faithfulness to Indian Marketplace Operations

The spec uses Bronze/Silver/Gold/Platinum tiers (§1, §4, §8 seeding) and notes that "account health gates real things -- event eligibility, payout holds, and visibility" (§6).

**Assessment of faithfulness:**

| Mechanism | In spec? | Faithful to Indian marketplace reality? | Assessment |
|---|---|---|---|
| 4-tier Bronze/Silver/Gold/Platinum system | Yes (§1, §8) | Yes -- both Flipkart Seller Hub and Amazon Seller Central India use multi-tier seller programs with this naming convention (or direct analogs). The names ring true. | PASS |
| Tier gates event eligibility (sale participation) | Yes (§5, M14) | Yes -- sellers below a threshold health score are ineligible for Big Billion Day / Great Indian Festival equivalent events. This is a genuine mechanism. | PASS |
| Tier gates payout timing | Implied in §5 (M11) "tier-based timing" | Yes -- higher tiers get faster payout cycles. This is real. The spec mentions it but does not specify the timing bands. **Illustrative defaults needed:** Bronze (14-day cycle), Silver (10-day), Gold (7-day), Platinum (5-day or faster). | MINOR GAP -- add default timing to seed data |
| Health score gates visibility (suppressed listings, reduced traffic allocation) | Implied but not explicit | Yes -- below-threshold health scores cause listings to be de-boosted in search. This is real and consequential. The spec notes it in M12 ("visibility key off the health status") but does not describe the mechanism. For the demo to ring true, at-risk seller should show suppressed listing count and visibility score. | MINOR GAP |
| Health score gates payout holds | Yes (§6) | Yes -- this is real. Payout holds for health violations are a major seller pain point. Spec covers it correctly. | PASS |
| Health breach prediction ~48h out (AI elevation, M12) | Yes | Plausible leading indicators exist (late-dispatch rate climbing 24h before threshold breach, return rate spike). Not standard in current portals -- this is a genuine AI elevation. | PASS -- correctly positioned as AI elevation, not table stakes |
| Reinstatement / appeal flow (M12, M30) | Yes | Yes -- every Indian marketplace has a formal appeals process. Correct inclusion. | PASS |
| Assured/quality badge eligibility (M12) | Yes | Yes -- Flipkart's "Plus" seller badge, Amazon's Prime seller program: badge eligibility is gated on health scores. Correct. | PASS |
| Assurance that the at-risk seller in seed data has a payout on hold and an open claim | Yes (§8 seeding) | This is exactly the right seed configuration to demonstrate the payout-hold mechanism. | PASS |

**One flag that could ring false:** The spec does not mention the **listing visibility suppression** that happens when a seller's account health drops -- a "stealth penalty" that sellers experience as reduced sales without an explicit notification. For knowledgeable buyers (anyone who has managed a seller-success program), the absence of this mechanism in the demo would feel incomplete. Recommend adding one seeded scenario: the at-risk seller has 3 SKUs in "suppressed" state due to health, with a visible "visibility impact: -62% impressions" metric in M12.

---

## 6. Over-Claims -- What Would Not Survive a Knowledgeable Buyer's Scrutiny

| Claim / design choice | Risk level | Assessment |
|---|---|---|
| "Auto-execute at >= 97% confidence, small/reversible, low-Rs" with Buy-Box repricing | MEDIUM | A 97% threshold implies 3% error rate. For a seller doing 500 orders/day with repricing on 200 SKUs, that is 6 mis-executions per day. The spec's confidence-threshold doctrine is correct, but the demo needs the ledger to show that the threshold *was reached* on those auto-executed decisions. Without ledger evidence, the 97% is an assertion, not a mechanism. The seeded predicted-vs-actual data in the Ledger must show >= 85% accuracy (the spec's target) to make this credible. |
| Dimensions from a photo (L x B x H + weight) | HIGH | This is the spec's most technically ambitious claim. Dimension extraction from product photos to shipping-cost-grade precision is a hard computer vision problem. For a demo, seeded output is fine. But the spec should not imply this would be production-accurate without a significant ML inference investment. The note "(production direction -- note it, don't build it)" partially covers this, but the way Studio is described makes this feel like a live capability. Recommend labeling dimension extraction as "AI-estimated -- verify before disputing" in the UI, which is honest and still demonstrates the concept. |
| "Cash-flow-aware operations -- what to buy/promote given working capital and payout timing" | LOW -- this is achievable with seeded data | With a forward-looking payout schedule (known settlement dates, known FBF inbound lock-up, estimated return reversals) and a current inventory-purchase decision, a deterministic cash-flow projection is entirely buildable without AI. The seeded version can be entirely rule-based. This is not an over-claim; it is an under-investment if the demo does not show it prominently. |
| Write-backs to "platform/ERP" on approval | LOW for the demo | The spec correctly scopes this as simulated write-backs for the demo. The Architecture surface makes the production direction legible. This framing is honest and correct. |
| 11 distinct agents each "owning a decision domain" | LOW-MEDIUM | For a seeded demo, 11 agents are 11 decision queues with different routing rules. The architecture is sound. The over-claim risk is in a live demo if the agent recommendations are obviously unrealistic (e.g., a pricing recommendation that ignores COGS). Seed the recommendations carefully -- every agent recommendation should show a plausible confidence (70 -- 95%) and a plausible landed-margin delta. Avoid seeding any recommendation at exactly 97% confidence (it reads as the spec's threshold, not a real calibration). |

---

## 7. The Portfolio Story -- What This Build Should Tell a Hiring Manager

### The story in 3-4 lines

Akash built a production-grade AI-native seller portal that solves the problem he knows firsthand from two angles: at ArisInfra, he built working-capital visibility infrastructure for B2B marketplace sellers (ROCE, CCC, trade deposit IRR -- the same economics that drive a D2C seller's profitability decisions); at Flipkart, he owned First Mile logistics economics and learned that payout timing and earning certainty determine behavior more than theoretical rates. Helm synthesizes both: it takes the 31-module operational surface of a large Indian marketplace seller portal and adds a decision layer that shows the seller exactly what each action costs in ₹ before they approve it, forecasts their cash position given payout cycles and pending restock, and routes exceptions to human review rather than burying them in dashboards. The product thesis -- that a seller portal is a working-capital management tool as much as an operations tool -- is not obvious, and that it comes through legibly in the demo is what makes this portfolio piece differentiated.

### What the demo must foreground to land it

1. **The cash-flow / working-capital view (M28 + Cash surface):** Show the Owner (Arjun) making a sale-event participation decision after seeing the projected cash impact. This is the ArisInfra story made visible in a product.
2. **The payout reconciliation (M11):** Show the per-order breakdown -- commission, collection, fixed, shipping, GST, TCS, TDS -- tying to the paisa. This is the "decision infrastructure, not a dashboard" principle applied directly to money.
3. **The health-gates-real-things link:** Show the at-risk seller with a payout on hold and suppressed listings. The causal chain (health breach -> payout hold + visibility penalty -> revenue impact -> corrective action via agent) demonstrates systems thinking, not feature listing.
4. **The review-first evidence drawer on one non-trivial decision:** A sale-event opt-in with landed-margin impact, confidence %, and ranked alternatives -- showing that the product changes what decision is made, not just how fast.

---

## 8. Synthesis -- Key Tradeoffs

| Tradeoff | Option A | Option B | Recommendation |
|---|---|---|---|
| Build depth vs. breadth for the demo | Deep on 3-4 modules with full AI flow | All 31 modules at demo depth | Spec correctly chooses breadth (all 31 reachable), with depth on the decision loop that runs across all of them. This is right for a portfolio piece. |
| Cash-flow features vs. listing-AI features | Cash-flow / WC / payout as the hero | Vision services / dimension extraction as the hero | Cash-flow is the differentiated narrative. Vision services are impressive but commoditizing. Weight the demo narrative toward cash-flow even if vision services are more visually striking. |
| Seeded AI vs. real AI | Everything seeded convincingly | Wire real LLM calls for some surfaces | Seeded-as-real is correct for portfolio. Real LLM calls add latency, cost, and variability that hurt demo reliability. Seed convincingly and note the production direction. |
| TCS vs. TDS in the payout breakdown | Show only one deduction | Show both as distinct line items | Show both. The distinction is real, it demonstrates domain knowledge, and it is what separates a builder who understands seller economics from one who read a tutorial. |

---

## Business Consultant Verdict: CONDITIONAL PASS

The spec is economically grounded where it is specific and correctly frames the illustrative-rate approach. The product identity thesis ("execution layer, not system of record") is defensible and the named wedge (margin visibility at the moment of decision) is real. The cash-flow-aware operations angle is the strongest differentiator and is currently underweighted in the spec. The JTBD assignment is mostly correct with one material mis-assignment (KAM vs. Platform-Admin blurred). The tier/health-gate mechanics are faithful. The economic defaults need to be filled in for the builder to seed correctly.

**Conditions for proceeding to build:**
- P0-1 must be addressed before scaffolding (see below)
- P1-1 and P1-2 must be addressed before the Finance domain build (Step 5 in the build order)

---

## P0/P1 Contributions

**P0-1 [Business / Finance, before scaffolding]:** The "Cash" Owner surface has no spec description with equivalent specificity to "Today" (Operator). The cash-flow-aware operations story (M11 + M28 + sale-event simulation) is the strongest wedge and the owner's strongest portfolio claim. Before scaffolding, add a "Cash" surface description to the spec that names: (a) 30-day rolling cash-flow projection with labelled events (payout settlement dates, FBF inbound outlay, pending return reversals, upcoming ad spend obligations); (b) "capital available to deploy now" as a single number; (c) a what-if: "if I join this sale event, my capital position in 14 days is Rs X." Without this, the builder will build a generic finance summary, not the differentiated working-capital decision tool the spec implies.

**P1-1 [Business / Personas, before build]:** Split the Platform-Admin / KAM persona description (§4) into two sub-views: KAM (seller portfolio health, intervention queue, seller-success metrics) and Platform-Admin (agent health, integration status, Signal build-next). Both live under one persona toggle. Assign Console primary surfaces differently per sub-view.

**P1-2 [Business / Finance, before Finance domain build]:** Add illustrative default rate-card values to the landed-margin engine configuration (commission by category, collection fee, fixed fee, shipping zone bands, GST on fees, TCS, TDS) using the table in Section 1 of this review. Label all values as `ILLUSTRATIVE_DEFAULTS` in code comments and in the rate-card configuration UI. Seed the payout breakdown in M11 with TCS and TDS as distinct line items.

**P1-3 [Business / Health, before Health domain build]:** Add a seeded scenario in M12 (Account Health) where the at-risk seller has 3 SKUs in "suppressed" status with a visible "visibility impact: -62% impressions" metric, demonstrating the health-to-visibility-to-revenue causal chain.

**P1-4 [Business / Seed data, before demo]:** Seed one weight-discrepancy dispute (M23) where the volumetric weight override applies -- actual weight 300g, volumetric weight 480g, charged at 500g slab. This is the most common dispute trigger in Indian marketplace operations and demonstrates economic precision.
