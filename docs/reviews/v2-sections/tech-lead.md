# Tech Lead Review -- Helm v2 Delta

**Reviewer:** Tech Lead
**Review date:** 2026-06-23
**Spec:** `docs/SPEC-HELM.md` (v2) + `docs/SPEC-V2-DELTA.md`
**Scope:** v2 delta only -- on top of the green v1 build (9/9 tests, typecheck clean, 41/41 routes).
**Stack in place:** Vite + React + TS strict (verbatimModuleSyntax) + Tailwind + Zustand, port 5180.

---

## 1. Delta overview -- what extends vs. what is net-new

The delta has three layers of technical work. Classifying them correctly sets the build sequence.

| Layer | Nature | Risk if sequenced wrong |
|---|---|---|
| **A. New engine** -- `reliableAtp.ts` | Net-new pure lib; mirrors `landedMargin.ts` pattern | If surfaces read raw stock before this engine exists, ATP promises are seeded incorrectly and must be reseeded |
| **B. Type surgery** -- `Decision.reversibility`, integrity verdict, `sellerType`, `tenantId` | Extends existing types; touches `decision.ts`, `domain.ts`, `ops.ts` | If done late, every seeded Decision must be retrofitted; if done first, extensions land cleanly on the existing 312-decision corpus |
| **C. Seed extension** -- 1P/3P/MaaS tenants, serial flyers, ROBD, phantom per mechanism, IPOR, Promise-Fallout | Extends `generate.ts` + `validate.ts` without breaking the `312 = 287/19/6` s1 invariant | If the invariant check is relaxed during seeding, the first thing that breaks is the headline the demo viewer reads on entry |

Principle 9 (foundational capabilities before additive features) applies directly: the Reliable ATP engine is the new spine layer for v2. Every v2 surface that touches inventory, allocation, or promise integrity calls it. Build it before any surface that reads stock.

---

## 2. Reliable ATP engine -- architecture

### 2.1 The engine contract

`reliableAtp.ts` should mirror `landedMargin.ts` exactly in shape: one pure deterministic function, integer arithmetic, no side effects, no store reads, tested before any surface imports it.

The formula from the spec:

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

Proposed type signature:

```typescript
// src/lib/reliableAtp.ts

export type ATPSource = {
  sourceId: string;
  feedAgeHours: number;       // how stale the feed is
  fulfilmentRate: number;     // rolling 0..1 (e.g. 0.94)
  isAutoDowngraded: boolean;  // set by self-correcting loop
};

export type ATPInput = {
  rawAtp: number;             // integer units
  qcHold: number;             // units blocked in QC
  damagedBlocked: number;     // units confirmed damaged
  reserved: number;           // units hard-reserved by confirmed orders
  scarcityReserve: number;    // units locked for a campaign / flash sale
  source: ATPSource;
};

export type ATPResult = {
  rawAtp: number;
  reliableAtp: number;        // always >= 0
  phantom: number;            // rawAtp - reliableAtp (the gap to surface)
  components: {
    qcHold: number;
    damagedBlocked: number;
    reserved: number;
    feedAgeDeduction: number;  // rawAtp x feed_age_risk
    fulfilmentDeduction: number; // rawAtp x (1 - fulfilmentRate)
    scarcityReserve: number;
  };
  sourceId: string;
  isDowngraded: boolean;
};

export function computeReliableAtp(input: ATPInput): ATPResult;
```

Critical invariants (enforce in tests):
- `reliableAtp >= 0` always (clamp at zero, never negative)
- `phantom = rawAtp - reliableAtp` (exactly; integer arithmetic)
- `components` sum equals `rawAtp - reliableAtp`

### 2.2 Feed-age risk function

The spec mentions "feed_age_risk(source)" without specifying a curve. Recommend a piecewise linear function as a named constant set (not magic numbers):

```typescript
// feed_age_risk: fraction of raw ATP to discount
// 0-2h: 0%  (fresh feed, no discount)
// 2-6h: 3%  (light staleness)
// 6-12h: 8% (moderate staleness)
// 12-24h: 15%
// >24h: 25% (stale feed, major discount)
export const FEED_AGE_RISK_PCT: [number, number][] = [
  [2, 0], [6, 3], [12, 8], [24, 15], [Infinity, 25]
];
export function feedAgeRisk(ageHours: number): number { ... }
```

This is a configurable business rule, not a hard-coded formula -- same pattern as `rateCard.ts`.

### 2.3 Self-correcting source reliability

The spec calls for auto-downgrade / auto-restore over a rolling window. This is a Learn-loop side effect, not part of the ATP computation itself. The simplest correct implementation:

```typescript
// src/lib/sourceReliability.ts
export type SourceReliabilityRecord = {
  sourceId: string;
  windowFulfilments: number[];  // last N fulfilment outcomes (1=success, 0=fail)
  windowSize: number;           // e.g. 30 orders
  downgradeThreshold: number;   // e.g. 0.85 (auto-downgrade if rate falls below)
  restoreThreshold: number;     // e.g. 0.92 (auto-restore when rate recovers)
  isDowngraded: boolean;
};

export function evaluateSource(r: SourceReliabilityRecord): SourceReliabilityRecord;
```

This record lives in the seed (`World.sourceReliability`) and is updated by the Learn side of the loop. For the demo, seed one source with an already-downgraded state and the rolling window showing the recovery trajectory.

---

## 3. Type surgery -- what to extend and how

### 3.1 `Decision.reversibility` (extends `decision.ts`)

The v1 `DecisionOption` already has `reversible: boolean`. The v2 delta requires a top-level `reversibility` tag on the Decision itself (for the drawer header and the one-way-door routing rule).

```typescript
// decision.ts additions

export type ReversibilityTag =
  | 'reversible'       // can be undone; tune freely; auto-execute within gates
  | 'one_way';         // irreversible; always routes to human regardless of confidence

// Extend the existing Decision type:
// Add: reversibility: ReversibilityTag;

// One-way door guardrail flags (spec section 7):
// These already exist in GuardrailFlag as 'store_offline' | 'bulk_deactivation' | 'floor_breach'.
// Add three more:
//   'exclude_from_atp'      -- excluding stock from reliable ATP
//   'payout_penalty_policy' -- seller payout-penalty policy
// These always force routingTier -> REVIEW regardless of confidence.
```

The `routeDecision.ts` guardrail must be extended to also check `decision.reversibility === 'one_way'` and force to REVIEW. One-way-door routing is a doctrine guarantee, not a confidence calculation.

### 3.2 Integrity verdict (extends `ops.ts`)

The integrity verdict is a typed record fusing serial scan + packing video + ROBD + L/B/H. It belongs in `ops.ts` alongside `Claim` and `SellerReturn`.

```typescript
// ops.ts additions

export type IntegrityVerdict =
  | 'clean'            // all four signals pass
  | 'flagged'          // one or more signals fail; routes to review
  | 'auto_process';    // ROBD-clean return; auto-restocks + reverses payout

export type ShipmentIntegrity = {
  orderId: string;
  serialId: string;              // barcode on the flyer
  packingVideoPresent: boolean;
  packingVideoVerdict: 'pass' | 'mismatch' | 'missing';
  robdVerdict: 'resalable' | 'damaged' | 'fraud' | 'pending' | null;
  lbhMatch: boolean;             // L/B/H at pick matches catalog
  lbhDeltaPct: number;           // % deviation if mismatch
  verdict: IntegrityVerdict;
  integrityScore: number;        // 0..100 composite
  flaggedAt?: string;
};

// Extend SellerReturn to carry the integrity record:
// Add: integrity?: ShipmentIntegrity;
```

### 3.3 Seller type and tenant plumbing (extends `domain.ts`)

```typescript
// domain.ts additions

export type SellerType = '1P' | '3P';

export type Tenant = {
  tenantId: string;
  name: string;
  brandColor: string;       // hex, for MaaS branding
  logoUrl?: string;
  commissionModel: 'standard' | 'zero_pct';  // 0%-commission config
  policySetId: string;      // which policy set this tenant runs
  ipor?: number;            // IPOR per tenant (0..1)
};

// Extend Seller:
// Add: sellerType: SellerType;
// Add: tenantId: string;  // 'helm-default' for the native tenant
```

The persona switcher already supports multiple sellers (`setActiveSeller`). Extending it to tenants means adding `activeTenantId` to the Zustand state and filtering sellers by tenant in the switcher. Minimal churn: one new state field, one new action, one new switcher panel in `AppShell`.

### 3.4 IPOR and Promise-Fallout types (extends `domain.ts`)

```typescript
// domain.ts additions

export type FalloutMechanism =
  | 'phantom_stock'
  | 'qc_blocked'
  | 'source_oos'
  | 'oversell'
  | 'stale_feed'
  | 'promise_date_miss';

export type PromiseFalloutEvent = {
  falloutId: string;
  orderId: string;
  sellerId: string;
  mechanism: FalloutMechanism;
  financialImpactPaise: Money;    // landed-margin lost on this cancellation
  ltcExposurePaise: Money;        // LTV-loaded true cancel cost
  firstTimeBuyer: boolean;        // churn exposure flag
  preventable: boolean;           // would the policy have blocked it?
  at: string;
};

export type IporMetric = {
  sellerId: string;
  tenantId: string;
  windowStart: string;
  windowEnd: string;
  accepted: number;
  fulfilledAsPromised: number;
  ipor: number;                   // fulfilledAsPromised / accepted, 0..1
  byMechanism: Record<FalloutMechanism, number>;  // count per mechanism
};
```

---

## 4. Seed extension -- how to extend without breaking `312 = 287/19/6`

### 4.1 The invariant is load-bearing

The `validateSeedConsistency` check enforces:
- `s1.total === 312`, `s1.auto === 287`, `s1.oneTap === 19`, `s1.needYou === 6`
- settlement `gross - fees = net` to the paisa
- decision recommended option exists
- ledger precision in [0, 100]

These must not be touched. New v2 data goes into new fields on existing entities and new entity arrays in `World`.

### 4.2 What to add to `World`

```typescript
// generate.ts -- extend the World type

export type World = {
  // --- existing ---
  sellers: Seller[];
  skus: Sku[];
  orders: Order[];
  returns: SellerReturn[];
  claims: Claim[];
  settlements: Settlement[];
  notifications: Notification[];
  events: SenseEvent[];
  decisions: Decision[];
  ledger: LedgerEntry[];

  // --- v2 additions ---
  tenants: Tenant[];                              // V2-C
  serialFlyers: SerialFlyer[];                    // V2-B
  shipmentIntegrity: ShipmentIntegrity[];         // V2-B
  sourceReliability: SourceReliabilityRecord[];   // V2-A
  falloutEvents: PromiseFalloutEvent[];            // V2-A
  iporByTenant: IporMetric[];                     // V2-A / V2-C
};
```

Extending `World` with new arrays does not change the shape of `decisions[]` or `sellers[]`, so the `todayCounts` selector and the `312 = 287/19/6` check are unaffected.

### 4.3 New seed invariants to add to `validate.ts`

These should be added as additional checks in `validateSeedConsistency`:

```typescript
// Phantom invariant: phantom = raw - reliable (per SKU in the ATP table)
for (const atpRow of computedAtpTable) {
  if (atpRow.phantom !== atpRow.rawAtp - atpRow.reliableAtp) {
    throw new Error(`ATP phantom mismatch for SKU ${atpRow.skuId}`);
  }
}

// IPOR in [0, 1]
for (const m of w.iporByTenant) {
  if (m.ipor < 0 || m.ipor > 1) {
    throw new Error(`IPOR out of range for tenant ${m.tenantId}: ${m.ipor}`);
  }
  if (m.accepted < m.fulfilledAsPromised) {
    throw new Error(`IPOR numerator > denominator for ${m.tenantId}`);
  }
}

// Fallout events reference valid orders
const orderIds = new Set(w.orders.map(o => o.orderId));
for (const f of w.falloutEvents) {
  if (!orderIds.has(f.orderId)) {
    throw new Error(`FalloutEvent ${f.falloutId} references unknown order ${f.orderId}`);
  }
}

// Serial flyers reference valid orders
for (const flyer of w.serialFlyers) {
  if (!orderIds.has(flyer.orderId)) {
    throw new Error(`SerialFlyer ${flyer.serialId} references unknown order ${flyer.orderId}`);
  }
}
```

### 4.4 Additive changes to existing seed entities

Existing `Sku` needs two new optional fields to support the ATP display:

```typescript
// Extend Sku (optional so existing construction code compiles without changes):
// Add: qcHold?: number;        // units in QC hold
// Add: damagedBlocked?: number; // units confirmed damaged
```

These default to 0 if absent, so the existing 36 SKUs (3 sellers x 12) are unaffected. The v2 seed pass populates them for the demonstration phantom scenarios.

Existing `Seller` needs `sellerType` and `tenantId`:

```typescript
// Extend Seller:
// Add: sellerType: SellerType;  -- '3P' for s1/s2, '1P' for the new v2 seller
// Add: tenantId: string;        -- 'helm-default' for s1/s2/s3; 'maas-tenant-1' for new tenant
```

Because these are required fields (not optional), every existing `sellers` construction call in `generate.ts` must be updated to add `sellerType: '3P'` and `tenantId: 'helm-default'`. This is a mechanical but non-optional change -- TypeScript strict mode will surface every missed construction site at compile time.

### 4.5 Seeding the cancellation true cost in the landed-margin engine

The v2 doctrine adds: "cancellation/oversell is priced at its LTV-loaded true cost." This requires extending `computeLandedMargin` or adding a sibling function.

Recommendation: sibling function, not extension. The existing engine is tested and invariant-guarded. A new pure function preserves that:

```typescript
// src/lib/landedMargin.ts -- add:

export type CancellationTrueCost = {
  lostContributionPaise: Money;  // the landed margin that was not captured
  csHandlingPaise: Money;        // fixed per-cancel CS cost
  apologyVoucherPaise: Money;    // cost of the apology mechanism
  ltcErosionPaise: Money;        // LTV erosion (projected, tagged as such)
  totalTrueCostPaise: Money;     // sum of all four
};

export function cancellationTrueCost(
  lm: LandedMargin,            // the margin that would have been earned
  csHandlingPaise: Money,
  apologyVoucherPaise: Money,
  ltvErosionPct: number,       // fraction of LTV to charge (0..1)
  lifetimeValuePaise: Money,   // projected, tagged
): CancellationTrueCost;
```

This lets `Promise-Fallout` display the full true cost with provenance (LTV erosion is `projected`; CS handling is `measured`) without modifying the settlement tie-out.

---

## 5. Proposed new files

| File | Nature | What it is |
|---|---|---|
| `src/lib/reliableAtp.ts` | Pure engine | ATP formula; mirrors `landedMargin.ts` pattern |
| `src/lib/sourceReliability.ts` | Pure util | Evaluate source reliability over rolling window |
| `src/lib/feedAgeRisk.ts` | Pure util | Feed-age -> risk% lookup (or inline in reliableAtp.ts if small) |
| `src/types/integrity.ts` | Types | `ShipmentIntegrity`, `IntegrityVerdict`, `SerialFlyer` |
| `src/types/tenant.ts` | Types | `Tenant`, `SellerType` |
| `src/types/ipor.ts` | Types | `IporMetric`, `FalloutMechanism`, `PromiseFalloutEvent` |
| `src/lib/reliableAtp.test.ts` | Tests | ATP tie-out, phantom invariant, clamp-at-zero |
| `src/lib/cancellationCost.test.ts` | Tests | True-cost calc, provenance tagging |

Extended (not new):
- `src/types/decision.ts` -- `ReversibilityTag`; extend `GuardrailFlag`; extend `Decision`
- `src/types/domain.ts` -- `SellerType`, `FalloutMechanism`, `IporMetric`, `PromiseFalloutEvent`
- `src/types/ops.ts` -- `ShipmentIntegrity`, `SerialFlyer`, extend `SellerReturn`
- `src/lib/routeDecision.ts` -- one-way-door check
- `src/lib/landedMargin.ts` -- `cancellationTrueCost` sibling
- `src/seed/generate.ts` -- extend `World`; add v2 entity seeds
- `src/seed/validate.ts` -- add new invariants
- `src/store/useStore.ts` -- `activeTenantId`, `setActiveTenant`, v2 arrays in state

---

## 6. New surfaces -- `§12` routing recommendations

| Surface | Recommended route | Reuses |
|---|---|---|
| **Selection & Assortment Opportunity** (§12A) | `/growth/selection` (sub-route of existing `/growth`) | `EvidenceDrawer`, `GroupedList`, existing Growth surface shell |
| **Seller Playground** (§12B) | `/simulate/playground` (sub-route of existing `/simulate`) | `Simulate` shell; extends the war-room pattern |
| **Seller Re-engagement** (§12C) | New surface `/re-engagement` or `/m/m32` | `GroupedList` for drop-off cohorts; new resume mechanic |
| **Trust & Quality Provenance** (§12D) | `/m/m10` extension (Claims) + new `/provenance/:orderId` detail route | `EvidenceDrawer` for the immutable ledger view |
| **Ads optimizer refinements** (§12E) | `/m/m13` extension (existing Ads surface) | Existing Ads surface |
| **Segmentation + SHI + Seller P&L** (§12F) | SHI on `/console`; Seller P&L on `/growth` (Owner view); Segmentation on `/console` | Console + Growth shells already exist |

The drawer and `GroupedList` reuse is the right call for all six: `EvidenceDrawer` is already the universal right-panel for any review-first action. Selection recommendations (§12A) and Playground scenarios (§12B) are decisions routed through `buildDecision` -> `routeDecision`, same as every other agent action.

---

## 7. Anti-regression strategy

### 7.1 The 9/9 existing tests must remain green

The existing tests cover:
- `landedMargin.test.ts` (3 cases: tie-out, qty scaling, return propensity ordering)
- `orderMachine.test.ts` (3 cases: happy path, illegal transitions, terminal states)
- `validateSeedConsistency` (inferred from the invariant check; run at startup)

None of the v2 type extensions touch `computeLandedMargin` or `TRANSITIONS`. The tests should remain green after type surgery if:
1. New fields on `Seller` have TypeScript defaults or are non-optional with all construction sites updated.
2. New fields on `Decision` are optional (`reversibility?: ReversibilityTag`) or added to all 312 seeded decision constructions.

Recommendation: make `reversibility` required on `Decision` (it is load-bearing doctrine, not optional metadata) but use a migration helper in `mkDecision` to default it to `'reversible'` for all existing constructions. This way the invariant check still passes and the type is non-optional from the start.

### 7.2 New tests to add before the v2 build

These tests guard the new engines and should be written before scaffolding surfaces:

```
reliableAtp.test.ts
  T1: phantom = rawAtp - reliableAtp (exactly, integer)
  T2: reliableAtp is always >= 0 even when deductions exceed rawAtp
  T3: a fully fresh feed (0h age) with no holds = rawAtp - reserved
  T4: a downgraded source produces lower reliableAtp than the same source un-downgraded

cancellationCost.test.ts
  T1: totalTrueCostPaise = sum of all four components
  T2: ltcErosionPaise provenance.basis === 'projected'
  T3: lostContributionPaise equals lm.netPaise of the cancelled order

ipor.test.ts (unit)
  T1: ipor = fulfilledAsPromised / accepted (fraction, not pct)
  T2: ipor === 1.0 when zero fallouts
  T3: ipor === 0 when all orders fall out

allocation.test.ts (unit)
  T1: promise-reliability allocation never promises more than reliableAtp
  T2: scarcity race reduces reliableAtp for subsequent orders in the same window
```

### 7.3 The 41/41 route smoke test

The v2 delta adds surfaces (Playground, Re-engagement, Provenance, SHI in Console, Seller P&L in Growth). Each new route must be added to `scripts/smoke.mjs` before the chunk is marked done.

---

## 8. Sequencing -- which chunk is load-bearing

The correct order directly parallels how `landedMargin.ts` was the v1 spine: **`reliableAtp.ts` is the v2 spine.**

### V2-A -- Promise-Integrity Core (must go first)

This is the load-bearing chunk. Everything else reads Reliable ATP.

Critical path within V2-A:
1. `reliableAtp.ts` + tests (S, before any surface)
2. Type surgery: `ReversibilityTag` on `Decision`; `GuardrailFlag` extension; `SellerType`/`tenantId` on `Seller` (M, compile-time safety from the start)
3. `cancellationTrueCost` sibling in `landedMargin.ts` + test (S)
4. Seed extension: `World` new arrays, new `validate.ts` invariants, phantom-per-mechanism scenarios (M)
5. `sourceReliability.ts` + seed one downgraded source (S)
6. IPOR + Promise-Fallout types + seed data + `validate.ts` invariants (M)
7. Surface: phantom on M5 Inventory + Decision Terminal rail (S -- just reads the new ATP engine)
8. Surface: IPOR + Fallout lens on M12 Health (M)

Only after V2-A is green with all new tests passing should V2-B begin.

### Build order for remaining chunks

| Chunk | Load-bearing dependency | Risk |
|---|---|---|
| **V2-B** (First-Mile integrity) | `ShipmentIntegrity` type + seed flyers + ROBD | Depends on V2-A types being stable |
| **V2-C** (1P/3P/MaaS) | `Tenant` type + `tenantId` on `Seller` | `Seller` type surgery happens in V2-A; V2-C is just the UI threading |
| **V2-D** (Ads refinements) | None -- extends existing M13 | Can be done in parallel with V2-B/C if types are stable |
| **V2-E** (Growth layer) | V2-A (IPOR for SHI), V2-C (per-tenant segmentation) | §12F needs IPOR; §12A-D are standalone |

---

## 9. Technical risk register

```
Risk R1: `reliableAtp.ts` negative-ATP edge case
  Likelihood: Medium (deductions can exceed rawAtp for damaged/empty bins)
  Impact: High -- a negative reliable ATP surfaced as a promise breaks the demo
  Mitigation: `Math.max(0, ...)` clamp in the engine + T2 test above enforces it
  Residual: Low

Risk R2: Seller type surgery breaks existing `generate.ts` construction sites
  Likelihood: High (required `sellerType` field will surface at 3 construction sites)
  Impact: Low if caught at compile time -- TypeScript strict will flag all sites
  Mitigation: add `sellerType` as required, run typecheck immediately after; fix all 3 sites
  Residual: Low

Risk R3: `312 = 287/19/6` invariant drift during seed extension
  Likelihood: Medium (tempting to add v2 decisions to s1's today bucket)
  Impact: High -- the headline the demo viewer sees first breaks
  Mitigation: all v2 seeded decisions belong to `s4` (the new 1P/MaaS seller) or to s1 but
    with `createdAt` outside the 24h today window; never add to the 312 without updating all
    four counters in `validate.ts` simultaneously
  Residual: Low if discipline holds

Risk R4: One-way-door routing not enforced by routeDecision
  Likelihood: Medium (easy to seed reversibility='one_way' but forget to check it in routeTier)
  Impact: High -- doctrine guarantee fails silently; the demo shows auto-execution of things
    the spec says must never auto-act
  Mitigation: extend `routeTier` to check `decision.reversibility` before the confidence gates;
    add a test: reversibility='one_way' + confidence=0.99 + lowValue=true -> 'REVIEW' not 'AUTO'
  Residual: Low

Risk R5: LandedMargin engine touched for cancellationTrueCost and diverges from settlement tie-out
  Likelihood: Low (recommendation is a sibling function, not a modification)
  Impact: High if the existing engine is modified -- the settlement `gross-fees=net` invariant breaks
  Mitigation: sibling function only; the existing `computeLandedMargin` is NOT modified
  Residual: Low

Risk R6: Promise-Fallout LTV erosion presented as measured truth
  Likelihood: Medium (easy to hard-code a number without provenance)
  Impact: Medium -- contradicts the "never fake precision" doctrine
  Mitigation: `ltcErosionPaise` must carry `Provenance.basis = 'projected'` with a confidence
    score; test T2 above enforces this
  Residual: Low

Risk R7: MaaS tenant persona switcher conflicts with existing seller switcher
  Likelihood: Low (additive state in Zustand; `activeTenantId` does not replace `activeSellerId`)
  Impact: Medium -- if the switcher filters sellers by tenant incorrectly, tenant demos break
  Mitigation: add `activeTenantId` as a sibling field; the seller list displayed = sellers
    where `tenantId === activeTenantId`; test the filter logic before building the UI
  Residual: Low
```

---

## 10. What extends cleanly vs. what is net-new friction

| Item | Assessment |
|---|---|
| Reliable ATP engine | Clean add -- mirrors landedMargin.ts pattern; no existing code changes |
| `ReversibilityTag` on Decision | One surgery point; 312 decisions need the field; use `mkDecision` default |
| Integrity verdict types | Clean add to `ops.ts`; new arrays in World |
| `sellerType` / `tenantId` on Seller | Required field surgery; 3 construction sites in generate.ts |
| `cancellationTrueCost` | Sibling function; no risk to the existing engine |
| Self-correcting source reliability | New file; no existing code touched |
| IPOR + Fallout | New types + new World arrays; new validate.ts invariants |
| Tenant persona switcher | One new Zustand field + one new switcher panel |
| §12 surfaces | New routes + new surfaces; high reuse of EvidenceDrawer/GroupedList |
| One-way-door routing in routeDecision | One-line extension + one new test |

The highest-friction item is `sellerType: SellerType` as a required field on `Seller`. TypeScript strict mode will find all three missed construction sites immediately. This is a feature, not a risk -- it means the surgery cannot be done partially.

---

## 11. ADR

```
ADR-V2-001: Reliable ATP as a second pure engine, not an extension of landedMargin.ts
Date: 2026-06-23
Status: Proposed

Context:
The v2 spec adds Reliable ATP as a second shared intelligence layer. Two implementation paths:
(A) Extend computeLandedMargin() to accept an ATP input and return ATP alongside margin.
(B) Build reliableAtp.ts as a standalone pure function that mirrors landedMargin.ts.

Decision: Option B -- standalone engine.

Rationale:
The landed-margin engine's invariant is tested and settlement-guarded. Merging ATP into it
adds a second domain (inventory truth) to a function that is already the settlement
reconciliation source of truth. The two domains have different inputs, different rates,
and different provenance patterns. Keeping them separate preserves the existing 3-test
test suite for landedMargin.ts without modification. Option A would require touching
a tested, invariant-guarded function and re-running settlement validation for every ATP
change -- high risk, no benefit.

Runner-up: Option A.
Against: merging two domains into one function; damages the settlement tie-out guarantee;
complicates testing; violates single-responsibility.

Consequences:
  Positive: landedMargin.ts tests unchanged; reliableAtp.ts independently testable;
    both engines callable in the same expression without coupling.
  Negative: two files to maintain vs one. Acceptable tradeoff.
  Risks: a surface imports rawAtp directly instead of reliableAtp. Mitigate: name the
    field reliableAtp in the store and never expose rawAtp to the UI directly.
```

---

### Technical feasibility verdict: GREEN

The v2 delta slots into the existing architecture cleanly. Every piece either mirrors an existing pattern (`reliableAtp.ts` mirrors `landedMargin.ts`) or extends an existing type with a TypeScript-enforced surgery (`Decision.reversibility`, `Seller.sellerType`). The `312 = 287/19/6` invariant is safe as long as v2 decisions belong to new sellers or sit outside the today window. The one-way-door routing extension to `routeDecision.ts` is a single conditional check. No existing tested code needs to be modified -- only extended or supplemented.

---

## P0 contributions (before any v2 scaffolding)

**P0-1: Build and test `reliableAtp.ts` before any v2 surface reads inventory.**
Same logic as why `landedMargin.ts` was built first in v1. Every v2 surface that touches ATP will read this engine. If it is built after surfaces, the surfaces will read raw stock, the phantom gap will be wrong, and the Promise-Integrity doctrine will be violated in the demo. Four tests minimum: tie-out, clamp-at-zero, downgraded source, fresh feed.

**P0-2: Add `reversibility: ReversibilityTag` to `Decision` and update `routeDecision.ts` before any v2 decisions are seeded.**
The one-way-door guarantee is a core doctrine claim. If reversibility is added late, 312 seeded decisions must be retrofitted. If it is added early (defaulting to `'reversible'` in `mkDecision`), the retrofit is automatic. More critically: `routeTier` must check `reversibility === 'one_way'` before the confidence gates, or one-way decisions will silently auto-execute at >= 97%.

**P0-3: Extend `validate.ts` with the phantom invariant and IPOR range checks before the seed extension begins.**
Adding new world arrays without new invariants means broken seed data will not be caught until a reviewer drills into a surface and finds phantom = -14 or IPOR = 1.7. The invariants are cheap to add; the debugging cost if they are absent is high.

---

## P1 contributions (before the relevant chunk)

| # | Finding | Before chunk |
|---|---|---|
| P1-1 | `Seller.sellerType` and `Seller.tenantId` are required fields -- update all 3 construction sites in `generate.ts` at the same time as the type surgery (compile-time enforcement will surface them) | V2-A |
| P1-2 | `cancellationTrueCost` must tag `ltcErosionPaise` as `provenance.basis = 'projected'` -- a test enforces this before Promise-Fallout is seeded | V2-A |
| P1-3 | `ShipmentIntegrity.verdict = 'auto_process'` (clean ROBD) must flow through `routeDecision` and produce an `AUTO_EXECUTED` decision -- not a UI shortcut bypass | V2-B |
| P1-4 | The unified pickup tasklist (M7) reads `reliableAtp`, not `sku.stock` -- verify this at the component level before V2-B is marked done | V2-B |
| P1-5 | Promise-reliability allocation: seeded `Expected_cost = shipping + P(cancel) x trueCancelCost + split` -- `trueCancelCost` must use `cancellationTrueCost`, not a hardcoded number | V2-B |
| P1-6 | All §12 surfaces produce decisions via `buildDecision` -> `routeDecision` -- no §12 surface may present a recommendation as fact without it passing through the router | V2-E |
| P1-7 | `scripts/smoke.mjs` must be extended to cover all new routes before each v2 chunk is committed as done | Each chunk |
| P1-8 | Seller P&L (§12F) rolls up from the landed-margin engine -- verify that the P&L totals reconcile to `settlements` + `ledger` (same discipline as the v1 settlement tie-out) | V2-E |
