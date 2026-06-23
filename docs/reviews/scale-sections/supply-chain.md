# Supply Chain Specialist — Gate-2 Review: SCALE

**Date:** 2026-06-23
**Reviewer:** Supply Chain Specialist (Product Staff)
**Subject:** SPEC-SCALE.md — Smart Courier Allocation Engine
**Verdict:** CONDITIONAL PASS

---

## Verdict and Rationale

The SCALE spec is directionally correct and structurally honest about what it is (a deterministic, registry-driven engine, not a live ML system). The decision doctrine is faithfully extended. However, the courier scoring formula and the landed-cost objective function have material gaps relative to how Indian 3PLs actually behave and how courier selection is actually made in the Indian e-commerce context. These are not polish items — they are model validity problems that will produce wrong routing calls in realistic scenarios. They must be resolved before build.

---

## 1. Courier Scoring Formula — What Is Missing

The spec defines:

```
Courier_Score = Weighted_Avg(onTime, 1−rto, codSuccess, skuFit, 1−ndr, 1−damage, zonePerf)
```

This captures the outcome variables (what happened after the courier tried) but is structurally missing the **input variables** (what the courier can actually do in a given lane). These are not the same thing, and conflating them is the primary flaw in the scoring model.

**Missing input factors — each materially affects India-specific routing:**

**First-mile pickup reliability.** On-time delivery and on-time pickup are independent failure modes. Delhivery and Ecom Express both have well-documented pickup SLA variances in tier-2 and tier-3 pincodes — a courier can have an 85% on-time delivery rate and a 62% pickup-within-SLA rate on the same lane. The spec's `onTime` is ambiguous: is it pickup-on-time, in-transit-on-time, or delivery-on-time? A seller's SLA clock starts at pickup, not at delivery. This distinction must be explicit in the `CourierScorecard` schema and used differently in `slaBreachRisk`.

**Weight-slab and volumetric pricing accuracy.** The spec notes `pricingSlabs (volumetric)` in the courier registry, but the landed-cost formula `freight(slab, zone)` hides a structurally important problem: Indian 3PLs (Delhivery, Ecom Express, XpressBees) bill on the higher of dead weight and volumetric weight, and slab breaks are non-linear. A 500g item at 32cm×22cm×18cm (volumetric ~3.2 kg on the standard 5000 divisor) will cost 4–5x what the dead-weight slab suggests. For fashion, electronics accessories, and home goods — the bulk of Indian marketplace volume — volumetric weight inflation routinely adds ₹40–80 per shipment vs. the dead-weight rate. If `freight(slab, zone)` uses dead weight, the cheapest-courier comparison will be systematically wrong.

**Pincode serviceability and OFD attempt count.** Not all couriers service all pincodes, and among those that do, OFD (Out-for-Delivery) attempt count caps vary: Bluedart typically makes 3 attempts, Shadowfax 2, some regional couriers 1. This is a structural RTO driver the spec does not expose. `AddressRisk` is mentioned in the data model but only as risky-pincode and fraud-blacklist — it must also encode per-courier attempt-count policy per pincode-tier, because the same address-quality risk produces a different RTO outcome depending on which courier is assigned.

**COD remittance lag.** The `true_RTO_cost` formula extends `cancellationTrueCost` and notes "COD cash-blockage." This is the right instinct, but the cash-blockage window is courier-specific: Bluedart remits COD collected funds in T+2 to T+3 business days; Ecom Express has historically run T+5 to T+7; some regional couriers run T+10 to T+15. For a seller doing ₹10L/month in COD revenue across high-lag couriers, the working capital cost at a 12% annual rate is ₹6,000–12,000/month — not noise. The `true_RTO_cost` formula needs a `codRemittanceLagDays` parameter per courier, not a single COD cash-blockage constant.

**Return-to-origin (RTO) economics asymmetry.** The spec uses `P(RTO)·true_RTO_cost` correctly in direction but the `true_RTO_cost` for COD RTO is not just "forward freight + return freight + opportunity cost." It is: forward freight + reverse freight + COD amount blocked during transit (typically 2–4 days for returns) + re-packaging cost (₹20–50) + re-listing delay. For a ₹600 fashion item with a 22% COD-RTO rate on tier-3 lanes (a realistic Shadowfax number for apparel), the true RTO cost is approximately ₹180–220 per RTO event — not the ₹90–110 that forward-plus-return freight alone would suggest. Under-costing RTO will make the model recommend COD on lanes where it should not.

---

## 2. Landed-Cost Objective — What Is Naive

```
Expected_landed_cost = freight + P(RTO)·true_RTO_cost + P(SLA_breach)·breach_cost + P(damage)·damage_cost
```

**The formula is additive-independent, which is wrong.** P(RTO) and P(SLA_breach) are not independent. A shipment already delayed in transit has a materially higher RTO probability than the lane-average. For tier-3 COD orders that have already missed the first OFD attempt, P(RTO) jumps from a lane-average of ~18% to ~45–55% (based on Ecom Express and Delhivery NDR data). If the SLA-breach risk score fires and triggers a reroute decision, the subsequent cost calculation must condition on the breach event, not use the unconditional P(RTO). The formula needs `P(RTO | SLA_breach_flagged)` in the reroute path, not just `P(RTO)`.

**The COD gate threshold of <12% RTO is not calibrated to Indian reality.** Spec §2.2 implies a `codRtoBlocked` verdict when RTO risk is high. The 12% number appears to be a placeholder — it is not grounded. Realistic COD-RTO rates by lane and category in India:
- Metro-to-metro, electronics: ~6–9%
- Tier-2, fashion/apparel: ~15–22%
- Tier-3, COD, first-time buyer: ~28–38%
- High-risk pincode clusters (NE states, J&K): ~40–55%

A flat 12% gate will block COD on metro fashion orders that are perfectly fine, and approve COD on tier-3 first-time-buyer fashion orders that will cost the seller ₹180+ per RTO. The gate should be category×zone×buyer-type layered, not a single threshold.

**Festival and surge context is not modeled.** During Diwali, Big Billion Day, and similar peak events, Indian 3PLs selectively de-prioritize non-premium lanes, pickup SLAs compress, and RTO rates on delayed shipments spike 1.5–2x baseline. The spec mentions `festival/strike adjustments` as a concept but there is no mechanism in the formula to inject a time-contextual risk multiplier. For a portfolio piece reviewed by a supply-chain-aware audience, the absence of festival-mode scoring is a visible gap. It does not need to be an ML model — a seeded `contextMultiplier` (e.g., 1.4× for RTO during peak week) applied to the formula is sufficient.

---

## 3. What the Spec Gets Right

- **COD-RTO routing as the hero flow** is the correct choice (not auto-reroute-to-prevent-breach). COD-RTO is where the real money is: Indian e-commerce COD share runs ~55–65% of orders by volume, and seller-reported COD-RTO loss in tier-2/tier-3 is the single largest controllable cost item after platform fees. Making it the demo hero is commercially grounded.
- **SKU-sensitive routing** (fragile/high-value → damage-compliant couriers) is correctly modeled. Bluedart and Delhivery Express do have explicit fragile-handling capability; regional couriers do not. The binary tag approach is appropriate for a demo scope.
- **Feedback loop via ledger-driven score penalty** mirrors the source auto-downgrade pattern and is the right architectural choice. Rolling-window re-weighting is how Delhivery and Ecom Express account management actually tracks SLA-offending lanes internally.
- **Risky-pincode + fraud blacklist in `AddressRisk`** is correctly identified as a data model entity. The operational reality is that ~3–5% of Indian pincode clusters generate disproportionate fraud/empty-box rates, and this is best modeled as a registry, not an ML score, at this stage.

---

## 4. Answer to Open Q3 — Zone-Class Granularity

**Zone-class (metro/tier2/tier3) is a viable demo seed granularity but will hide real lane variance that matters for one specific case: intra-zone courier differentiation.**

The practical problem: within "tier-2," Delhivery's performance in Pune differs materially from its performance in Coimbatore — not because the cities are different tiers, but because Delhivery has dense direct-delivery infrastructure in Pune and relies on a surface-connect partner network in Coimbatore. The same is true for Bluedart in Indore vs. Nagpur. Zone-class scoring will show the right courier in the median case but will produce the wrong recommendation in ~15–20% of real lanes.

For the demo: zone-class is fine and keeps the seed legible. The spec should explicitly note this as a known limitation — that production would require pincode-pair → courier-performance lookup (available from any 3PL's API or from marketplace logistics data warehouses). The A-B sandbox surface is the right place to surface this limitation and show "what this would look like at pincode granularity."

One concrete addition worth making even at zone-class level: split tier-2 into `tier2_direct` (city has direct courier hub) vs. `tier2_relay` (surface-connect relay leg). This single distinction captures the biggest within-class variance at low seeding cost. Ecom Express and Shadowfax behave very differently on relay vs. direct legs, and it makes the scorecard differences legible to a reviewer who knows India logistics.

---

## 5. Must-Fix Before Build

**M1. Add `firstMilePickupRate` to `CourierScorecard` and make `onTime` explicitly mean delivery on-time.** Expose pickup reliability as a separate sub-factor in the score. Without it, SLA breach prediction (which fires at the pickup stage) is not connected to the scoring signal.

**M2. Make `freight(slab, zone)` use volumetric weight, not dead weight.** Add `volumetricDivisor` to the courier registry (typically 5000 for road, 4000 for air) and compute `billedWeight = max(deadWeightG, l×b×h / divisor)`. Without this, the cheapest-courier comparison produces wrong results for any non-flat SKU.

**M3. Make `true_RTO_cost` include `codRemittanceLagDays` per courier.** The cost formula must be `forward_freight + reverse_freight + P(unsaleable)×item_cost + working_capital_cost(COD_amount × lag_days × daily_rate)`. The lag-days parameter goes in the courier registry alongside pricing slabs.

**M4. Replace the flat COD-RTO gate with a `category × zoneClass × buyerType` threshold matrix.** The 12% single threshold is wrong in both directions for most realistic order combinations. A 3×3×2 matrix (3 zone classes × 3 category risk tiers × 2 buyer types: first-order vs. repeat) is 18 cells and seeds easily.

**M5. Add a `contextMultiplier` to the scoring formula for peak/festival periods.** A seeded time-window registry (e.g., Big Billion Day week, Diwali week) with a per-lane RTO multiplier (1.3–1.5×) and an SLA multiplier (0.8× capacity = longer ETA). This is not a full demand-sensing model — it is a configurable risk overlay that reflects the real operational condition every Indian marketplace seller lives through twice a year.

---

## 6. Scope Realism (Open Q7, Supply Chain Lens)

From a logistics operations standpoint, the 9 features split naturally:

- **Full-loop (core to the demo):** Courier Scoring Engine, Payment-Mode-Aware Routing (COD-RTO gate), SKU-Sensitive Routing, Real-Time Feedback Loop. These four are the decision layer — without them, SCALE is a scoreboard, not an engine.
- **Navigable-seeded (important but not load-bearing for the demo):** SLA Violation Prediction & Monitoring, Exception Order Handling, Courier Capability Management, SLA Commitment Smart Contracts.
- **Can be shallow-seeded:** Dynamic Alternate Routing (the auto-reroute hero) — the mechanism exists in the engine; the surface can show a single seeded reroute record without a live loop.

The COD-RTO reroute loop as the hero (Q4 answer: this one, not the auto-reroute) is correct from a supply chain economics standpoint. RTO loss is the largest controllable cost item; it has a clear ₹ number; and it directly demonstrates that SCALE pays for itself, which is the question any operator or KAM reviewer will ask.

---

*Reviewed under Supply Chain Specialist mandate. Focus: Indian 3PL reality, courier scoring validity, landed-cost formula economics, lane granularity, COD-RTO calibration.*
