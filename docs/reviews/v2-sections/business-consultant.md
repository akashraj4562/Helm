# Business Consultant Review -- Helm v2 Delta

**Reviewer:** Business Consultant (Product Staff)
**Review date:** 2026-06-23
**Spec reviewed:** `docs/SPEC-V2-DELTA.md` (v2 DELTA only; v1 not re-reviewed)
**PRD status going in:** In Review (Gate-2)
**Lens:** Economic + market realism, monetization credibility, positioning, portfolio story

---

## Scope of this review

This review covers five questions charged by the owner:
1. The 0%-commission / MaaS monetization model -- credibility and internal coherence
2. 1P / 3P / MaaS positioning tradeoff for a portfolio demo
3. Promise integrity / Reliable ATP as the genuine v2 wedge
4. Seller-success thesis (SHI, segmentation, §12 A-F) -- growth wedge or feature-sprawl
5. Where v2 over-claims or would not survive a knowledgeable operator's scrutiny

---

## 1. The 0%-commission / MaaS monetization model

### The real-world precedent

Meesho demonstrated from 2022 onward that 0% seller commission is a viable go-to-market stance for a large Indian marketplace, monetizing instead through: (a) advertising fees paid by sellers for promoted listings and search placement; (b) logistics margin -- aggregating volume to negotiate carrier rates below market, capturing the spread; (c) float on payment settlement cycles; and (d) premium seller services. By FY2024 Meesho reported Rs 7,615 crore revenue from operations with 33% YoY growth on this model (source: upGrowth, https://upgrowth.in/meeshos-bharat-playbook-how-zero-commission-and-a-%E2%82%B9300-price-point-built-indias-third-largest-e-commerce-platform/).

The zero-commission model is therefore not hypothetical -- it is a proven structural choice at scale in the Indian market. The question is whether the Helm v2 framing of *how* commission-zero is compensated holds together.

### How the landed-margin engine behaves at 0 commission

The landed-margin formula as specified:

    Net = Selling Price
          - Commission [set to 0%]
          - Collection fee
          - Fixed fee
          - Shipping (dim-wt x zone)
          - GST on fees
          - TCS/TDS
          - Returns risk
          - Ads spend
          - Storage
          - Working-capital cost

At commission = 0, the engine does not break -- it simply surfaces the full weight of the other deductions more visibly. This is actually a stronger portfolio argument: the landed-margin engine proves its worth *more* at zero commission because it prevents sellers from mistaking "no commission" for "free platform." The seller still pays collection fees, fixed fees, shipping, and (critically) working-capital cost. The engine makes all of that visible in one number. Knowledgeable operators will read this correctly.

**One coherence risk:** In v1 (already built), the landed-margin engine uses "illustrative Indian-marketplace defaults" for commission rates. If the demo seeds a standard 3P seller at, say, 8% commission by default, and then a MaaS tenant at 0%, the contrast is visible and communicates the model correctly. But if the seeding is ambiguous -- showing the engine running on a seller where commission happens to be 0 but no monetization lines are seeded -- the engine will show a falsely clean P&L that an operator will immediately flag. The seed data must show: (i) a 0%-commission tenant with explicit Ads spend + account-management-fee lines; (ii) a comparison 3P seller at standard commission. Without that contrast, the model looks like a cost-suppression trick rather than a monetization design.

### Value-added monetization lines -- credibility assessment

| Monetization line | Real-world grounding | Helm surface | Credibility |
|---|---|---|---|
| Ads spend (promoted listings, search placement) | Meesho, Amazon, Flipkart all proven at scale | M13 Ads agent + Ads Optimization program (§12E) | High -- already in v1; v2 sharpens it |
| Account management / KAM fees | Amazon selling plans, Flipkart Platinum tier KAM | M18 Support/KAM, Console | Medium -- Helm shows KAM as a platform service; monetization of KAM is implicit, not explicit in the spec |
| Logistics margin | Meesho-Valmo model; aggregated carrier arbitrage | M23 NDR/RTO, 3PL selection (v2 item #11) | Medium-High -- 3PL selection in v2 provides the surface to demonstrate this |
| Seller SaaS tools (Selection Agent, Playground, Re-engagement) | Unicommerce charges custom SaaS fees on 10,300+ warehouses; Vinculum enterprise pricing | §12 A, B, C | High concept; not explicitly framed as paid tiers in the spec |
| Float / settlement timing | Standard fintech margin | M11 Payments + M28 Wallet/Financing | Credible but passive -- not a demo-able differentiator |

**P0 finding:** The spec does not name which of the §12 tools are *paid* vs included. This is the gap that breaks the monetization story in a demo. A knowledgeable operator's first question is: "if you're not taking commission, which line item is the margin?" The seed and the Console should show a MaaS tenant P&L line with explicit monetization rows. Ads spend alone is not sufficient -- Meesho needed ~Rs 7,600 Cr of revenue to justify the model, and that was mostly logistics margin. For a demo at SMB scale, the tool-subscription and account-management fees are the credible lines.

---

## 2. 1P / 3P / MaaS positioning -- strengthen or dilute?

### The tradeoff

| Option | Gain | Cost | Portfolio signal |
|---|---|---|---|
| 3P only (simplest) | One seller type, clean demo, no complexity | Misses Akash's First-Mile edge (which is about promise integrity across channels, including 1P-style inventory ownership) | Undersells the supply-chain depth |
| 1P + 3P | Shows the inventory-truth problem at its hardest (1P: physical stock; 3P: multi-source ATP) | Needs clear seeding to show both types meaningfully | Strong -- maps directly to Flipkart's dual-model reality |
| + MaaS tenant | Shows platform-layer thinking; monetization model lives here; demonstrates Helm as infrastructure not just portal | Adds a third persona and tenant-aware policy layer; risk of overcomplexity in a demo | Very strong *if* the MaaS tenant has one clear differentiation vs the native sellers |

**Recommendation:** Keep all three. The differentiation is additive, not dilutive, *provided* the demo routing is clean. The MaaS tenant is where the 0%-commission model lives most naturally -- a hypothetical grocery vertical marketplace runs on Helm infrastructure with white-label branding and zero commission to their sellers, monetizing through logistics and promoted placement. That is a story an interviewer at a marketplace-adjacent company (Meesho, Dunzo, Swiggy Instamart, Amazon) will immediately recognize.

The risk is demo confusion, not conceptual weakness. Fix: in the persona switcher, label the MaaS tenant with one-line context ("Kirana Bazaar -- a Tier-2 grocery marketplace running on Helm MaaS, 0% commission model"). One line is enough.

**Spectrum analysis:**

    Ideal pole: full tenant isolation, separate data lakes, tenant-specific ML models, white-label app shell
    -- Not needed for a portfolio demo.

    Minimum viable pole: one seed tenant with a different brand name + one policy override (commission=0)
    -- Technically this is all the demo needs.

    Sweet spot: seed MaaS tenant with brand + 0%-commission config + one tenant-specific policy variant
    + one Ads spend line in their P&L + Console tenant health view
    -- This communicates platform thinking at minimal build cost.

---

## 3. Promise integrity / Reliable ATP as the v2 core wedge

### Is the pain real?

Yes -- and it is underserved at exactly the seller-tool layer. The evidence:

- Overselling due to inventory sync delays accounts for 35-45% of all seller-initiated cancellations (source: nventory.io, https://nventory.io/blog/cancelled-order-costs-ecommerce-math). Brands with real-time sync report oversell rates below 0.1% vs 2-5% for manual/semi-automated sellers.
- A seller managing Rs 5-20 lakh/month GMV can lose Rs 15,000-65,000 per day during a suspension triggered by account-health breaches (source: Global Ecommerce Solutions, https://www.globalecommercesolutions.com/blog/gecs-account-reinstatement-services). Suspension recovery after an account-health-triggered deactivation typically takes 4-8 weeks to recover lost search position.
- Flipkart's tier system (Bronze/Silver/Gold/Platinum) makes cancellation rate a direct input to seller capability (promotional access, KAM support, shipping rate) -- the cost of a cancellation cascades beyond the immediate order.

The standard seller portal (Flipkart Seller Hub, Amazon Seller Central) shows raw stock. It does not show Reliable ATP. It does not show phantom (raw - reliable). It does not price a cancellation at its LTV-loaded true cost. This is the gap.

### Akash's edge and the named wedge

Akash's background is First-Mile logistics at Flipkart -- the point in the supply chain where an order transitions from "confirmed" to "physically picked, packed, manifested, and handed to logistics." First Mile is exactly where phantom inventory becomes a real-operations problem: a seller who listed stock they cannot actually dispatch creates a First-Mile failure (no manifest, pickup failure, cancellation), which the marketplace logs as an account-health event. A seller who serially fails First-Mile handover loses tier, loses badge, loses Buy-Box position.

**Named wedge: First-Mile Promise Integrity.**

The wedge is not "better inventory management" (Unicommerce, Vinculum, Increff already do that). The wedge is: *the promise made at listing time must survive through First-Mile handover* -- and that requires knowing Reliable ATP (not raw stock), pricing the cost of a broken promise (not just the lost margin), and building the First-Mile integrity chain (serialized flyer, L/B/H verification, scan events) that proves whether the promise was kept or broken at each handover point.

This is the JTBD:

    When I am a seller who sells across multiple channels and 3PL/FBF sources,
    I want to know -- before I accept an order -- whether I can actually fulfill it,
    so I can protect my account health and the customer trust it represents.

No existing seller portal solves this. Unicommerce solves multi-channel inventory sync, but it does not: (a) model Reliable ATP from first principles; (b) price the LTV-loaded cancellation cost; (c) trace promise integrity through the First-Mile handover chain. Helm's v2 does all three.

The wedge survives scrutiny from a Flipkart operator, an Amazon seller tools PM, and a logistics-SaaS investor. It is grounded in Akash's direct work and in a documented market gap.

---

## 4. The seller-success thesis -- growth wedge or feature-sprawl?

### The target cohort and the market reality

The spec targets medium/low-revenue, new/established, moderate/low-engagement sellers. India's e-retail seller base has tripled over the past five years (source: IBEF, https://www.ibef.org/industry/ecommerce); the bulk of that growth is in Tier 2+ sellers who are under-served by the current portal tools. This cohort is real and large.

The risk of §12 is not that the cohort is wrong -- it is that A through F span four different JTBD frames (selection discovery / simulation / re-engagement / trust / ads / analytics), which is too broad for a coherent portfolio demonstration. An interviewer who sees all six will ask: what is the core growth loop?

### Ranking the six §12 items

| Item | JTBD clarity | Akash's edge | Demo-ability | Business model fit | Verdict |
|---|---|---|---|---|---|
| A. Selection & Assortment Opportunity + Selection Agent | High -- "what should I sell" is a constant seller pain | Medium -- selection intelligence is adjacent to First-Mile PM work | Very high -- one-click listing creation from whitespace signal is a standout demo moment | Direct monetization via paid Selection Agent feature or premium plan | **P0 -- must be strong** |
| F. Segmentation + SHI + Seller P&L | High -- segmentation is foundational to Console; SHI is a platform-health metric; Seller P&L rolls up from the landed-margin engine | High -- ArisInfra working-capital/MIS PM experience directly maps to Seller P&L and SHI construction | High -- Seller P&L in the Owner persona is a natural capstone that synthesizes all prior work | Indirect (health-driven retention); supports KAM monetization | **P0 -- must be strong** |
| B. Seller Playground (recommendation-mixing sim, goal-seek) | High -- "what combination of changes gets me to X?" is a real seller question | Medium -- simulation work is present in v1 Simulate | High -- goal-seek + combined impact is a differentiating demo moment vs standard A/B simulators | Indirect (engagement-driven; conversion to paid tools) | **P1 -- important but derivable from v1 Simulate** |
| E. Ads-optimizer refinements (listing-vs-campaign taxonomy, health scale, social proof) | Medium -- ads optimization is already in M13 | Low -- Akash's primary edge is logistics/working-capital, not ads | Medium -- campaign health scale is visual but not unique | Direct (ads spend is the primary monetization line for the 0%-commission model) | **P1 -- sharpen the diagnosis taxonomy; drop social proof as a demo risk** |
| C. Seller Re-engagement (drop-off capture, cross-device resume, agent completes stalled tasks) | Medium -- re-engagement is a real retention lever but sellers do not articulate it as a top pain | Low -- no direct Akash edge | Medium -- cross-device resume is a usability feature, not a strategic differentiator | Indirect (operational efficiency for the platform, not a seller-facing revenue driver) | **P2 -- build lighter; do not demo as a primary feature** |
| D. Trust & Quality Provenance (provenance record, warranty automation, Absolute-Quality metric) | Low for the demo audience -- interesting but speculative at the portfolio stage | Low | Low -- RFID and blockchain are flagged as "production concerns" in the spec itself | Indirect and long-cycle | **P2 -- build as a stub; do not invest demo time** |

### The growth wedge

The strongest growth wedge is the combination of:
- **Selection Agent (A):** closes the awareness gap ("I don't know what to sell next")
- **Seller P&L + SHI (F):** closes the economics visibility gap ("I don't know if I'm profitable")

These two together create a feedback loop: Selection Agent adds new SKUs -> Seller P&L tracks whether they contribute -> SHI tracks whether the seller is growing safely -> platform monetizes via Selection Agent premium + KAM retention. This is a coherent, defensible growth loop.

The Playground (B) is the right bridge between the two: it lets a seller model the impact of a selection + pricing + ads combination before committing. Keep it as a sharpened version of the existing Simulate surface -- not a net-new module.

---

## 5. Over-claims and scrutiny risks

The following items in v2 would draw challenge from a knowledgeable marketplace operator:

### Risk 1 -- Reliable ATP formula as presented (MEDIUM-HIGH)

The spec's formula:

    Reliable_ATP = Raw_ATP
                   - QC_hold
                   - Damaged_blocked
                   - Reserved
                   - Raw_ATP x feed_age_risk(source)
                   - Raw_ATP x (1 - fulfilment_rate(source))
                   - Scarcity_reserve

`feed_age_risk(source)` and `fulfilment_rate(source)` are the load-bearing variables -- but neither is defined in the spec. A skeptical operator will ask: how are these calibrated? If `feed_age_risk` is a hard-coded illustrative number (e.g., 5% for a 3PL source with a 4-hour feed lag), it will survive demo scrutiny if labelled as such. If it claims to be dynamically learned, the operator will ask for the training data and the calibration methodology. The spec should explicitly label these as illustrative configurable defaults, not ML-derived production values, for the portfolio context.

### Risk 2 -- "Self-correcting source reliability" (MEDIUM)

Auto-downgrading a fulfilment source below a confidence threshold over a rolling window is a strong concept -- but the spec does not define the threshold, the window length, or the restore condition. Without these, the feature is a label on a decision rather than a mechanism. For the demo, it needs: one seeded source that is in auto-downgraded state with visible reason ("FC-Mumbai: fulfilment rate 61% over 14-day window, below 80% threshold -- auto-downgraded"); and one in recovery. The mechanism can be illustrative; the numbers must be specific.

### Risk 3 -- "LTV-loaded true cost" of a cancellation (LOW-MEDIUM)

The spec prices a cancellation at "lost contribution + CS handling + apology + repeat-rate/LTV erosion." An operator will accept this framing but will probe the LTV erosion component: what is the assumed LTV, and what is the repeat-rate decay assumption? For the demo, this needs one visible, defensible number with a methodology note (e.g., "based on illustrative 18-month LTV of Rs 3,200 for a repeat buyer with 2.1 orders/year; cancellation is modelled to reduce repeat probability by 23% -- illustrative"). A black-box number will not survive.

### Risk 4 -- MaaS monetization without explicit revenue lines (HIGH -- P0)

Covered in Section 1. The 0%-commission MaaS model is credible by reference to Meesho, but the demo seed must show *where the money comes from* in a visible Console P&L for the tenant. Without it, a sophisticated interviewer will ask "but how does this marketplace make money?" and the answer will be scattered across modules rather than visible in one place.

### Risk 5 -- §12D Trust & Quality Provenance with RFID and "blockchain" (HIGH)

The spec itself flags RFID and blockchain as "production concerns." For the portfolio, these should be labelled "Design direction -- production would require RFID hardware integration and an append-only audit log" and left as stubs. Claiming them as working demo features invites a hardware/infrastructure scrutiny that the portfolio is not designed to withstand. The *concept* -- immutable provenance per order, warranty automation, Absolute Quality metric -- is sound and differentiating. The implementation path just needs honest labelling.

### Risk 6 -- Seller Re-engagement as "agent completes stalled tasks" (MEDIUM)

The claim that an agent can complete or pre-stage a stalled listing task is ambitious. In a demo context, this requires seeding a seller with an incomplete listing and showing the agent pre-populating missing fields with sourced data (dims from photo, category from title, etc.). This is achievable within the existing Studio/Vision surface. What does not survive scrutiny: the claim that the agent "resumes from the exact point cross-device" unless the UX actually tracks and restores workflow state. If this is a design direction rather than a built feature, label it as such.

---

## Tradeoff tables

### Tradeoff 1 -- Depth of §12 vs. demo coherence

| | Option A: all six §12 items at medium depth | Option B: A + F strong, B sharpened, C+D+E light |
|---|---|---|
| Gain | Maximum surface coverage | Single coherent growth narrative |
| Cost | Demo sprawl; interviewer cannot identify the core loop | Items C, D, E are present but not primary |
| Recommended | **Option B** | |
| Key assumption | Interviewer is sophisticated enough to recognize that depth beats breadth in a portfolio demo | |

### Tradeoff 2 -- 0%-commission demo specificity

| | Option A: mention 0%-commission in doctrine text | Option B: seed one MaaS tenant with explicit Ads + tool revenue lines in Console |
|---|---|---|
| Gain | Low build cost | Model is demonstrable and survives scrutiny |
| Cost | Zero demo evidence | Requires seeding 2-3 additional revenue lines in the MaaS tenant P&L |
| Recommended | **Option B** | |
| Key assumption | Console's tenant P&L view is already partially built (v1) and the seed can be extended | |

### Tradeoff 3 -- Reliable ATP formula precision vs. demo realism

| | Option A: formula with hard-coded illustrative coefficients, explicitly labelled | Option B: formula presented as if dynamically ML-calibrated |
|---|---|---|
| Gain | Honest; survives scrutiny; maps to Akash's "move with imperfect inputs, make uncertainty visible" mental model | Sounds more sophisticated |
| Cost | Some sophistication signal is lost | Any operator will ask for the training data and calibration log; demo collapses |
| Recommended | **Option A** | |
| Key assumption | The portfolio story is about PM reasoning, not about having a production ML system | |

---

## The portfolio story

v2 adds three layers to v1's execution-layer thesis:

**Line 1 -- The core:** Helm is an AI-native seller portal that converts the seller from the integration layer into the approver -- the execution layer for running an e-commerce business.

**Line 2 -- The v2 wedge:** v2 adds the promise-integrity engine: Reliable ATP (not raw stock), LTV-loaded cancellation cost, and First-Mile integrity from order to handover -- so the seller knows *before accepting an order* whether they can keep the promise, and *after dispatch* whether they kept it.

**Line 3 -- The platform layer:** v2 extends to 1P/3P/MaaS -- the same decision engine runs for a Flipkart-style 3P seller, a 1P brand, or a Tier-2 specialty marketplace (0% commission, monetized via ads and tools) -- showing platform-layer thinking, not portal-level product thinking.

**Line 4 -- The growth layer:** On top of sustenance, v2 adds Selection Intelligence and Seller P&L -- closing the two gaps that keep medium/low-revenue sellers from growing: they do not know what to sell next, and they do not know if the business is profitable.

**The Akash synthesis (2 lines):**
*First-Mile promise integrity + ArisInfra working-capital economics = a seller operating layer that knows the true cost of every promise, prevents the failures that compound into account health loss, and tells the seller whether the business is building toward or away from profitability.*
*This is the product a PM who has managed First-Mile fulfilment risk and B2B working-capital MIS builds -- not the product built by a PM who has only managed dashboards.*

---

## Strongest 2-3 §12 items for the portfolio

**1. Selection & Assortment Opportunity + Selection Agent (§12A):** This is the most demonstrable growth feature in §12. The one-click listing creation from whitespace signal fuses demand data, selection saturation, and the existing Studio/listing pipeline into a single "I told it what to do and it did it" moment. It also answers the most common interviewer question about growth tools: "how do you help a seller who is stuck?"

**2. Seller P&L + Seller Happiness Index + Segmentation (§12F):** This item carries the most weight for Akash specifically. The Seller P&L rolls directly from the landed-margin engine (the v1 spine) into a complete P&L statement -- revenue, contribution margin, EBIT, PAT, per-order unit economics. This is the ArisInfra working-capital MIS moment: the same PM who built decision-grade economics visibility for a B2B infrastructure firm is now building it for an e-commerce seller. SHI as a platform-health composite ties seller happiness to platform retention -- it is the right metric for the "seller success" thesis.

**3. Seller Playground (§12B):** Kept because it bridges discovery to decision -- a seller who finds a whitespace opportunity via Selection Agent can immediately model the impact in the Playground before committing. It is not a separate feature; it is the activation mechanism for §12A. For the demo, it should be presented as an extension of the existing Simulate surface, not as a net-new module.

---

## Items to keep lighter

**§12C (Seller Re-engagement):** Build as a drop-off capture dashboard in the Console with one resume-from-checkpoint flow. Do not invest in cross-device state sync or "agent completes task" unless the UX can demonstrate it cleanly.

**§12D (Trust & Quality Provenance):** Build as a concept stub -- provenance record exists as the append-only ledger already in v1; warranty automation and Absolute Quality metric are design directions. Label as "production direction -- requires hardware integration." Do not demo as a built feature.

**§12E (Ads refinements):** The diagnosis taxonomy (listing-level vs campaign-level) is a genuine improvement to M13 and should be sharpened. Social proof is a risk: it implies external data the demo does not have, and it reads as feature-stuffing. Drop social proof; keep the campaign-health scale.

---

### Business Consultant verdict: v2 is economically credible and portfolio-coherent with two P0 fixes; the promise-integrity wedge is the genuine differentiator and is underserved in the market; the growth layer needs focus surgery before build

The 0%-commission model is credible by precedent (Meesho) and coherent with the landed-margin engine, but it must be demonstrated -- not stated. The promise-integrity wedge is real, felt, and grounded in Akash's direct Flipkart First-Mile experience. The §12 growth layer contains the right ideas but risks demo sprawl: A + F + sharpened B is the right configuration; C + D + E should be stubs. The MaaS framing strengthens, not dilutes, the portfolio story if the tenant is seeded with one clearly visible monetization contrast.

---

## P0/P1 contributions

### P0 -- Must resolve before build

**P0-1 -- MaaS tenant seed must show explicit monetization lines in Console P&L.**
The 0%-commission model is stated in the spec but not demonstrated in the seed. The Console for the MaaS tenant must show at minimum: Ads revenue line, tool/account-management fee line, logistics margin (if 3PL is in scope for this tenant), and commission = Rs 0. Without this, the monetization story collapses under any interrogation. Affects V2-C build chunk.

**P0-2 -- Reliable ATP formula coefficients must be explicitly labelled as illustrative configurable defaults.**
`feed_age_risk(source)` and `fulfilment_rate(source)` are undefined. Before build, each source type in the seed (FBF, self-ship, 3PL, multi-channel feed) must have a named default value with a methodology note ("illustrative: calibrated by source type, not real-time ML"). This prevents the demo from claiming ML-derived precision it does not have, and aligns with the "measured vs projected" doctrine already in the spec. Affects V2-A build chunk.

**P0-3 -- The growth layer must be scoped to A + F + sharpened B before build begins on §12.**
Building all six §12 items at medium depth will produce a demo that cannot be walked in a 20-minute session. Owner must confirm the reduced scope (A strong, F strong, B as Simulate extension, C minimal, D stub, E sharpen M13 only) before V2-E build chunk begins. This is a prioritization gate, not a spec defect.

### P1 -- Resolve before build, do not block V2-A

**P1-1 -- LTV-loaded cancellation cost needs one visible, named methodology note in the seed.**
The cancellation true-cost calculation must surface a single illustrative number (e.g., "Rs 1,847 true cost: Rs 340 lost margin + Rs 180 CS handling + Rs 1,327 LTV erosion at 23% repeat-rate decay on Rs 3,200 illustrative LTV") with "illustrative methodology" tag. This follows the "deterministic numbers, never ranges; confidence as %" doctrine already in the spec.

**P1-2 -- MaaS persona switcher needs one-line tenant context.**
The persona switcher for the MaaS tenant should show: tenant name + one-line description ("Kirana Bazaar -- Tier-2 grocery marketplace on Helm MaaS, 0% commission model"). Without this, the demo audience cannot distinguish a MaaS tenant from a regular seller account.

**P1-3 -- §12D Trust & Quality Provenance -- add "production direction" label throughout.**
RFID and blockchain are flagged by the spec itself as production concerns. The build should implement these as visual concept elements (provenance timeline, warranty trigger event, Absolute Quality score) with an explicit "production would require X" note in the Architecture surface. Do not build functional RFID scanning or a literal distributed ledger.

**P1-4 -- Self-correcting source reliability -- specify threshold, window, and restore condition before build.**
V2-A chunk includes this feature. Before implementation, the spec must define: downgrade threshold (e.g., fulfilment rate below 80%), rolling window (e.g., 14 days), and restore condition (e.g., fulfilment rate above 85% for 3 consecutive days). Without these, the feature is unimplementable as a deterministic mechanism.

---

## Sources (cited; unsourced items labelled as illustrative in text)

- Meesho 0%-commission model and FY2024 revenue: [upGrowth -- Meesho's Bharat Playbook](https://upgrowth.in/meeshos-bharat-playbook-how-zero-commission-and-a-%E2%82%B9300-price-point-built-indias-third-largest-e-commerce-platform/)
- Meesho business model detail: [Lapaas -- Meesho Business Model](https://litmus.lapaas.com/learn/meesho-business-model)
- Oversell rates and inventory sync impact: [nventory.io -- Cancelled Order Costs](https://nventory.io/blog/cancelled-order-costs-ecommerce-math)
- Seller suspension cost and recovery timelines: [Global Ecommerce Solutions -- Account Reinstatement](https://www.globalecommercesolutions.com/blog/gecs-account-reinstatement-services)
- Flipkart commission rates and tier system 2026: [SW Cybernetics -- Flipkart Commission Rates 2026](https://swcybernetics.in/blog/flipkart-commission-rates-seller-fees-2026)
- Unicommerce scale and SaaS positioning: [Unicommerce](https://unicommerce.com/)
- India e-retail market growth and seller ecosystem: [IBEF -- India Ecommerce](https://www.ibef.org/industry/ecommerce)
- Amazon India 0% referral fee for sub-Rs 300 / sub-Rs 1000 products 2026: [GrowthJockey -- Amazon vs Flipkart 2026](https://www.growthjockey.com/blogs/amazon-vs-flipkart-for-sellers)
