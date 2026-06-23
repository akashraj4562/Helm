# PM Review -- Helm v2 Delta

**Reviewer:** Head of Product
**Review date:** 2026-06-23
**Spec reviewed:** `docs/SPEC-HELM.md` (v2 complete) + `docs/SPEC-V2-DELTA.md` (gap analysis)
**Scope:** v2 DELTA only. v1 (31 modules + 10 AI surfaces + 7 hero flows + landed-margin engine + router/ledger/state-machine) is GREEN. Not re-reviewed.
**Gate:** 2 -- PRD review before v2 scaffolding
**Status:** CONDITIONAL PASS

---

## 1. Thesis assessment -- is Reliable ATP / promise-integrity the right v2 spine?

**Finding: YES, and it is the deepest product idea in the delta. It must be the organising principle of every v2 build chunk.**

The v1 core promise was "seller as approver, not operator." That is a workflow/UX promise. Promise integrity -- the claim that Helm never bets a customer order on stock that cannot reliably fulfil it -- is a deeper, economically load-bearing promise. It connects the execution layer (principle 6: define the product's true identity before deciding features) to the mechanism that makes that layer trustworthy.

The Reliable ATP formula (delta item 1) expresses a real structural insight from Flipkart First Mile: phantom stock is not a reporting problem; it is a fulfilment-risk accumulation problem. Raw ATP grows when returns inflow outruns QC throughput. The source auto-downgrade/restore loop (delta item 4) is a self-correcting mechanism, not a feature -- it is the product learning from its own execution. These are the same mechanics Akash worked with in FM (route reliability, DRR-based worker certainty, breach-risk pricing). The mapping is precise and credible.

The cancellation-priced-at-LTV-loaded-true-cost construct (delta item 2) is the key framing shift: it makes the cost of a broken promise visible in the same landed-margin number the seller already trusts. That is principle 12 applied correctly -- the metric changes behaviour because it reprices the decision, not because it reports on it.

**One tension to name:** "promise integrity" and "growth" (V2-E, the §12 layer) pull on different parts of the seller's attention. Sustenance (keep promises) vs. growth (add SKUs, run ads) are not enemies, but they are different decision contexts. The spec's sequencing instruction -- "sustenance first, then growth" -- is the right doctrine call. The v2 build order (V2-A through V2-D before V2-E) must be enforced as a hard gate, not a guideline.

**Verdict on thesis:** STRONG. It deepens the execution-layer identity (principles 1, 2, 6 of the mental model) rather than sprawling it. No change recommended.

---

## 2. Two NSMs -- does IPOR work alongside the landed-margin north-star?

**Finding: IPOR (Inventory Perfect-Order Rate) and landed-margin are complementary; they operate at different levels of the KPI tree. They do not compete if positioned correctly. One revision is needed.**

The existing landed-margin north-star answers: "is this decision economically sound for this seller right now?" IPOR (delta item 5) answers: "is the system keeping the promises it has already made?" These are different questions. The KPI tree is:

```
Seller business health
  -> Landed margin per order       [existing NSM -- decision-quality metric]
  -> IPOR                          [new NSM -- promise-integrity metric]
       -> fulfilled-as-promised / accepted
            -> Reliable ATP accuracy
            -> Source reliability
            -> Readiness gate pass rate
            -> Promise-Fallout by mechanism
```

Principle 12 (metrics as mechanisms, not reporting): IPOR meets the test. A seller who sees IPOR at 91% and the Promise-Fallout attribution ("34% of failures = phantom stock, 28% = stale-feed source") has an actionable signal, not a vanity score. The preventability flag (delta item 14) is the mechanism that makes this a coaching tool, not just a scorecard.

**The one revision needed (P0):** The spec does not define IPOR's denominator boundary. "Fulfilled-as-promised / accepted" is ambiguous at the boundaries: does "accepted" mean confirmed by the platform, or confirmed by the seller, or not-cancelled-within-the-seller-window? A cancellation initiated by the buyer in the first 10 minutes is different from a cancellation caused by phantom stock discovered at dispatch. Without a precise denominator, IPOR will be gamed or misread. The definition must be pinned before V2-A scaffolding begins.

**Recommended coexistence framing (principle 12):**
- Landed-margin: decision-level metric. Shown on every Decision card, every drawer, every agent recommendation. "Is this move economically sound?"
- IPOR: portfolio/account-level metric. Shown on Today (headline), Account Health (M12), Console (per tenant). "Is the operation keeping its word?"

They surface in different places, answer different questions, and reinforce each other: a high landed-margin on a cancelled order is exposed as a false win by a falling IPOR. That is the right tension.

---

## 3. Scope and sequencing -- depth-tiering for v2

### 3a. Build chunk sequencing assessment

The proposed chunk sequence (V2-A -> V2-B -> V2-C -> V2-D -> V2-E) is correct. The dependency graph justifies it:

- V2-A (Reliable ATP + IPOR) is the foundation. Every downstream chunk references Reliable ATP (allocation, 3PL selection, readiness gate, MaaS tenant-level IPOR). Build it first.
- V2-B (First-Mile integrity: serialized flyer, L/B/H, ROBD, pickup tasklist, readiness gate) has no dependency on V2-C or later. Build second.
- V2-C (1P/3P/MaaS) is primarily scope-awareness threading -- it does not introduce new intelligence, it makes existing intelligence tenant-aware. Build third.
- V2-D (Ads program refinements) is an extension of M13, already built. Build fourth.
- V2-E (§12 Growth layer) is explicitly "on top of sustenance." Build last, only after V2-A through V2-D are green.

**Verdict on sequencing:** APPROVED as stated. The "sustenance first, then growth" gate must be written into the build plan as an explicit checkpoint, not left implicit.

### 3b. Depth-tiering -- hero flows vs. evidence surfaces

The v2 delta introduces ~14 new concepts (delta items 1-14) plus the §12 layer (6 sub-surfaces A-F). Not all of these are hero flows. The following tiering is the PM recommendation:

**v2 Hero flows (approve-the-call-that-matters moments) -- build these to full depth:**

1. **Hero v2-1: Phantom-stock block at allocation.** Seller tries to confirm an order; the Reliable ATP engine surfaces a phantom gap (raw - reliable > threshold); the fulfilment agent routes to review with the phantom breakdown (QC-hold, stale-feed, damaged-blocked) and the LTV-loaded cancellation cost. Seller approves the allocation from a reliable source or splits the order only if the split holds the promise. This is the single clearest demonstration of the promise-integrity spine.

2. **Hero v2-2: Integrity verdict -> auto-process ROBD clean return.** A return arrives; the Returns agent fuses serialized-flyer scan + packing-video verdict + ROBD result + L/B/H match into one integrity verdict. Clean verdict auto-processes: restocks to Reliable ATP, reverses payout. Fraudulent verdict routes to review with assembled SPF evidence. This demonstrates First-Mile integrity as a closed loop.

3. **Hero v2-3: Promise-Fallout attribution + preventability flag.** A seller reviews their IPOR at 89%. The M12 lens attributes failures by mechanism (phantom-stock / stale-feed / promise-date-miss). The preventability flag identifies which failures a promote-to-shadow policy change would have blocked. Seller approves the policy change. This demonstrates IPOR as a coaching mechanism, not a vanity score.

4. **Hero v2-4 (only if V2-C is built): MaaS tenant health view.** Platform admin sees IPOR and Promise-Fallout across tenants in the Console. Drills into a struggling tenant; the per-tenant policy deviation is flagged. Admin approves a policy tightening recommendation. This demonstrates the tenant-aware governance model.

**Evidence surfaces (build to demo quality, not hero depth):**

- Reversibility tag on Decisions (delta item 3) -- UI metadata only; no new decision logic.
- Self-correcting source reliability display (delta item 4) -- visible on M5 and Terminal; the engine is built in V2-A; the display is surface work.
- Unified pickup tasklist (delta item 9) -- extension of M7; operationally important but not a new decision type.
- Sale/surge readiness gate (delta items 10, 11 via M8/M14) -- gate logic built in V2-A/V2-B; the display is evidence.
- Preventability flag on promote-to-shadow (delta item 14) -- one field on the Policy Engine; surface in hero v2-3, not a standalone flow.

---

## 4. 1P/3P/MaaS scope assessment

**Finding: Include 1P/3P type distinction and one seeded MaaS tenant. Do not build multi-tenant management depth for a portfolio piece.**

The 1P/3P type distinction (delta item 12) is necessary because it changes how the fulfilment model, commission, and policy engine behave. A portfolio reviewer who is a marketplace PM will immediately ask "does this handle 3P sellers differently?" The answer must be yes, and it must be demonstrable in the seed.

The MaaS layer is the correct strategic differentiator -- it positions Helm not as a seller tool but as a platform capability. For a portfolio piece, the right scope is:

- One MaaS tenant in the seed (distinct branding, distinct policy thresholds, IPOR visible in Console).
- The Console shows per-tenant health (IPOR, health score, policy deviation).
- The 0%-commission config is demonstrable (toggle commission to zero in tenant settings; monetization shows as "paid tools / ads / account management").

**What to defer:** Multi-tenant onboarding flows, tenant-to-tenant isolation UI, cross-tenant analytics beyond what Console already shows. These are operational depth, not portfolio depth.

**P1 flag:** The spec says the agent crew, policies, and confidence gates are "tenant- and scope-aware." This is a sweeping statement. In practice, for the portfolio build, "tenant-aware" means: the routeDecision function reads the tenant's policy thresholds from config, not hardcoded values. That is already achievable with the existing Policy Engine. Do not rebuild the router per tenant; parameterize it.

---

## 5. §12 Growth layer assessment -- where the delta over-reaches for a portfolio build

The §12 layer (V2-E, delta surfaces A-F) is the riskiest scope block. Principle 8 (think of ideas as a 3D web, execution as a 1D path) and principle 7 (separate foundational capabilities from additive features) both apply here. Assessment by sub-surface:

**A. Selection & Assortment Opportunity + Selection Agent:** High value for a portfolio piece -- it shows the product extending from operational execution to growth intelligence. The whitespace analysis + one-click listing creation is the key demo moment. Build to hero depth only for the Selection Agent recommendation -> one-click listing creation flow. The underlying data (market size, selection-saturation, demand signals) can be seeded. Do not build live external-trend ingestion.

**B. Seller Playground (goal-seek, combined-impact sim):** The Simulate surface already exists. This is an extension of Simulate's existing landed-margin engine into a multi-recommendation scenario builder. Medium build cost if the engine is already parameterised. Scope to: pick a goal (profit/revenue), mix two to three recommendations (price + selection + ads), see combined impact. Do not build the dip-alert / growth-forecaster pipeline -- that is production infrastructure, not demo depth.

**C. Seller Re-engagement:** This is the weakest addition for a portfolio build. Cross-device resume and off-platform nudges are operational infrastructure (push notification plumbing, cross-device session state). The portfolio value is in showing the drop-off hotspot view and the agent pre-staging stalled tasks. Scope down to: a single re-engagement surface in the Console that shows high-intent drop-offs and one pre-staged agent action. Defer cross-device resume and off-platform nudges to production.

**D. Trust & Quality Provenance (Marketplace Guarantee):** The immutable provenance record per order (append-only ledger, no literal blockchain) is a natural extension of the existing ledger. Warranty automation (auto-trigger redelivery/refund on defect within warranty period) is a genuinely new capability. The "Absolute Quality" metric is interesting but requires definition. The spec correctly flags RFID hardware and literal blockchain as production concerns. For the portfolio: ship the provenance record (append-only display per order) and the warranty-trigger flow. Defer RFID, "Absolute Quality" metric definition, and extended-returns-abuse-protection to production.

**E. Ads-optimizer refinements:** M13 is already built. The listing-vs-campaign diagnosis taxonomy and campaign-health scale are high-value, low-cost extensions. Build these. Social proof is cosmetic; defer.

**F. Segmentation + SHI + Seller P&L:** The Seller P&L view (rolling up from the existing landed-margin engine) is the strongest addition here -- it closes the loop for a seller who wants to see their business economics, not just per-decision economics. The SHI (Seller Happiness Index, 0-100 blend) is interesting but requires the Console operator persona to be the primary user. For a portfolio piece, the SHI adds demo value only if the Console persona is highlighted in the talk-track. Build Seller P&L and basic segmentation. Build SHI only if V2-C (MaaS/Console) is built first, as SHI per tenant is where it becomes a differentiated signal.

---

## 6. Portfolio story assessment

**The v2 additions tell a hiring manager three things if sequenced correctly:**

1. **Promise integrity as a systems discipline, not a feature.** The Reliable ATP engine, IPOR, Promise-Fallout attribution, and LTV-loaded cancellation cost are not features bolted on -- they are the product reasoning about trust at the economic level. This directly maps to Akash's Flipkart First Mile work (breach risk, DRR, route reliability) and ArisInfra working-capital visibility. The portfolio story: "I have built systems where the cost of a broken promise is invisible until it accumulates. Helm makes it visible, at the order level, before the decision is taken."

2. **First-Mile integrity as a closed loop.** Serialized flyer + packing video + ROBD + integrity verdict is a traceable chain from pack to return. A hiring manager with supply chain / logistics PM context will immediately recognise this as a real operational problem (proof-of-delivery disputes, return fraud, weight discrepancy claims). The auto-process-clean-ROBD flow is the portfolio demo moment.

3. **Platform thinking: MaaS.** The 1P/3P/MaaS scope signals that the builder understood the product not as a tool for one seller but as a governance layer for a marketplace. This elevates the portfolio from "feature builder" to "platform thinker."

**What must the v2 demo foreground:**

- The phantom stock surfacing + allocation review (hero v2-1) -- this is the thesis in one interaction.
- The IPOR + Promise-Fallout + preventability flag (hero v2-3) -- this is the coaching loop in one interaction.
- The Seller P&L view (§12-F) -- this is the PM closing the working-capital story from Aris.

The integrity verdict / ROBD flow (hero v2-2) is operationally impressive but requires more product-domain context to land quickly in a 45-minute portfolio conversation. Treat it as a depth demonstration, not the opening.

---

## 7. Open questions requiring owner resolution before V2-A scaffolding

**Q1 (P0 -- IPOR denominator):** What is the precise denominator of IPOR? "Accepted" orders: does this mean platform-confirmed, or seller-confirmed, or not-buyer-cancelled-in-the-first-N-minutes? The answer must be pinned before the Reliable ATP engine is built, because the IPOR calculation is a first-class output of that engine.

**Q2 (P1 -- 3PL selection scope):** Delta item 11 mentions "3PL selection" and "E2E-3PL offload." For the portfolio build, is 3PL selection a routing decision (the Logistics agent recommends a 3PL from a seeded list based on zone/cost/reliability) or a full procurement workflow? The former is v2-appropriate; the latter is production scope.

**Q3 (P1 -- V2-E gate condition):** What is the explicit condition that must be true before V2-E (§12 Growth layer) scaffolding begins? Recommended: V2-A through V2-D green, IPOR seeded and displaying correctly, at least one hero v2 flow (v2-1 or v2-2) verified end-to-end.

**Q4 (P1 -- SHI definition):** Is the Seller Happiness Index (§12-F) a hard deliverable for v2 or a stretch goal? The 0-100 blended score across six dimensions requires a weighting decision and a definition of each component. If it is a hard deliverable, the weights must be specified before implementation. If it is a stretch goal, it should be explicitly marked as such in the build plan.

---

## 8. Findings against the delta items (selected)

| Delta item | Finding | Classification |
|---|---|---|
| 1 -- Reliable ATP engine | Formula is load-bearing; `feed_age_risk(source)` and `fulfilment_rate(source)` need seeded time-series to be demonstrable. Specify seed schema before V2-A. | P0 |
| 2 -- Cancellation true-cost | LTV-loaded cost requires LTV signal per buyer. For demo: seed a plausible LTV scalar per buyer tier (Bronze buyer = lower LTV than repeat Gold buyer). Specify the seeded LTV table. | P1 |
| 5 -- IPOR + Promise-Fallout | IPOR denominator undefined (see Q1). Promise-Fallout attribution by mechanism is the strongest PM coaching loop in the delta -- do not scope it down. | P0 (denominator) / build-at-full-depth |
| 6 -- Serialized flyer + scans | Serialized flyer binding order-package-pickup-return is the infrastructure for hero v2-2. Must be built before ROBD (delta item 7). Enforce in build order. | P1 (sequencing gate) |
| 8 -- Promise-reliability allocation | `Expected_cost = shipping + P(cancel) x true_cancel_cost + split_premium` requires P(cancel) per source. For demo: seed source-level cancellation probability from the rolling-window history. Specify in seed schema. | P1 |
| 12 -- 1P/3P/MaaS | See Section 4. MaaS depth scoped to one tenant + Console view. 0%-commission config is a P1 demo value; include it. | P1 (scope boundary) |
| §12-C -- Seller Re-engagement | Over-reaches for a portfolio build. Scope down to Console drop-off hotspot view + one pre-staged agent action. Defer cross-device and off-platform nudges. | P1 (scope reduction) |
| §12-D -- Trust & Quality Provenance | Defer RFID, "Absolute Quality" metric, extended-returns-abuse-protection. Build provenance record + warranty trigger only. | P1 (scope reduction) |

---

## 9. Prior art check (org patterns applied)

- **Principle 6 (true product identity):** The v2 thesis correctly deepens Helm's identity from "execution layer" to "promise-integrity system." Approved.
- **Principle 8 (3D web -> 1D path):** The §12 Growth layer is a 3D web. The 1D path requires hero-depth tiering (see Section 3b). Without it, V2-E will stall mid-build.
- **Principle 9 (foundational capabilities before additive features):** Reliable ATP (V2-A) is the foundation. Every downstream capability depends on it. Enforced in build order.
- **Principle 12 (metrics as mechanisms):** IPOR + preventability flag meet this standard. The IPOR denominator ambiguity (P0) must be resolved before the metric can function as a mechanism rather than a score.
- **Principle 16 (roadmaps are sequences of risk reduction):** The biggest v2 risk is Reliable ATP demonstrability -- a formula that cannot be shown in a live seeded flow is not an execution-layer claim, it is a spec claim. Hero v2-1 is the risk-reduction probe for this. Build it first in V2-A.

---

### PM verdict: CONDITIONAL PASS

**Conditions (P0 -- must resolve before V2-A scaffolding):**

1. **IPOR denominator defined.** Pin the exact boundary of "accepted" in the IPOR formula (= platform-confirmed, excluding buyer-initiated cancellations within a defined seller-protection window). Write into the build plan as a tested invariant, mirroring the v1 `validateSeedConsistency` pattern.

2. **Reliable ATP seed schema specified.** `feed_age_risk(source)` and `fulfilment_rate(source)` require seeded time-series per source. Specify the seed schema (sources, rolling window length, seeded downgrade trigger) before the engine is scaffolded. Without it, the phantom gap and source auto-downgrade cannot be demonstrated in a live flow.

3. **Sustenance-before-growth gate formalised.** Write an explicit gate condition into the build plan: V2-E (§12 Growth layer) does not scaffold until V2-A through V2-D are green and at least hero v2-1 (phantom-stock block + allocation review) is verified end-to-end.

---

## P0/P1 contributions

### P0 (before V2-A scaffolding)

- **P0-1:** IPOR denominator undefined -- pin the "accepted" boundary before the Reliable ATP engine is built. IPOR must be a tested invariant, not a display metric.
- **P0-2:** Reliable ATP seed schema missing -- `feed_age_risk` and `fulfilment_rate` time-series per source must be specified before scaffolding, or the phantom gap cannot be demonstrated in a live flow.
- **P0-3:** Sustenance-before-growth gate not formalised -- V2-E (§12 Growth layer) must be gated behind V2-A through V2-D green + hero v2-1 verified. Write it as a hard checkpoint in the build plan.

### P1 (before the relevant v2 chunk)

- **P1-1 (before V2-A):** LTV-loaded cancellation cost requires a seeded LTV scalar per buyer tier. Specify the LTV table in seed schema.
- **P1-2 (before V2-B):** Serialized flyer must be built and verified before ROBD (hero v2-2 dependency). Enforce sequencing gate within V2-B.
- **P1-3 (before V2-B):** Promise-reliability allocation: seed source-level cancellation probability from rolling-window history. Specify in seed schema.
- **P1-4 (before V2-C):** 3PL selection scope must be pinned (routing decision from seeded list vs. full procurement workflow). Routing decision is v2-appropriate; procurement is production scope.
- **P1-5 (before V2-C):** MaaS depth boundary: one seeded tenant + Console view + 0%-commission config. Multi-tenant onboarding and cross-tenant analytics beyond Console are deferred.
- **P1-6 (before V2-E):** §12-C Seller Re-engagement scoped down to Console drop-off hotspot view + one pre-staged agent action. Cross-device resume and off-platform nudges deferred.
- **P1-7 (before V2-E):** §12-D Trust & Quality Provenance scoped to provenance record + warranty trigger only. RFID, "Absolute Quality" metric, extended-returns-abuse-protection deferred.
- **P1-8 (before V2-E):** SHI definition (weights per dimension) must be specified before §12-F implementation, or marked explicitly as a stretch goal in the build plan.
