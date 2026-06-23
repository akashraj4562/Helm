# SPEC — SCALE (the Smart Courier Allocation Engine)

> The new pillar in the consolidated single-platform spec (§7). SCALE is the deep,
> fully-specified version of Helm's existing "3PL selection / promise-reliability
> allocation" — it adds the **courier dimension** to the decision layer. This doc is
> the build brief for the Product Staff Gate-2 review, written against what Helm
> already has, so the review and build extend the spine rather than fork it.

---

## 0. Gap analysis — what's already covered vs genuinely new

Helm already ships the substrate SCALE plugs into. **The review should focus on the NEW
column; the COVERED column is reused, not rebuilt.**

| Capability | Status in Helm today | SCALE adds |
|---|---|---|
| Promise-reliability allocation | `allocation.ts` — `planAllocation(order, sources, buyerType)`, `Expected_cost = shipping + P(cancel)×trueCancelCost`, picks a **source** | the **courier** dimension: `Expected_landed_cost(courier)` incl. RTO/SLA/damage risk |
| Source registry (per-source risk) | `sourceRegistry.ts` — feedAgeRisk / fulfilmentRate / shipMultiplier / pCancel per source | analogous **courier registry**: capabilities, zones, pricing slabs, per-lane perf |
| Decision contract + gates + drawer | `buildDecision.ts`, `routeDecision.ts` (gates + one-way-door fix), `EvidenceDrawer` | routing decisions become Decisions; map SCALE autonomy → the same gates (§7.4) |
| Order state machine | `orderMachine.ts` (HUB_SCAN, dispatch states, side effects) | courier **assigned at dispatch**; reroute as a reversible in-band action |
| Landed-margin / true-cost | `landedMargin.ts` + `cancellationTrueCost` + `ltv.ts` | `true_RTO_cost` (COD cash-blockage), `breach_cost`, `damage_cost` reuse this engine |
| Ledger (predicted-vs-actual) | `ledger.ts` + selectors | SLA-violation log + courier predicted-vs-actual are ledger entries that penalize scores |
| Promise-Fallout + preventability | M12 Health — mechanism attribution + preventability flag | add **courier-led RTO / SLA-breach / address-quality** as mechanisms |
| IPOR + SHI | selectors `iporFor`; SHI on Console "Seller Success" | **unify SHI ≡ MHI**; roll SCALE L1 metrics (SLA-breach, COD-RTO, damage, variance) into it |
| 1P / 3P / MaaS | `Seller.sellerType` (1P/3P) + `tenantId` + `Tenant` | add **D2C-merchant** as a third `sellerType`; merchant courier allocation |
| Pincode / payment mode | `Order.pincode`, `Order.paymentMode` | lane = origin→dest pincode; payment-aware routing |

**Genuinely new to build (the SCALE feature train, §7.2):**
1. Courier Scoring Engine — per lane × payment × SKU-sensitivity × zone.
2. Courier Capability Management — roster, SLAs, zones, pricing slabs, capability tags, deprecated route.
3. Payment-Mode-Aware Routing — COD RTO gate, RTO-loss surfacing, RTO-insurance opt-in (one-way door).
4. SLA Violation Prediction & Monitoring — per-order breach probability, risk queue, smart tags.
5. Dynamic SLA-Breach Prevention & Alternate Routing — auto-reroute within band (hero).
6. SKU-Sensitive Routing — fragile/high-value → damage-compliant couriers only.
7. Real-Time Feedback Loop — deviation → reweight → auto-downgrade/restore (the "Learn" self-correction).
8. SLA Commitment Smart Contracts — templates, violation ledger, scorecard penalty.
9. Exception Order Handling & Auto-Intervention — stuck-order detection, auto-intervene, recovery panel, escalate-to-human.

**New surfaces:** courier scorecards · SLA-risk monitor (Terminal + Logistics) · exception/recovery panel · merchant routing config (M16) · routing decision-log / explainability · routing A-B sandbox (Simulate). **Reframing only:** rename Logistics/Courier agent surfaces to read as SCALE; M23 NDR/RTO gains RTO-prediction; M8 SDD/NDD reads courier scores.

---

## 1. Doctrine continuity (non-negotiable — same as Helm)

Every routing call is a **Decision**: confidence %, a landed-margin/expected-RTO-cost number with
measured/projected provenance, a routing outcome, a reversibility tag, a ledger entry. Review-first.
**Deterministic numbers, never ranges** — the "ML" is seeded as deterministic functions (same as
`reliableAtp`/`allocation`); production direction (online-learning routing model over a streaming
pipeline + warehouse) is noted, not built. No in-product self-touting.

Map SCALE autonomy → the existing gates (§7.4):
- **Auto-execute (≥97%, reversible, low-₹):** assign best-scored courier on a clean order; NDR
  re-attempt with corrected address; **single-order in-band reroute to prevent a predicted breach**;
  auto-penalize/restore a score; raise an auto-intervention ticket.
- **Review (≥75–97%):** a 3PL/courier switch for a lane; whitelisting a sub-threshold courier;
  RTO-insurance opt-in; a routing-rule change affecting many orders; an exception needing judgment.
- **Never auto-act (one-way doors → human):** a hard courier ban for a zone; a seller payout-penalty
  from an SLA contract; anything person-impacting/cross-authority.

---

## 2. The engine (deterministic, docks as a shared service)

New pure modules in `src/lib/`, mirroring the existing engine style (integer paise, no RNG in render,
single source of truth, vitest-guarded):

### 2.1 `courierRegistry.ts`
A roster of real-illustrative Indian couriers (Delhivery, Ecom Express, Shadowfax, Bluedart,
XpressBees, …). Each: `capabilities` (fragile / cold-chain / high-value tags), `zones` served,
`pricingSlabs` (volumetric), and **per-lane-class performance** keyed by `(zoneClass, paymentMode)`:
`onTime`, `rtoRate`, `codSuccess`, `ndrRate`, `damageRate`, `zonePerf`. One **deprecated route**
(auto-deprecated past thresholds). A freshly-**penalized** courier (a today breach dropped its score).

### 2.2 `courierEngine.ts` — the brain
```
type Sensitivity = 'standard' | 'fragile' | 'high_value';
type ZoneClass  = 'metro' | 'tier2' | 'tier3';   // derived from dest pincode

courierScore(courierId, { zoneClass, paymentMode, sensitivity, merchantId }): number   // 0..1
  = weightedAvg(onTime, 1−rto, codSuccess, skuFit(sensitivity), 1−ndr, 1−damage, zonePerf)
    with merchant-config weights (cost/SLA/RTO sliders); cold-start → baseline default.

scoreCouriers(order, merchantCfg): RankedCourier[]   // ranked, each with score + the sub-factors
expectedLandedCost(courier, order): paise
  = freight(slab,zone) + P(RTO)·true_RTO_cost + P(SLA_breach)·breach_cost + P(damage)·damage_cost
  // true_RTO_cost reuses cancellationTrueCost (+ COD cash-blockage); cheapest freight loses if it
  // risks a broken promise.
recommendCourier(order, merchantCfg): { ranked, recommended, cheapest, rationale, verdict }
  // verdict mirrors allocation.ts: 'safe' | 'cheapNotSafe' | 'codRtoBlocked' | 'sensitivityBlocked'
```
Determinism: all P(·) come from the registry's per-lane-class rates (no randomness). Tie-break →
merchant default / lower freight. Reuse `landedMargin` + `ltv` for the ₹ costs so figures reconcile
to every other surface.

### 2.3 `slaRisk.ts` — prediction & monitoring
```
slaBreachRisk(order): { p: number; severity: 'high'|'med'|'low'; tag: SmartTag; etaGapH: number }
  // deterministic from the order's scan-timeline position vs the courier's lane SLA + a seeded
  // ETA signal. SmartTag ∈ 'delayed_in_transit' | 'pickup_missed' | 'address_issue' | 'on_track'.
slaRiskQueue(sellerId): RankedRiskOrder[]   // sorted by severity, feeds the monitor + Terminal
```

### 2.4 The feedback loop (the "Learn" self-correction) — `courierLearn.ts`
A deterministic rolling-window reducer over ledger courier-outcomes: a courier whose rolling
breach/RTO rate crosses a threshold is **auto-downgraded** (score penalty applied + a Decision
recorded); auto-restored when it recovers. Surface a **deviation alert** that reweighted a score and
changed the subsequent recommendation (seeded). This is exactly Helm's existing source auto-downgrade,
applied to couriers.

### 2.5 Tests (extend the invariant suite)
`courierScore ∈ [0,1]`; ranking is a total order; `expectedLandedCost` ties out to the paisa; the COD
lane seed correctly blocks the cheaper courier; the fragile SKU is restricted to compliant couriers;
the penalized courier ranks below its pre-penalty self; the **312 invariant stays intact** after the
seed grows (couriers/scorecards/SLA-risk/exceptions added by construction-fixed counts).

---

## 3. Data-model deltas

- **SKU:** add `sensitivity: Sensitivity` (default 'standard'; seed some fragile/high-value).
- **Order:** add `courierId?`, `zoneClass`, `scanTimeline` (creation/pickup/hub/OFD/delivery flags),
  `routingDecisionId?`. (Already has pincode, paymentMode, awb.)
- **Seller:** extend `sellerType` to `'1P' | '3P' | 'D2C'`; add a seeded D2C merchant.
- **New entities:** `Courier`, `CourierScorecard` (per lane-class×payment×sensitivity), `SlaContract`
  (template per courier×zone + violations), `RoutingRule` (merchant config: sliders, whitelist/ban,
  SKU prefs, risk thresholds, RTO-insurance), `ExceptionCase` (stuck-order + intervention log),
  `RoutingDecisionLog` (rationale + override capture), `AddressRisk` (risky-pincode + fraud blacklist).
- **Decision:** reuse as-is; `domainLabel: 'Logistics / courier (SCALE)'`, `agentId: 'logistics'`.

---

## 4. Surfaces (depth-tiered — the established doctrine)

Hero = **the COD-RTO reroute loop**: a COD order on a high-RTO lane where the cheaper courier is
correctly avoided → a review-first routing Decision with scores compared + ₹ RTO-loss saved → on
approve, the order's courier is set and a ledger entry created → later shows predicted-vs-actual. Plus
the **auto-reroute-to-prevent-breach** (auto-executed, View record). Everything else navigable + seeded.

- **Logistics / SCALE home** (new surface, Operator + KAM): courier scorecards (score by
  zone/SKU/payment, 7/30-day trend, benchmark), the SLA-risk monitor (queue + smart tags), the
  exception/recovery panel, the feedback-loop deviation alert.
- **M16 Settings → routing config:** cost/SLA/RTO sliders, courier whitelist/ban per zone, SKU-level
  routing prefs (bulk-uploadable), risk thresholds, RTO-insurance toggle (sliders reversible; bans /
  whitelisting-below-threshold / RTO-insurance are one-way doors → review).
- **M6 Orders:** show the assigned courier + score + rationale on the order; the assignment is a
  Decision; an order auto-rerouted shows the reroute record.
- **M23 NDR/RTO:** RTO prediction + NDR auto-reattempt (extend existing).
- **M8 SDD/NDD:** the promise reads courier scores + SLA-breach prediction for the lane.
- **M29 / M20:** courier API connectors (SCALE integration middleware) + AWB issuance & scan ingestion.
- **Simulate:** routing A-B sandbox (ML-vs-static; test a rule before production).
- **Decision Terminal rail:** the live SLA-risk / exception-order queue.
- **Console (KAM):** courier-partner performance & health.
- **M12 Health / Promise-Fallout:** courier-led RTO / SLA-breach / address-quality mechanisms.

---

## 5. SHI ≡ MHI unification (§7.5)

One composite (0–100, Cost/Experience/Growth) — **SHI** for marketplace sellers, **MHI** for D2C
merchants, same construction. Already computed on the Console "Seller Success" tab; unify the naming
(label by sellerType), surface distribution + repeatability (done), and roll SCALE L1 metrics
(SLA-breach rate, COD-RTO rate, damage rate, delivery-time variance) into the blend.

---

## 6. Seeding checklist (§7.6 — every item a real flow)

courier roster + capabilities/zones/pricing-slabs + a deprecated route · scorecards across
lanes×payment×SKU×zone with one freshly-penalized courier · a populated SLA-risk queue (high/med/low +
smart tags) · an order auto-rerouted to prevent a breach (ledger predicted-vs-actual) · a COD lane
where the cheaper courier is avoided (₹ saving shown) · a fragile SKU restricted to compliant couriers
(damage saving shown) · a feedback-loop deviation that reweighted a score and changed routing · an SLA
contract with a logged violation + scorecard penalty · a stuck order auto-recovered + one escalated to
a human · a risky-pincode flag + a fraud-address blacklist · routing-decision logs with rationale + an
override heatmap · an A-B routing experiment saved in Simulate · a merchant routing-config set · ≥1
routing recommendation through the review-first drawer.

---

## 7. Open questions for the Product Staff

1. **Engine boundary:** extend `allocation.ts` to a two-stage (source → courier) plan, or keep
   `courierEngine.ts` separate and compose? (Lean: separate module, composed by the Fulfilment agent.)
2. **Determinism vs the ML story:** is a registry-driven deterministic `slaBreachRisk` honest enough,
   or do we need a visible "model" abstraction so the A-B sandbox (ML-vs-static) reads true?
3. **Scorecard cardinality:** lane = pincode→pincode is huge; is **zone-class** (metro/tier2/tier3) the
   right seed granularity to keep it legible while honouring "per-lane"?
4. **Hero choice:** COD-RTO reroute vs the auto-reroute-to-prevent-breach — which carries the demo?
5. **Surface footprint:** one new "SCALE / Logistics" surface vs scattering across M6/M8/M23 — what
   keeps it discoverable without bloating the nav?
6. **SHI roll-up:** do SCALE L1 metrics change the existing SHI numbers enough to break the seeded
   distribution, or keep them as a displayed sub-panel?
7. **Scope realism:** which of the 9 features are full-loop vs navigable-seeded for a demo of this size?
