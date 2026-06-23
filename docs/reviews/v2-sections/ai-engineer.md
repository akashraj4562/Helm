# AI Engineer Review -- Helm v2 Delta

**Reviewer:** AI Engineer (Product Staff)
**Review date:** 2026-06-23
**Scope:** v2 DELTA items only (SPEC-V2-DELTA.md). v1 (landed-margin engine, Decision object, routeDecision/guardrails, deterministic confidence, ledger, order state machine) is BUILT and GREEN -- not re-reviewed.
**Gate:** Gate-2 (PRD / spec review)

---

## Summary of v2 delta from the AI lens

The v2 delta is architecturally ambitious but coherent. It extends the single-source-of-truth discipline (already proven in landedMargin.ts) to a SECOND deterministic shared service (Reliable ATP) and threads promise-integrity through every agent that touches inventory or fulfilment. The AI engineering risk is not in the individual components -- it is in the seam discipline: projected inputs (feed_age_risk, fulfilment_rate, packing-video verdict, ROBD result) enter multiple downstream paths that must all carry provenance without forking the engine.

Five delta items require AI-architecture decisions before scaffolding starts. Two are P0.

---

## 1. Reliable ATP engine -- specification

### 1.1 Formula audit

The spec formula (SPEC-HELM.md §3, SPEC-V2-DELTA.md row 1) is:

```
Reliable_ATP(source, SKU)
  = Raw_ATP
  - QC_hold
  - Damaged_blocked
  - Reserved
  - Raw_ATP x feed_age_risk(source)
  - Raw_ATP x (1 - fulfilment_rate(source))
  - Scarcity_reserve
```

Three terms are deterministic from the seller's own data (QC_hold, Damaged_blocked, Reserved). Two terms are projected inputs with provenance: feed_age_risk and fulfilment_rate. The formula is structurally sound; it mirrors the paise-integer discipline of landedMargin.ts.

### 1.2 Typed interface contract

```ts
// src/lib/reliableAtp.ts  -- the SECOND pure deterministic shared service

export type StockSource = 'OWN_WAREHOUSE' | 'FBF' | 'CHANNEL_3PL' | 'E2E_3PL';

export type SourceReliabilityInputs = {
  source:            StockSource;
  feedAgeRisk:       number;     // 0..1, projected; how stale the feed is as a loss fraction
  feedAgeProvenance: Provenance; // basis:'projected', confidence, source:'feed-monitor', asOf
  fulfilmentRate:    number;     // 0..1, projected; rolling realised fill rate for this source
  fulfilmentRateProvenance: Provenance; // basis:'projected', source:'self-correcting-window'
};

export type ReliableAtpInput = {
  sku:              string;
  rawAtp:           number;     // integer units, same discipline as paise
  qcHold:           number;     // integer units
  damagedBlocked:   number;     // integer units
  reserved:         number;     // integer units (campaign + in-flight orders)
  scarcityReserve:  number;     // integer units (sale/surge gate addition -- Delta row 10)
  sourceInputs:     SourceReliabilityInputs;
};

export type ReliableAtpResult = {
  raw:              number;     // = rawAtp (for the phantom display)
  reliable:         number;     // guaranteed >= 0 by clamp
  phantom:          number;     // raw - reliable (the gap shown on M5 and Decision Terminal)
  phantomDriftRisk: 'LOW' | 'MEDIUM' | 'HIGH'; // see §1.4 below
  lines:            AtpLine[];  // breakdown, same pattern as MarginLine
  projectedInputs:  Provenance[]; // fed to deriveConfidence() -- keeps weakest-link intact
};

export type AtpLine = {
  label:      string;
  units:      number;   // positive = adds to reliable, negative = deducts
  provenance: Provenance;
};
```

The function signature follows landedMargin.ts exactly -- one pure function, all values integer units (not paise, but the same integer discipline), breakdown in lines with provenance, result is immutable.

```ts
export function computeReliableAtp(input: ReliableAtpInput): ReliableAtpResult
```

### 1.3 Provenance seam -- where projected inputs enter

This is the most important AI seam in the engine. Two inputs are projected and must carry Provenance:

| Input | Source at demo time | Production direction |
|-------|--------------------|--------------------|
| feed_age_risk | Seeded per-source constant (e.g., FBF=0.02, CHANNEL_3PL=0.18) | Feed-monitor measuring last sync delta |
| fulfilment_rate | Rolling window from self-correcting reliability (Delta row 4) | Realised fill rate over the last N orders |

These feed directly into `projectedInputs` on the result, which feeds `deriveConfidence()`. The weakest-link confidence propagates to the Fulfilment agent's Decision, which propagates to the routing tier. This chain is correct and must not be broken by any agent caching or overriding either input.

**P0 finding -- see section 6.1.**

### 1.4 Phantom drift classification

```ts
// phantomDriftRisk heuristic (deterministic, seeded inputs, no LLM):
//   HIGH   if QC_hold grew > 15% week-over-week (returns faster than QC throughput)
//   MEDIUM if QC_hold grew 5-15% week-over-week
//   LOW    otherwise
```

Drift is surfaced on M5 (Inventory) and the Decision Terminal rail. This is a display property; it does not feed the routing tier directly but informs when a seller should investigate.

### 1.5 Purity / testability

computeReliableAtp must be a pure function (no store reads, no async, no Date.now() inside). All time-dependent inputs (feed age, rolling window period) are passed in as numbers. This makes it testable with the same vitest pattern as landedMargin.test.ts -- one test file, exhaustive table of inputs, assert reliableAtp.test.ts.

---

## 2. Self-correcting source reliability (Delta row 4)

### 2.1 The rule -- deterministic, not a model

Self-correction is a **deterministic rule engine**, not a learned model or LLM call. It reads from the rolling window of fulfilment outcomes and writes back to the source's fulfilmentRate input. This is the Learn step of the Sense-Evaluate-Decide-Execute-Learn loop.

```ts
// src/lib/sourceReliability.ts

export type FulfilmentOutcome = {
  sourceId:   string;
  sku:        string;
  orderId:    string;
  attempted:  boolean;
  fulfilled:  boolean;
  at:         string; // IST
};

export type SourceReliabilityState = {
  sourceId:             string;
  windowSize:           number;  // configurable, e.g. last 50 orders
  outcomes:             FulfilmentOutcome[];  // capped at windowSize
  currentFulfilmentRate: number; // rolling fraction
  tier:                 'NORMAL' | 'DEGRADED' | 'SUSPENDED';
  downgradedAt?:        string;  // IST, present when tier != NORMAL
  restoredAt?:          string;
};

// Auto-downgrade: if rolling fulfilmentRate falls below threshold, tier -> DEGRADED
// Auto-restore: if rate recovers above restore threshold, tier -> NORMAL
export const DEGRADE_THRESHOLD  = 0.80; // configurable via Policy Engine
export const RESTORE_THRESHOLD  = 0.90; // hysteresis band prevents thrashing
export const SUSPENDED_THRESHOLD = 0.60; // below this, source is excluded from ATP entirely
```

### 2.2 How it feeds Reliable ATP

When tier is 'DEGRADED', the fulfilmentRate passed to ReliableAtpInput is the current rolling rate (e.g. 0.73), so `Raw x (1 - 0.73) = 27%` of raw is deducted. When tier is 'SUSPENDED', reliable = 0 for that source -- it cannot contribute to any promise. This is a one-way door (SPEC-HELM.md §8: "excluding stock from ATP" listed as never-auto-act). It routes to review, not auto-execute.

### 2.3 The Learn step / ledger integration

Each auto-downgrade or auto-restore creates a Decision (agentId: 'inventory', writeback: 'Inventory') routed to REVIEW (not AUTO) because tier change is consequential -- it affects all in-flight promises for that source. The ledger records predicted vs actual fill rate at window close. Confidence of the downgrade decision = deriveConfidence([fulfilmentRateProvenance], signalQuality) using the existing weakest-link engine.

**P1 finding -- see section 6.4.**

---

## 3. Promise-reliability allocation math (Delta row 8)

### 3.1 The Expected_cost formula

```
Expected_cost(node, source)
  = ShippingCost(node)
  + P(cancel | source) x TrueCancelCost(sku, order)
  + SplitCost(if_split_required)
```

Where:
- P(cancel | source) = 1 - fulfilmentRate(source) from the self-correcting window
- TrueCancelCost = the LTV-loaded cancellation cost from the extended landed-margin engine (Delta row 2, section 4 below)
- SplitCost = incremental shipping + handling for serving from two nodes

### 3.2 Fulfilment agent ranking contract

```ts
// src/lib/promiseAllocation.ts

export type AllocationCandidate = {
  nodeId:   string;
  sourceId: string;
  reliableAtp:   number;  // from computeReliableAtp()
  shippingCost:  number;  // paise
  expectedCost:  number;  // paise, computed per formula above
  provenance:    Provenance; // projected, fed to deriveConfidence
};

export type AllocationDecision = {
  primary:       AllocationCandidate;
  reserve?:      AllocationCandidate;  // the scarcity race: allocate 1, reserve 1
  splitRequired: boolean;
  splitReason?:  string;  // e.g. 'no single source has Reliable ATP >= qty'
  confidence:    number;  // weakest-link across all projected inputs
};
```

The agent ranks candidates by expectedCost ascending (cheapest expected outcome first). This is deterministic: same inputs, same rank, same Decision, every time. No LLM involvement in the ranking itself.

### 3.3 Scarcity race

Allocate from primary candidate (decrement Reserved in their AtpInput). If reliable >= qty at primary only after reserving from a second source, reserve 1 unit at the second source. This prevents two parallel promises consuming the same unit. The reserve is held for the source-confirm timeout window.

### 3.4 Source-confirm timeout cascade

```
source-confirm timeout (configurable, default 30 min):
  primary source confirms -> release reserve at secondary, proceed
  primary source does not confirm within window ->
    attempt secondary source
    if secondary also fails -> split decision routes to review (never auto-act)
```

Split-only-if-promise-holds: a split shipment is only proposed if both halves can meet the original SLA. If the combined SLA cannot be met, the Decision routes to review with the tradeoff (split-and-late vs cancel). This is a one-way door at the split-and-late boundary.

---

## 4. Cancellation true-cost extension to landed-margin (Delta row 2)

### 4.1 The extension -- same engine, new lines

The cancellation true-cost MUST extend computeLandedMargin(), not be re-derived separately. Three new lines are added conditionally when `cancelScenario: true` is passed:

```ts
export type CancelScenario = {
  isCancel:           boolean;
  csHandlingCostPaise: number;  // projected, from CS ops benchmark
  apologyVoucherPaise: number;  // projected, from retention policy config
  ltvErosionPaise:    number;   // projected = LTV x churn_rate_increment x cancelProbability
  ltvErosionProvenance: Provenance; // basis:'projected', confidence low (0.55-0.70 typical)
};
```

The new lines slot into the existing `lines: MarginLine[]` array:

| Label | Value | Provenance |
|-------|-------|------------|
| CS handling cost | -csHandlingCostPaise | projected, 'cs-ops-config' |
| Apology voucher | -apologyVoucherPaise | projected, 'retention-policy' |
| LTV erosion | -ltvErosionPaise | projected, 'ltv-model' |

The LTV erosion provenance will be projected with low confidence (0.55-0.70). This is correct and intentional: it will pull the weakest-link confidence of any Decision that uses it toward REVIEW tier. That is the right behavior -- a decision that relies on LTV erosion estimates should not auto-execute.

### 4.2 Why single engine, not re-derived

If cancellation cost is re-derived in the Fulfilment agent or the IPOR lens separately, the numbers will diverge when rate-card inputs change. The landed-margin engine is already the single source of truth for all Rs numbers; this extension preserves that invariant.

**P0 finding -- see section 6.2.**

---

## 5. Integrity verdict -- fused signal contract (Delta rows 6, 7)

### 5.1 The verdict contract

The integrity verdict (M10) fuses four signals. Each signal is seeded-as-real at demo time (no live model calls).

```ts
// src/lib/integrityVerdict.ts

export type SerialScanResult = {
  serialId:     string;   // from the barcoded flyer
  orderId:      string;
  scanEvents:   { at: string; location: string; event: string }[];
  chainComplete: boolean; // all expected scan points hit
};

export type PackingVideoResult = {
  videoId:          string;
  linkedOrderId:    string;
  itemMatch:        boolean;    // right SKU in frame
  quantityMatch:    boolean;    // correct qty
  conditionOk:      boolean;    // no visible damage
  confidence:       number;     // 0..1, seeded constant per video
  provenance:       Provenance; // basis:'projected', source:'packing-vision'
};

export type RobdResult = {
  returnId:       string;
  openBoxAt:      string; // IST
  condition:      'CLEAN' | 'DAMAGED' | 'WRONG_ITEM' | 'EMPTY_BOX';
  mediaAttached:  boolean;
  inspectorId:    string;
};

export type DimensionCheckResult = {
  sku:              string;
  measuredLcm:      number;
  measuredBcm:      number;
  measuredHcm:      number;
  measuredWeightGrams: number;
  catalogLcm:       number;
  catalogBcm:       number;
  catalogHcm:       number;
  catalogWeightGrams: number;
  mismatch:         boolean;   // true if any dim > 10% deviation from catalog
};

export type IntegrityVerdict = {
  orderId:         string;
  returnId?:       string;
  serialOk:        boolean;
  packingVideoOk:  boolean;
  robdClean:       boolean | null;  // null if not a return
  dimensionOk:     boolean;
  verdict:         'CLEAN' | 'FLAG' | 'FRAUD_TRIAGE';
  fraudSignals:    string[];  // human-readable reasons when verdict != CLEAN
  confidence:      number;    // weakest-link across all projected inputs
  autoProcessable: boolean;   // true if verdict=CLEAN AND robdClean AND confidence >= 0.90
  evidence:        Evidence[]; // fed directly to EvidenceDrawer
};
```

### 5.2 Verdict derivation rules (deterministic)

```
if (serialOk AND packingVideoOk AND dimensionOk AND (robdClean === true OR robdClean === null)):
  verdict = 'CLEAN'
  autoProcessable = confidence >= 0.90
elif (any signal is false but no strong fraud signal):
  verdict = 'FLAG' -- routes to review
else (wrong_item OR empty_box OR serial broken):
  verdict = 'FRAUD_TRIAGE' -- routes to escalate, never auto-act
```

The packing video confidence feeds deriveConfidence() via projectedInputs. A low-confidence video (e.g. 0.65) will drag the verdict confidence below AUTO threshold even when all signals pass -- correctly routing a borderline clean to REVIEW.

### 5.3 Seeded-as-real implementation

For the demo, the system seeds:
- One clean order with all signals passing and confidence 0.93 -> auto-processes
- One flagged order with packingVideoOk=false -> routes to review
- One ROBD fraud catch (empty_box) -> escalates

No live ML model is called. The PackingVideoResult is a seeded object in the seed layer. This is the correct approach -- the interface is locked now so a real vision model can be substituted by returning the same type.

**P1 finding -- see section 6.5.**

---

## 6. Reversibility tag + one-way-door routing (Delta row 3)

### 6.1 Decision contract extension

The existing DecisionOption type in src/types/decision.ts already has:

```ts
reversible: boolean;
```

But this field is currently used only in routeTier() as a condition for AUTO tier (must be true AND lowValue AND confidence >= 0.97). The v2 spec extends this: reversible: false ALONE must force routing away from AUTO, regardless of confidence. One-way doors must never auto-act even at 100% confidence.

### 6.2 routeDecision change

Current routeTier() code:

```ts
if (opt.confidence >= GATES.AUTO && opt.reversible && opt.lowValue) return 'AUTO';
```

This is already correct for the one-way-door intent (reversible=false blocks AUTO). But the spec (SPEC-HELM.md §8) also says one-way doors "always route to human review regardless of confidence." The current code falls through to ONE_TAP when reversible=false and confidence >= 0.90. That is wrong for one-way doors: ONE_TAP is still agent-driven with one human tap, but for a one-way door the human must see the full evidence drawer, not just tap.

Required change to routeTier():

```ts
// One-way doors: never AUTO, never ONE_TAP -- always REVIEW or ESCALATE
if (!opt.reversible) {
  return opt.confidence >= GATES.REVIEW ? 'REVIEW' : 'ESCALATE';
}
if (opt.confidence >= GATES.AUTO && opt.lowValue) return 'AUTO';
if (opt.confidence >= GATES.ONE_TAP) return 'ONE_TAP';
if (opt.confidence >= GATES.REVIEW) return 'REVIEW';
return 'ESCALATE';
```

**P0 finding -- this is a spec-level routing bug that must be fixed before v2 scaffolding.**

### 6.3 Reversibility on the Decision object

The Decision object currently does not carry a top-level reversibility field -- only DecisionOption does. For display in the EvidenceDrawer and the Decision Terminal rail, the Decision needs a derived field:

```ts
// Add to Decision type:
reversibility: 'REVERSIBLE' | 'ONE_WAY_DOOR';
// Derived as: if recommendedOption.reversible === false -> ONE_WAY_DOOR, else REVERSIBLE
```

The spec calls these "reversibility tags" on every action (SPEC-HELM.md §2 doctrine, §7 global behaviours). The UI must show this tag visibly in the drawer so a human reviewer can see why they are being asked to act.

---

## 7. AI integration seam inventory (lock now, do not retrofit)

These are the seams where projected / AI-produced inputs enter the deterministic engines. They must be locked before build so each one has a clear Provenance.source and the demo can seed them as realistic constants.

| Seam | Enters | Type | Provenance.source to lock now |
|------|--------|------|-------------------------------|
| feed_age_risk per source | ReliableAtpInput | projected, 0..1 | 'feed-monitor' |
| fulfilment_rate per source | ReliableAtpInput | projected, 0..1 | 'self-correcting-window' |
| PackingVideoResult.confidence | IntegrityVerdict | projected, 0..1 | 'packing-vision' |
| RobdResult.condition | IntegrityVerdict | recorded (not projected) | 'robd-inspection' |
| ltvErosionPaise in cancel scenario | LandedMargin | projected, 0..1 | 'ltv-model' |
| selectivity/demand for Selection Agent | AllocationCandidate | projected | 'demand-forecasting' |
| DimensionCheckResult from Vision | IntegrityVerdict | projected | 'vision-dims' |

**Rule for every seam:** if the input is projected, it MUST carry a Provenance with basis:'projected' and a confidence number. That confidence flows to deriveConfidence() and the weakest-link fires. No projected input may be hard-coded as measured.

---

## 8. Cross-cutting concerns

### 8.1 IPOR as a derived metric, not a new store

IPOR (Inventory Perfect-Order Rate) = fulfilled_as_promised / accepted. This is a derived metric computed over the ledger and order store, not a new store or a new engine. It should be computed as a selector (src/lib/selectors.ts pattern) over existing data, not persisted independently. Persisting it independently creates a drift risk between IPOR and the ledger.

### 8.2 Promise-Fallout lens -- mechanism attribution

The spec (SPEC-HELM.md §6 M12) lists the attribution mechanisms: phantom_stock, qc_blocked, source_oos, oversell, stale_feed, promise_date_miss. Each cancellation in the order store must carry a cancellation_mechanism field. This requires a schema change to the Order type:

```ts
// Add to Order type:
cancellationMechanism?: 'PHANTOM_STOCK' | 'QC_BLOCKED' | 'SOURCE_OOS' | 'OVERSELL' | 'STALE_FEED' | 'PROMISE_DATE_MISS';
```

This must be set at the time the cancellation occurs (in orderMachine.ts transitions to CANCELLED_PRE_SHIP and CANCELLED_POST_SHIP), not retroactively. Attribution cannot be reconstructed after the fact from the order state alone.

**P1 finding -- see section 6.6.**

### 8.3 MaaS tenant isolation and AI gates

The spec (SPEC-V2-DELTA.md row 12) requires tenant-aware confidence gates and IPOR per tenant. The Policy Engine must expose per-tenant gate overrides (a MaaS tenant may run tighter or looser gates). The routeTier() function must accept a policy context parameter rather than reading GATES as a module constant:

```ts
export function routeTier(
  opt: DecisionOption,
  guardrails: GuardrailFlag[],
  policy: PolicyContext  // tenant + seller-type aware thresholds
): RoutingTier
```

This is a non-breaking change if GATES defaults are used when no policy context is supplied.

### 8.4 Eval spec for AI-adjacent features

Per org standards (CLAUDE.md, SOP-IMPLEMENTATION-GATE.md), any AI-adjacent feature that updates a persistent artifact requires a minimum eval spec before Gate 5. For the demo (seeded data, no live LLM calls), the eval requirement is satisfied by the existing test discipline. However, two features in v2 are production-direction AI calls that must have eval specs named before the build starts:

| Feature | When an LLM will be live | Eval requirement |
|---------|--------------------------|-----------------|
| Packing-video analysis | Production | Format: IntegrityVerdict schema. Content: itemMatch/quantityMatch must reference the actual order SKU. Quality floor: confidence < 0.70 must always route FLAG, never CLEAN. |
| Dims from Vision | Production | Format: DimensionCheckResult schema. Content: L x B x H must be positive integers. Quality floor: mismatch flag triggers when any dim > 10% of catalog value. |

These are named now so they are not retrofitted when the production adapter is swapped in.

---

## P0 / P1 Contributions

### P0 -- Must resolve before ANY v2 scaffolding

| ID | Finding | Delta row | Fix |
|----|---------|-----------|-----|
| P0-1 | One-way-door routing bug in routeDecision.ts | Row 3 | routeTier() must exclude reversible=false from ONE_TAP tier, not just AUTO. Fix: add `if (!opt.reversible) return confidence >= GATES.REVIEW ? 'REVIEW' : 'ESCALATE'` as the first branch. One-line change; must be in before any v2 Decision is generated. |
| P0-2 | Cancellation true-cost must extend computeLandedMargin(), not be re-derived | Row 2 | Add CancelScenario parameter to computeLandedMargin(). If re-derived elsewhere, numbers will diverge when rate-card changes. The single-source-of-truth invariant is the most important architectural decision in v1; breaking it in v2 is a silent correctness bug. |

### P1 -- Must resolve before relevant v2 chunk build

| ID | Finding | Delta row | Chunk | Fix |
|----|---------|-----------|-------|-----|
| P1-1 | reliableAtp.ts must be a pure function with a test file | Row 1 | V2-A | Create reliableAtp.test.ts alongside reliableAtp.ts. One test per mechanism (qc_hold, damaged, feed_age, fulfilment_rate, scarcity_reserve, combined). Confirm phantom = raw - reliable in all cases. |
| P1-2 | feed_age_risk and fulfilment_rate must enter as Provenance-carrying inputs, not raw scalars | Row 1, 4 | V2-A | Both fields in ReliableAtpInput must be accompanied by Provenance objects. Never embed a projected scalar without its provenance -- this breaks the weakest-link chain. |
| P1-3 | SUSPENDED source tier is a one-way door and must route to REVIEW, not auto-execute | Row 4 | V2-A | The auto-downgrade to SUSPENDED is a guardrail-level event. Set reversible=false on the resulting Decision. Confirm it hits REVIEW tier, never AUTO. |
| P1-4 | cancellationMechanism field must be added to Order type and set in orderMachine.ts at transition time | Row 5 | V2-A | Schema change to Order type. Set the mechanism in the CANCELLED_PRE_SHIP / CANCELLED_POST_SHIP transitions. Attribution cannot be reconstructed retroactively. |
| P1-5 | IntegrityVerdict seeding must include one of each verdict class (CLEAN, FLAG, FRAUD_TRIAGE) | Row 7 | V2-B | Seed three orders: one autoProcessable, one FLAG routing to review, one FRAUD_TRIAGE routing to escalate. These must be reachable in the demo flow. |
| P1-6 | routeTier() must accept a PolicyContext for MaaS tenant-aware gate overrides | Row 12 | V2-C | Non-breaking: use existing GATES as default when no PolicyContext supplied. Ensures MaaS tenants can run different confidence thresholds without forking routeDecision.ts. |

---

## Decision contracts -- at a glance

### Reliable ATP interface (one-liner)

```ts
computeReliableAtp(input: ReliableAtpInput): ReliableAtpResult
// where ReliableAtpInput = { sku, rawAtp(int), qcHold(int), damagedBlocked(int), reserved(int), scarcityReserve(int), sourceInputs: { source, feedAgeRisk+Prov, fulfilmentRate+Prov } }
// and ReliableAtpResult = { raw, reliable(>=0), phantom(raw-reliable), phantomDriftRisk, lines[], projectedInputs[] }
```

### Self-correcting reliability state machine

```
fulfilmentRate < 0.80 (rolling window N) --> NORMAL -> DEGRADED (Decision: REVIEW, reversible=false)
fulfilmentRate < 0.60                    --> DEGRADED -> SUSPENDED (guardrail, REVIEW, reversible=false)
fulfilmentRate > 0.90 (window recovery)  --> DEGRADED -> NORMAL (Decision: REVIEW)
```

### Integrity verdict derivation (deterministic)

```
serial + video + dims + robd -> all CLEAN + confidence >= 0.90 -> autoProcessable
any signal fail, no fraud     -> FLAG -> REVIEW
wrong_item / empty_box / chain_broken -> FRAUD_TRIAGE -> ESCALATE
```

### One-way door routing fix

```ts
if (!opt.reversible) return opt.confidence >= GATES.REVIEW ? 'REVIEW' : 'ESCALATE';
// This line is missing from v1 routeTier(). Must be the first branch (before the AUTO check).
```

---

### AI Engineer verdict: CONDITIONAL PASS -- 2 P0s must be resolved before any v2 scaffolding; 6 P1s before their respective chunk builds.

The v2 delta is architecturally coherent. The Reliable ATP engine, self-correcting reliability, and integrity verdict are all specifiable as pure deterministic functions with the same discipline as the v1 landed-margin engine -- testable, single-source, provenance-carrying. The one-way-door routing bug (P0-1) is the only specification error in v1 code. The cancellation true-cost extension (P0-2) is the only single-source-of-truth risk in v2 design. Both are small fixes with large correctness consequences. Everything else is additive.

The single most important AI thing: every projected input (feed_age_risk, fulfilment_rate, packing-video confidence, LTV erosion) enters through a typed Provenance-carrying field and flows to deriveConfidence() via projectedInputs[]. If any one of these is hard-coded as measured, the weakest-link confidence chain breaks silently -- the system will auto-execute decisions it should route to review, and the seller will never know why.
