# PM Review -- Helm Seller Portal Spec

**Reviewer:** Head of Product (PM)
**Review date:** 2026-06-22
**Spec reviewed:** `docs/SPEC-HELM.md` (owner-provided build spec, Akash Raj)
**Gate:** Gate 2 (Product Staff spec review, pre-build)
**Verdict going in:** Spec submitted for review
**Verdict coming out:** See end of document

---

## Framing this review

This is not a PRD review -- it is a spec review of a fully authored build document. The PM lens here is not "is the problem statement valid" (it is hypothetical and valid by construction) but rather: does the spec have the internal coherence, identity clarity, build sequencing, and proof-of-value structure needed to produce a demonstrable, conviction-building portfolio piece? Four lenses govern this review, drawn from the owner's mental model:

1. Product identity and execution-layer framing (principles 6, 2): does the spec carry the "execution layer, not system of record" identity through every surface, or does it drift?
2. Scope management: is the "nothing deferred, 31 modules + full AI layer" mandate achievable without collapsing, and what depth rule makes it survivable?
3. Build order as risk reduction (principles 8, 16): does the §9 sequence de-risk the biggest unknowns first?
4. Proof of value: as a portfolio piece, what is the one moment of conviction it must deliver, and is that moment clearly spec'd?

Secondary lenses: persona and switcher coherence; metrics as mechanisms (principle 12).

---

## 1. Product identity -- "execution layer, not system of record"

### Finding 1.1 -- Identity is correctly named but inconsistently carried

The spec's central identity claim -- reframing a seller portal from system of record into execution layer -- is legitimate, well-articulated in §1 and §2, and directly consistent with principle 6 (define the product's true identity before deciding features). The decision loop (Sense -> Evaluate -> Decide -> Execute -> Learn), the confidence-gated routing, the review-first drawer, and the "approve-the-few-calls-that-matter" framing all follow from this identity correctly.

The drift happens in the operational surface (§5). Several modules read as pure system-of-record features with an AI elevation bolted on rather than designed from the execution-first principle:

| Module | How it reads | Identity gap |
|---|---|---|
| M22 Tax & GST Compliance | "GSTR-1/GSTR-3B and TCS reconciliation; downloadable tax reports" | This is a compliance tool, not an execution layer. The AI elevation mentions "GST/TCS/TDS recon" and "cash-flow aware operations" but the module description itself stays in reporting mode. |
| M27 Business Intelligence & Insights | "demand forecasting... category benchmarking... conversion and funnel analytics" | A BI/analytics module described as a sensing input is a dashboard. The spec notes it serves as "the swarm's sensing inputs" which is the right identity frame, but the module description does not surface any executable decision from it. |
| M26 Brand Suite | "brand-registry enrollment... storefront/brand-page builder... brand analytics" | The AI elevation is thin or absent for this module. "Search terms, share-of-voice" analytics with no decision pathway is a reporting surface. |
| M29 Developer API & Integrations | API keys, webhooks, connector marketplace | No execution-layer framing is possible here -- it is correctly infra/settings. This is fine. Note it as intentionally system-of-record territory. |

**Recommendation (P1):** For M22, M26, and M27, add one explicit AI elevation statement that ends in a routable decision or write-back. Example for M27: "A demand-shock signal or category-rank drop below threshold routes a Simulate scenario directly to the Decisions queue with a pre-built replenishment or pricing response; the seller approves or overrides." This 1-line addition per module restores identity coherence without rebuilding the module.

**Recommendation (P1):** The spec should explicitly acknowledge M29 as the one area where system-of-record is correct by design -- infrastructure surfaces don't need execution framing, and pretending otherwise would create noise.

### Finding 1.2 -- The "never ranges, always deterministic numbers" doctrine is load-bearing and mostly well-handled

The doctrine bullet at §1 -- "Buy-Box recoverable at Rs.1,499 (was Rs.1,540), +18% units, +Rs.2.1L GMV/wk" not "lower the price a bit" -- is the single sharpest identity marker in the spec. It directly instantiates principle 12 (metrics as mechanisms, not reporting). The seeding requirement in §8 reinforces it with a demand for "agent recommendations with confidences and landed-margin numbers."

However, the spec does not name a North Star Metric for the product as a whole. For a portfolio piece, the NSM matters both for internal build discipline (what counts as success for any given module's seeded data) and for the demo narrative. A viewer walking through Helm should be able to answer: "what is the one number the system optimises for every seller?"

**Recommendation (P0):** Explicitly name the NSM in the spec. Recommendation: **"Seller landed margin after all costs, per Rs. of GMV, trending up."** Every agent decision, every simulation, every Growth & P&L view ultimately traces back to this number. The landed-margin engine is already specified as the spine (§3); the NSM just makes it visible as the product's north star, not just a calculation. Add this to §1 Doctrine, one line: "The product's North Star is seller landed margin per Rs. GMV. Every decision, simulation, and ledger entry is ultimately an intervention in this number."

---

## 2. Scope and depth -- making 31 modules + full AI layer demonstrable without collapsing

### Finding 2.1 -- The scope is coherent but the depth contract is absent

The mandate "nothing deferred, all 31 modules + full AI layer" is stated firmly in §10. The builder's discipline section ("work in chunks, verify after each") is correct. But the spec conflates two things it should separate:

- **Surface completeness** -- every module is reachable and shows real seeded data (correct to demand for all 31)
- **Decision-flow depth** -- the review-first drawer runs end-to-end with write-back, ledger entry, and predicted-vs-actual

The spec is explicit that the second must also exist ("all of it demonstrable"), but it never states the **depth-tiering rule** that a builder actually needs to make scope decisions during implementation. Without this rule, the builder will either (a) sink depth into the first 5 modules and leave the last 15 as shallow screens, or (b) build everything to the same shallow depth and end up with a portal that is wide but never demonstrates the core thesis end-to-end.

**The missing contract:** Some modules are **hero flows** (must have full decision-depth: Evaluate -> Decide -> drawer -> Approve/Deny/Override -> write-back -> ledger). Others are **evidence surfaces** (real seeded data, navigable, but the decision originates from a different agent and this module is the evidence shown in the drawer, not the action origin). Conflating them creates build risk.

**Recommended depth-tiering rule (P0 -- add to §9 or §10):**

| Tier | Definition | Build requirement | Modules |
|---|---|---|---|
| **Tier 1 -- Hero flows** (7 flows) | The decision originates here, the full loop runs, write-back lands, ledger records predicted-vs-actual | Full depth: Evaluate -> confidence score -> drawer -> options -> landed-margin -> Approve/Deny -> write-back -> ledger entry | Repricing / Buy-Box (M15/25); Order confirm+manifest (M6/7); SPF claim filing (M10); Listing creation + snap-to-live (M3/19); Inventory reorder (M5); NDR reattempt (M23); Account health breach pre-emption (M12) |
| **Tier 2 -- Full-loop surfaces** (7 flows) | Decision is present, full drawer exists, but write-back is simpler | Drawer + Approve -> seeded write-back state + ledger entry | Sale event opt-in simulation (M14); Returns QC + restock (M9); Weight-discrepancy dispute (M23); Brand storefront publish (M26); Holiday/operating-day override (M16); GST recon alert (M22); Ad campaign bid tweak (M13/25) |
| **Tier 3 -- Evidence surfaces** (17 modules) | Seeded, navigable, real data; the module is evidence shown in a drawer or a sensor for an agent | Real seeded data, all states visible; no full decision loop required from within this surface | M1, M2, M4, M8, M11, M17, M18, M20, M21, M22 (reports), M24 (Q&A feed), M26 (analytics), M27, M28, M29, M30, M31 |

This rule preserves the "nothing dead-stubbed" promise (Tier 3 is not dead -- it is seeded and navigable) while concentrating deep build effort on the 7 hero flows that make the portfolio case.

### Finding 2.2 -- The 7 hero flows: named and rationale given

These are the flows a reviewer must be able to walk end-to-end to believe the product identity. Each one is chosen because it embodies a distinct doctrine principle at its sharpest:

1. **Repricing / Buy-Box (M15/25 + Pricing Agent):** The clearest "execution layer" demonstration. A confidence-scored price move, within-band, with the landed-margin computation showing Rs. impact, auto-executes or routes to drawer. This proves the core thesis faster than any other module.

2. **Order confirm + manifest + cutoff priority (M6/7 + Fulfilment Agent):** The highest-frequency seller action, re-framed as an agent decision (cutoff pressure visible, pick queue ordered, auto-confirm of clean orders, manual confirm for exceptions). Demonstrates the time-driven, state-machine behavior.

3. **SPF claim auto-filing (M10 + Returns & Claims Agent):** The "write-back to a platform" demonstration. An agent assembles evidence, files a claim, receives a Claim ID, ledger records the predicted reimbursement. This is the most tangible "the AI did something real" moment in the suite.

4. **Snap-to-live (M3/19 + Listing Agent + Vision services):** Photo -> attribute fill -> title/description draft -> image beautification -> quality score -> review-first approval -> listing goes live. The most visually impressive AI moment. Dimension extraction from the photo feeds the landed-margin engine.

5. **Inventory reorder (M5 + Replenishment Agent):** Forecast-driven reorder suggestion, auto-restock within cap vs. route-to-review for large orders. Demonstrates the "cap-based auto-execute" doctrine and the working-capital-aware guardrail.

6. **NDR reattempt (M23 + Logistics Agent):** An NDR with a corrected address auto-reattempts without human input (meets >=97% threshold, small/reversible); an RTO-prone shipment routes to review. The fastest "auto-execute vs review" contrast in a single surface.

7. **Account health breach pre-emption (M12 + Account Health Agent):** A late-dispatch rate trending toward threshold triggers a Fulfilment agent action (prioritize dispatch) 48h before the metric breaches. Proves the "leading-indicator, not lagging-dashboard" identity.

**Missing from the spec as a named hero flow:** The **sale event simulation (M14 + Simulate + Pricing Agent)** is a strong candidate for Tier 1 elevation. The spec's own description -- "full sale-event simulation -> opt-in (discount -> units, GMV, landed margin, ad lift, cannibalization); sale-event war room" -- is the richest multi-dimensional demo moment in the product. Recommend upgrading this to Tier 1 if build capacity allows, making it the **demo narrative climax** (see Finding 4).

---

## 3. Build order -- is §9 the correct sequence?

### Finding 3.1 -- The §9 sequence is structurally correct; one risk is not front-loaded

The spec's build order is:

1. Shell + spine + persona switcher + Decision Terminal + seeded data + decision-loop skeleton
2. Listing domain + Studio (M3/4/19) with vision services
3. Orders/Fulfilment + Picking + SDD/NDD (M6/7/8/23)
4. Pricing/Promotions/Ads (M13/14/15/25) with landed-margin engine
5. Returns/Claims (M9/10) + Finance/Payments/Tax/Wallet (M11/22/28)
6. Inventory/FBF (M5/21), Health/Compliance (M12/30), Reviews (M24)
7. Onboarding/Platform (M1/20), Settings/Users/Support (M16/17/18), Brand/BI/Channels/API, Policy Engine, Console + Signal, Architecture

This is largely right. Step 1 correctly scaffolds the shared infrastructure (navigation, switcher, decision loop, drawer, seeded data) before any domain is built. That is principle 9 in practice: foundational capabilities before additive features.

**The problem:** Step 2 is Listing + Studio with Vision services -- dimensions from a photo, image beautification. This is visually impressive but architecturally it is the most AI-dependent surface in the entire spec. If the builder is seeding intelligence (as the spec permits), Vision services can be seeded. But if the builder decides to wire real AI even partially for demo impact, Step 2 is where the most LLM-call complexity concentrates. And it sits before the landed-margin engine is wired (Step 4).

Dimension extraction from a photo feeds the landed-margin engine (spec §3: "L x B x H and a weight class, auto-filling shipping attributes and feeding the cost engine"). If Step 2 is built before the landed-margin engine exists (Step 4), the dimension extraction has nowhere to write its output -- the downstream display will be seeded placeholders, which breaks the "full loop" claim for the spec's most visually impressive moment.

**Recommendation (P1):** Restructure the build order slightly:

- After Step 1 (shell + spine), build the **landed-margin engine as Step 1b** -- before any domain. It is the spine; every other domain depends on it for its cost-impact number. Build it as a pure calculation layer with seed inputs, then every subsequent domain can show real (if seeded) landed-margin outputs from day one. The spec calls it "the spine" (§3) but does not give it its own build step -- that is the gap.

- Swap the AI complexity order: build **Orders/Fulfilment (Step 2)** before **Listing/Studio (Step 3)**. Fulfilment is the highest-frequency seller activity, its decision loop is simpler (accept/reject clean vs exception), and it immediately stresses the confidence-gated router and the write-back path. The builder gets the router working on simple decisions before facing Vision services.

Revised sequence:
```
1a. Shell + spine + persona switcher + Decision Terminal + seeded data + decision-loop skeleton (Tier 1 decisions: a few seeded)
1b. Landed-margin engine (pure calculation layer, seed inputs, configurable rates)
2. Orders/Fulfilment + Picking + SDD/NDD (M6/7/8/23) -- first full hero flow
3. Listing domain + Studio (M3/4/19) with Vision services -- highest-visibility AI
4. Pricing/Promotions/Ads (M13/14/15/25) + sale-event Simulate
5. Returns/Claims (M9/10) + Finance (M11/22/28) + reconciliation
6. Inventory/FBF (M5/21), Health/Compliance (M12/30), Reviews (M24)
7. Onboarding/Platform (M1/20), Settings/Users/Support (M16/17/18), Brand/BI/Channels/API, Policy Engine, Console + Signal, Architecture
```

### Finding 3.2 -- The biggest build risk: the decision-loop skeleton under-specified for Step 1

The spec says Step 1 must produce "a working decision-loop skeleton (a Decision object with confidence + routing + landed-margin + ledger, flowing through the review-first drawer)." This is the right first thing to build.

But the spec does not define the Decision object schema, the routing table, or the drawer contract. These are load-bearing architecture decisions that must be made at Step 1 -- because every subsequent domain will be wired to this skeleton. If the skeleton's schema is wrong, every domain built on top of it must be rebuilt.

**Recommendation (P0):** Before or during Step 1, define the Decision object contract explicitly in the spec (or in a separate architecture note the builder creates as part of Step 1). Minimum fields: `decision_id`, `agent_id`, `domain`, `confidence_pct`, `routing_outcome` (auto-execute / 1-tap / review / escalate), `recommendation_text`, `landed_margin_impact_inr`, `measured_projected_provenance`, `options[]`, `approved_by`, `approved_at`, `write_back_target`, `write_back_status`, `ledger_entry` (predicted_inr, actual_inr, precision_pct). If the builder freelances this schema mid-build, the ledger and the "predicted-vs-actual" story will be inconsistent across domains.

---

## 4. Proof of value -- the portfolio moment

### Finding 4.1 -- The portfolio thesis is clear; the demo path is not named

As a portfolio piece for a Senior/Principal PM at a marketplace like Flipkart or an e-commerce-adjacent company, Helm has one job: demonstrate that the builder understands how to reframe a 31-module operational system as an execution layer with a governed AI decision layer. The viewer is evaluating product thinking depth, not engineering complexity.

The **one thing Helm must prove** is: "a seller can come in with a high-stakes operational problem, the system surfaces the right call with its full cost context, the seller approves it, and the write-back lands -- all in under 60 seconds, all legible to a non-technical reviewer."

The spec does not name a golden path -- a single, linear, 5-minute viewer walk that demonstrates this. Without it, the demo risks being a feature tour ("here is the Listings module, here is the Pricing module...") rather than a proof-of-thesis.

**Recommended golden path (P1 -- add to §8 or as a separate §11):**

```
Demo narrative: "The overnight that turned Rs.3.4L into Rs.4.1L"

Scene 1 -- Operator view, Today surface:
  "312 decisions overnight -- 287 auto-executed, 19 clustered into 4 patterns, 6 need you."
  One of the 6: "Pricing agent flagged 14 SKUs losing Buy-Box -- 3 auto-repriced within band
  (confidence 98%), 11 need a review because the floor constraint makes them uncompetitive."

Scene 2 -- Decisions queue, review drawer:
  Open the top decision: "Fashion SKU FASH-0044 -- Buy-Box lost to Competitor X at Rs.1,499.
  Recommendation: reprice to Rs.1,510 (confidence 91%). Landed margin at Rs.1,510:
  Rs.287 (measured: commission 8.5%, shipping Rs.62 + GST on fees, TCS 1%, returns-risk 6%).
  If we reprice: projected +22% units, +Rs.1.8L GMV/week. Options: [Approve Rs.1,510]
  [Set floor Rs.1,480 and auto-reprice] [Hold current]."
  Approve. Write-back: "Price updated to Rs.1,510. Ledger entry created."

Scene 3 -- Owner view, Growth & P&L:
  "Recovered GMV this week: Rs.4.1L (of Rs.6.2L in agent-identified opportunities).
  Projected-vs-landed accuracy: 88% on 47 decisions."
  Cash view: next payout in 3 days, Rs.1.84L net after all fees.

Scene 4 (climax) -- Simulate:
  "Simulate: what if we opt all fashion into the Festive Sale at 20% off?"
  Output: "+Rs.12.4L GMV projected, but landed margin drops from 18% to 11%.
  Recommendation: opt SKUs with >25% margin headroom only (8 of 34 SKUs).
  Projected net: +Rs.4.1L GMV at 17% margin. [Opt in selected SKUs] [Modify] [Discard]."

Scene 5 -- Decision Terminal rail:
  Live feed: "Auto-executed 3 minutes ago: SPF claim filed for return of ELEC-0091,
  Rs.1,840, Claim ID CLM-00847. Predicted reimbursement: Rs.1,840 (±5%)."
```

This path is achievable with the seeded data the spec already requires. It traverses Today -> Decisions drawer -> write-back -> Growth & P&L -> Simulate -> Decision Terminal rail in roughly 5 minutes. It covers 4 of the 7 hero flows. A viewer who walks this path has seen the full identity proof.

**Recommendation (P0):** Add this golden path (or a close variant of it) to §8 as a named "Demo walkthrough" block. Seed the data to support exactly this path on first run. The seeding spec in §8 is already rich but does not describe any specific end-to-end narrative -- add one.

---

## 5. Persona and switcher coherence

### Finding 5.1 -- Two-switcher architecture is correct and well-specified

The spec specifies two distinct switching concepts:
1. **Persona view** ("View as" top-right): Operator / Owner / Platform-Admin, plus seeded-seller switching
2. **Seller-org RBAC** (M17): Admin/Owner, Operations Manager, Catalog Manager, Ads Manager -- enforced across every surface

This is the right architecture. The distinction between "who is viewing the product" (persona) and "what am I permitted to do within a seller account" (role) is genuinely important and easily conflated in seller portals. The spec handles it correctly.

One gap: the spec says the persona switcher also lets you "switch between the seeded sellers (to show different health/tier/claim states)." This is correct for demo purposes but the spec does not define how this interacts with the RBAC role switcher. If I am "viewing as Platform-Admin" and I also switch to a different seeded seller, am I now a Platform-Admin for that seller's account? Or does switching seller reset the persona to Operator?

**Recommendation (P1):** Add one line clarifying the interaction: "Switching seeded seller always resets persona to Operator by default; Platform-Admin persona retains access to all sellers simultaneously (Console view). Role within the seller org defaults to Admin when viewing as Operator or Owner."

### Finding 5.2 -- Operator home (Today) is the right AI-native anchor

The "Today" surface for Operator is correctly framed: "312 decisions overnight -- 287 auto-executed, 19 clustered into 4 patterns, 6 need you." This is a strong AI-native home -- it makes the human+AI division of labor legible at a glance.

The Owner home (Growth & P&L / Wins / Cash) is also correctly framed around outcomes rather than activities. This is the right split: Operator = "what do I need to act on today"; Owner = "what did the system achieve for me and what is my financial position."

One issue: the spec says M2 Home Dashboard is "folded into Today (Operator) and Growth & P&L (Owner) so it isn't a duplicate screen." This is correct as a merge intent, but the classic dashboard metrics (GMV, units, AOV, trends, alerts) must visually appear as secondary context in both surfaces, not as the primary call to action. If the Operator's Today surface leads with GMV cards and then shows "6 decisions need you" below the fold, the identity drifts back to system-of-record. The spec's description suggests the right intent; the builder must enforce the hierarchy.

**Recommendation (P1):** Add a placement rule to the Today surface spec: "The decision queue / pattern summary / '6 need you' cluster is the primary visual anchor of the Today surface, positioned above or equal to GMV/unit metrics. Metrics are context, not the lead. If a viewer's first impression of Today is a GMV dashboard, the implementation has violated the doctrine."

### Finding 5.3 -- Platform-Admin's Console + Signal is under-specified for its role

Platform-Admin is the most strategically interesting persona in a portfolio piece -- it shows the builder understands the two-sided marketplace, not just the seller side. The Console includes "product analytics + Signal (AI build-next: recommendations on what to build, each with a confidence % and an endorsed/needs-evidence/rejected verdict)."

Signal is a genuinely differentiated idea: the platform's own AI recommends what product capabilities to build next, evaluated and stamped by the platform team. As a portfolio item, this is the "meta" layer that no standard Seller Hub has. It should be more prominently spec'd.

**Recommendation (P1):** Add 3-4 bullet points to the Console/Signal description: what the Signal feed shows (feature hypothesis, evidence signals, confidence %, current verdict), what the Platform-Admin can do (endorse / needs-evidence / reject / assign), and one seeded example that directly relates to a gap visible in the seeded Helm data (e.g. "Signal: sellers with >15% RTO rate show no increase in weight-discrepancy disputes -- possible evidence that the weight-discrepancy auto-dispute is not surfaced at the right moment. Confidence 68%. Needs evidence.").

---

## 6. Metrics as mechanisms

### Finding 6.1 -- Each persona surface has the right metric intent; operational definition is missing

The spec names the right metrics for each persona:

- Operator (Today): auto-executed count, clustered patterns, decisions-needing-action -- these are operational throughput metrics
- Owner (Growth & P&L): recovered/protected Rs., projected-vs-landed accuracy, cash-flow, payout timeline -- these are outcome metrics
- Platform-Admin (Console): agent confidence thresholds, integration health, reconciliation SLAs, product analytics -- these are platform health metrics

But no metric is operationally defined. This matters for seeding: the builder must know what "288 auto-executed decisions" means in terms of the seeded data (how many decisions, what confidence distribution, what write-back states), and what "Rs.4.1L recovered" means (recovered relative to what counterfactual baseline?).

**Recommendation (P1):** Add a "Metrics definitions for seeding" subsection to §8. For each of the 3 persona home surfaces, define: the metric name, its formula, the seeded value to use, and the counterfactual baseline. Example:

- "Recovered GMV" = GMV on decisions where the agent recommended an action that increased price, volume, or both, and the recommendation was approved. Counterfactual: same period prior week without agent action. Seed: Rs.4.1L recovered of Rs.6.2L identified.
- "Predicted-vs-landed accuracy" = count of ledger entries where actual outcome was within +/-10% of predicted outcome / total ledger entries with measured actuals. Seed: 88% across 47 resolved decisions.
- "Auto-executed decisions" = decisions where confidence >= 97% and routing_outcome = auto-execute, plus a write-back_status of completed. Seed: 287 of 312 overnight decisions.

Without these definitions, the seeded data will be inconsistent across surfaces and the demo math will not add up -- which is visible and credibility-destroying for a portfolio piece.

### Finding 6.2 -- The ledger is under-specified as a mechanism

The ledger is the product's most important accountability mechanism. The spec says "every decision records predicted-vs-actual at a stated precision (target >= 85%)." But the spec does not describe what the ledger surface looks like, where it is accessible, and what a viewer can do with it.

The ledger is not just an internal tracking table -- it is the primary evidence that the system's intelligence is calibrated, not overconfident. A viewer who sees "88% of our predictions land within 10%" is seeing something no standard Seller Hub shows. This is portfolio differentiation.

**Recommendation (P1):** Make the ledger a navigable surface, not just a backend table. It should be accessible from:
- The Owner's Growth & P&L view (accuracy stats aggregated)
- Each decision in the Decisions queue (individual ledger entry showing predicted vs actual once resolved)
- The Platform-Admin Console (aggregate accuracy by agent domain)

A viewer who can click through from a decision to its ledger entry and see "predicted: +Rs.1.8L GMV/week; actual: +Rs.2.1L GMV/week; accuracy: 116% (over-performed)" understands the product's self-evaluation loop immediately.

---

## 7. Scope note -- what this review does NOT address

The following are deliberately out of PM lane and left to specialist reviewers:

- AI architecture (LLM choice, prompt design, confidence scoring mechanics, vision services implementation) -- AI Engineer
- Technical stack, component architecture, state management, seeding strategy at the code level -- Tech Lead
- Information architecture, navigation patterns, drawer design, 8-pt grid compliance -- UX Designer
- Data model, instrumentation events, metric measurement feasibility -- Data Analyst
- Deployment, CI/CD, first-run reliability -- DevOps
- Landed-margin engine formula correctness, GST/TCS/TDS rates, Indian marketplace accuracy -- Supply Chain / Business Consultant

---

## 8. Identity drift -- overall assessment

Across the full 31-module spec, identity drift severity:

| Domain | Identity held? | Drift severity |
|---|---|---|
| §2 Decision loop + agent crew | Strongly held -- auto-execute/route/escalate with write-back targets | None |
| §3 Shared intelligence (landed-margin engine, Vision) | Strongly held -- named as spine and execution enablers | None |
| §4 AI surfaces (Today, Decisions, Ask, Studio, Simulate) | Strongly held -- all framed as decision/execution surfaces | None |
| M1 Onboarding | Acceptable -- Listing/Compliance agents elevate it | Minimal |
| M3/4/19 Listing + Studio | Strongly held -- snap-to-live, review-first drafts | None |
| M5/21 Inventory/FBF | Well held -- forecast-driven, auto-restock within caps | Minimal |
| M6/7/8/23 Fulfilment + Logistics | Strongly held -- state machine, cutoff-priority queue | None |
| M9/10 Returns + Claims | Strongly held -- auto-SPF filing, fraud triage | None |
| M11 Payments/Payouts | Mostly held -- reconciliation view, UTR tracking | Mild drift in settlement dashboard description |
| M12/30 Health/Compliance | Strongly held -- breach prediction, proactive execution | None |
| M13/14/15/25 Pricing/Promotions/Ads | Strongly held -- repricing engine, simulate, war room | None |
| M22 Tax/GST | Drifts to reporting | Moderate |
| M24 Reviews/Q&A | Held -- auto-answer, defect-signal loop | None |
| M26 Brand Suite | Drifts -- analytics listed without decision pathway | Moderate |
| M27 BI/Insights | Held at spec level (sensing inputs) but description reads as dashboard | Moderate |
| M18 Support/KAM | Acceptable -- copilot deflection, KAM briefs | Minimal |
| M28/29/31 Wallet/API/Channels | Intentionally system-of-record in parts; acceptable | Intentional |

Overall: the spec is 80-85% identity-consistent. The three moderate-drift modules (M22, M26, M27) are all resolvable with a one-line AI elevation statement that names a routable decision.

---

## Summary of P0s and P1s

### PM verdict: CONDITIONAL PASS

The spec is well-constructed, correctly frames the execution-layer identity, specifies a coherent agent crew with write-back targets, and demands the right quality of seeded data. The doctrine section (§1) and the global behaviours section (§6) are strong. The build order is mostly correct.

The four conditions are:
1. (P0) NSM named explicitly in §1 Doctrine
2. (P0) Depth-tiering rule (Tier 1/2/3) added to §9 or §10, with 7 hero flows named
3. (P0) Golden path / demo walkthrough added to §8 (the portfolio proof-of-value moment)
4. (P0) Decision object contract defined as part of Step 1 build spec (schema fields, routing table, drawer contract)

These four are load-bearing: without them, the builder has no scope discipline rule, no structural schema anchor, and no portfolio demo story. Every other finding in this review is resolvable during or after build.

---

## P0/P1 contributions

**P0s (resolve before scaffolding -- load-bearing):**

- P0-1 [Identity/NSM] -- Add one line to §1 Doctrine naming the North Star Metric: "Seller landed margin per Rs. GMV, trending up" -- without this, the seeded data has no coherent target and the demo math does not converge.
- P0-2 [Scope/depth rule] -- Add depth-tiering rule (Tier 1 hero flows / Tier 2 full-loop / Tier 3 evidence surfaces) to §9 or §10 with the 7 named hero flows; prevents builder from either sinking all depth into the first 5 modules or building everything to the same shallow level.
- P0-3 [Portfolio proof] -- Add a named demo walkthrough ("golden path") to §8 -- 5-scene narrative traversing Today -> Decisions drawer -> write-back -> Growth & P&L -> Simulate -> Decision Terminal rail; seed data must support this specific path on first run.
- P0-4 [Architecture / build risk] -- Define the Decision object contract (schema fields + routing table + drawer contract) as a deliverable of Step 1; without a fixed schema, every downstream domain module will create inconsistent decision representations and the ledger will be unreconcilable.

**P1s (resolve before building the relevant domain):**

- P1-1 [Identity/M22] -- Add one explicit AI elevation statement to M22 that ends in a routable decision (e.g. GST mismatch above threshold -> Routes to review with evidence assembled; recon clean -> Auto-matched). Resolve before Finance domain build (Step 5).
- P1-2 [Identity/M26] -- Add one explicit AI elevation to M26 Brand Suite naming the decision pathway (e.g. share-of-voice drop below threshold -> Simulate competitive repricing or ad-lift scenario, route to Decisions queue). Resolve before Brand domain build (Step 7).
- P1-3 [Identity/M27] -- Add one explicit AI elevation to M27 BI/Insights making its role as an agent sensor explicit and naming one executable output from a sensing signal (e.g. demand-shock signal -> routes a Simulate scenario to Decisions queue). Resolve before Brand/BI build (Step 7).
- P1-4 [Build order] -- Elevate landed-margin engine to Step 1b (after shell, before any domain) in §9 build order; the engine is named as the spine and every domain's cost-impact display depends on it.
- P1-5 [Build order] -- Swap Step 2 and Step 3 (Orders/Fulfilment before Listing/Studio) to front-load the simplest full-loop decision before the most AI-complex surface; validates the router and write-back path with lower risk.
- P1-6 [Metrics/seeding] -- Add "Metrics definitions for seeding" to §8 (formula + seeded value + counterfactual for each of the 3 persona home surface metrics); prevents the seeded demo data from being internally inconsistent and kills the demo's credibility.
- P1-7 [Ledger as surface] -- Specify the ledger as a navigable surface (not just a backend table) accessible from Decisions queue (per-decision), Owner's Growth & P&L (aggregate accuracy), and Platform-Admin Console (by agent domain); this is the product's self-evaluation proof and a portfolio differentiator.
- P1-8 [Switcher coherence] -- Add one line clarifying persona-vs-seller-switcher interaction: "Switching seeded seller resets persona to Operator by default; Platform-Admin persona retains multi-seller Console view; RBAC role defaults to Admin on new seller view."
- P1-9 [Today surface hierarchy] -- Add placement rule: "Decisions pending / pattern summary is the primary visual anchor of Today, positioned above GMV metrics; if GMV cards lead, the implementation has violated the doctrine."
- P1-10 [Signal surface] -- Add 3-4 bullet points to Console/Signal spec: feed contents (hypothesis, evidence signals, confidence %, verdict), admin actions (endorse/needs-evidence/reject/assign), one seeded example drawn from Helm's own seeded data.
