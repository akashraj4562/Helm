# Tech Lead Review — SCALE (Smart Courier Allocation Engine)

**Reviewer:** Tech Lead
**Review date:** 2026-06-23
**Spec:** `docs/SPEC-SCALE.md` (v3 pillar)
**Scope:** SCALE net-new delta on top of the green V2-C + V2-E build
  (19/19 tests, 41/41 routes, typecheck clean, `s1 Today = 312/287/19/6` invariant intact).
**Stack:** Vite + React + TS strict + Tailwind + Zustand, port 5180.

---

## Verdict: CONDITIONAL PASS

SCALE is architecturally well-positioned. The spec correctly identifies the existing spine —
`allocation.ts`, `sourceRegistry.ts`, `buildDecision.ts`, `routeDecision.ts`, `landedMargin.ts` —
and SCALE docks into it rather than forking it. The engine pattern, the decision contract, and the
ledger reuse are all sound. However four issues must be resolved before a single line of build code
is written. A fifth concern (scope realism) should be resolved in the build plan, not deferred to
implementation.

---

## 1. Answer to Open Q1 — Engine boundary

**Recommendation: keep `courierEngine.ts` as a separate module, composed by the Fulfilment agent.
Do not extend `allocation.ts`.**

`allocation.ts` is a 50-line pure function with one job: rank ATP sources by
`Expected_cost = shipping + P(cancel) × true_cancel_cost`. It produces an `Allocation` — a verdict
over sources. SCALE needs a second-stage verdict over couriers given a chosen source. These are
conceptually sequential but structurally independent: the source question is "who has reliable
stock?"; the courier question is "who can carry it, at what true landed cost, given lane, payment
mode, and SKU sensitivity?"

Merging them into a two-stage `allocation.ts` creates a function that has two reasons to change:
source reliability changes (v2 scope) and courier performance changes (SCALE scope). That is a
single-responsibility violation. It also makes the source-stage tests brittle: 3 tests currently
cover `planAllocation` cleanly; a combined function would require courier fixture data in every
source-allocation test, doubling the setup cost with zero benefit.

The correct composition: the Fulfilment agent calls `planAllocation` for the source, then calls
`recommendCourier(order, merchantCfg)` from `courierEngine.ts` with the resolved order fields.
`courierEngine.ts` follows the `sourceRegistry.ts` pattern exactly: a registry of real-illustrative
couriers, a pure scoring function over `(zoneClass, paymentMode, sensitivity)`, an
`expectedLandedCost` that reuses `cancellationTrueCost` + adds RTO/breach/damage terms. The
Fulfilment agent holds both results and builds a single routing Decision that shows both the source
rationale and the courier rationale in the evidence panel. The `EvidenceDrawer` already renders
multi-item evidence lists — nothing new is needed there.

**Runner-up (rejected):** two-stage `planAllocation(order, sources, couriers, merchantCfg)`.
Against: one function, two reasons to change; source tests need courier fixtures; `allocation.ts`
grows from 50 to ~200 lines; the prior three tests break silently (they pass `undefined` for
couriers unless updated). The composition approach at the agent layer is the cheaper, more
maintainable design.

---

## 2. Must-fix issues (P0 — before any build code)

### P0-1: `AgentId` union must be extended before `buildDecision` is called for courier routing

`AgentId` in `src/types/decision.ts` is currently:
```
'listing' | 'pricing' | 'inventory' | 'fulfilment' | 'returns' |
'finance' | 'logistics' | 'growth' | 'health' | 'compliance' | 'voc'
```

The spec assigns routing decisions to `agentId: 'logistics'` with
`domainLabel: 'Logistics / courier (SCALE)'`. `'logistics'` already exists in the union — good.
But the `agentDomain` map in `generate.ts` resolves it to `'Logistics / NDR-RTO'`. This must be
updated before seeding routing decisions or the domain label will be wrong in every seeded Decision.
This is a one-line change, but it is a **typed constant** — missing it is a silent error, not a
compile error, because the record maps to `string`. Add a test assertion that
`agentDomain['logistics']` resolves to the expected string, or the discrepancy will only surface
when a reviewer reads the drawer.

### P0-2: `zoneClass` must be derived, not stored — and the derivation must be a named pure function

The spec adds `Order.zoneClass: ZoneClass` (`metro | tier2 | tier3`). `Order` already carries
`pincode` and `zone` (`LOCAL | ZONAL | NATIONAL`). Adding `zoneClass` as a stored field creates a
redundant derived value: if someone seeds an order with `pincode: '560001'` (Bengaluru, `ZONAL`)
but `zoneClass: 'tier3'`, no validator will catch it. The mismatch will silently produce wrong
courier scores.

**Fix:** make `zoneClass` a computed property derived from `pincode` via a named pure function
`zoneClassFor(pincode: string): ZoneClass` in a new `src/lib/pincode.ts` or as a named export from
`courierEngine.ts`. The function can use a simple lookup table (metro pincodes → 'metro', tier-2
cities → 'tier2', rest → 'tier3'). Store it on `Order` only if it must be serialized for
performance (it should not be — it is a fast lookup). The existing `Order.zone` field is sufficient
for `shippingPaise` today; `zoneClass` is strictly a courier-scoring input and should be computed
on demand from `pincode`.

### P0-3: `scanTimeline` on Order is under-specified and risks becoming a display-only field

The spec adds `Order.scanTimeline` (creation/pickup/hub/OFD/delivery flags). The existing
`Order.flyer.hubWeightGrams` already records the hub scan. If `scanTimeline` is a separate field
object with duplicate timestamp fields, it will diverge from `orderMachine.ts` state transitions
over time. The `orderMachine.ts` guards all legal transitions; any state the machine has advanced
through is a known fact.

**Fix:** `scanTimeline` should be a computed view derived from `Order.state` and `Order.placedAt`,
not a separate stored object. Define:
```typescript
type ScanTimeline = {
  created: string;    // = Order.placedAt
  pickup?: string;    // set when state reaches HANDED_OVER
  hub?: string;       // set when state reaches HUB_SCAN
  ofd?: string;       // set when state reaches OUT_FOR_DELIVERY
  delivered?: string; // set when state reaches DELIVERED
};
```
as a selector `scanTimelineFor(order: Order): ScanTimeline` that reads from the order's `state`
and the existing timestamp fields. This prevents a scenario where `state === 'DELIVERED'` but
`scanTimeline.delivered` is undefined because someone forgot to set it at seed time. The
`slaBreachRisk` engine then takes this computed view as input.

### P0-4: The `312` invariant is fragile to D2C seller addition — seed construction must be explicit

The spec adds a D2C merchant (a 5th seller, beyond the current 4). `validate.ts` line 46 checks:
```
s1.total === 312 || s1.auto !== 287 || s1.oneTap !== 19 || s1.needYou !== 6
```
This only checks `s1`. A D2C seller `s5` will have its own today count. The seed for `s5`'s
decisions must use the same `bulkToday` + `reviewExtras` construction pattern as `s2`, `s3`, `s4`.
The risk is not in breaking the `s1` check — it is in seeding a D2C merchant with routing
decisions that accidentally land in the `s1` today bucket because `sellerId` was set wrong in
a template copy. The seed currently has a comment on line 214:

> "Bulk overnight so Today reconciles to 312: 287 auto + (17 bulk + 2 hero) one-tap + 6 need-you."

This is a construction-fixed invariant. Adding SCALE routing Decisions to `s1` — even one — will
change the 312 count unless they are backdated to `createdAt > 24h before DEMO_NOW`. **The spec
must specify which SCALE decisions (if any) are seeded into `s1`'s today window vs the historical
ledger.** If the COD-RTO reroute hero is `s1`'s order, that Decision is either in today (breaking
312 unless the bulk count is reduced by 1) or historical (fine). This must be decided and
documented before seeding begins — not discovered at runtime when `validateSeedConsistency` throws.

New SCALE-specific invariants to add to `validate.ts`:
- `courierScore ∈ [0, 1]` for all seeded scorecards
- `expectedLandedCost > 0` for all courier × order combinations in the seed
- every `RoutingDecisionLog` references a valid `orderId` and a valid `courierId`
- the deprecated courier does not appear in any non-deprecated routing recommendation
- the penalized courier's score < its pre-penalty score (requires storing both — use two
  scorecard entries with a `penaltyApplied: boolean` flag)

---

## 3. Data-model deltas — clean items vs items that need correction

| Entity / field | Assessment |
|---|---|
| `Courier` entity | Clean. Follow `SourceProfile` pattern: keyed by `courierId`, fields for capabilities, zones, pricing slabs, per-lane perf. Add to `courierRegistry.ts`. |
| `CourierScorecard` | Clean. Keyed by `(courierId, zoneClass, paymentMode, sensitivity)`. Store the sub-factor values, not just the composite score, so the drawer can show the breakdown. |
| `SlaContract` | Clean. Per `(courierId, zoneClass)` with breach threshold and penalty per breach. Store violations as an array (bounded — seed has ≤3 violations). |
| `RoutingRule` | Clean. Per merchant/seller. Add `rtoInsuranceEnabled: boolean` as a one-way door field — once set to `true` in the seed, it must never be reversibly unset in the demo. |
| `ExceptionCase` | Clean. Mirrors the existing `Claim` pattern. |
| `RoutingDecisionLog` | Clean. Mirrors `LedgerEntry`. Add `overrideReason?: string` for the override heatmap. |
| `AddressRisk` | Needs a decision: is this per-pincode or per-address string? Per-pincode is deterministic and seedable; per-address string requires fuzzy matching, which is not deterministic. **Recommendation: per-pincode.** A `riskPincodes: Set<string>` lookup in the seed covers the risky-pincode flag and the fraud-blacklist use cases without any string-matching logic. |
| `SKU.sensitivity` | Clean. Default `'standard'`; 2-3 seed SKUs as `'fragile'` or `'high_value'`. Mark them in the generate loop (follow the `i === 3 ? 'qc_pending'` pattern). |
| `Order.courierId?` | Clean. Optional; set only after a routing decision is approved. |
| `Order.routingDecisionId?` | Clean. Links order to its `RoutingDecisionLog` entry. |
| `Seller.sellerType` extended to `'D2C'` | Clean as a union extension. Update `domain.ts` `SellerType = '1P' | '3P' | 'D2C'`. **Check every existing switch/conditional over `sellerType`** — TS strict mode catches unhandled union arms in exhaustive checks, but only if a `never` assertion is in place. Audit before adding the arm. |

**Items that should be derived, not stored:**
- `Order.zoneClass` (see P0-2 above)
- `Order.scanTimeline` (see P0-3 above)
- `CourierScorecard.compositeScore` — derive it from the sub-factors via `courierScore()` rather
  than storing it. Stored composites drift when weights change; the sub-factors are the ground truth.

---

## 4. Decision integration and testability

The integration with `buildDecision` / `routeDecision` is clean by design. SCALE routing decisions
flow through the same gates as all other decisions — the one-way door rule in `routeDecision.ts`
already handles `!opt.reversible` → `REVIEW | ESCALATE`. No changes to `routeDecision.ts` are
needed. The confidence derivation from courier scores maps naturally: a score of 0.96 × a
lane-coverage factor gives a sub-AUTO confidence that routes to REVIEW — correct for the COD-RTO
reroute hero.

**Confidence derivation must be explicit, not implicit.** `courierScore()` returns `0..1`. But a
high courier score does not equal a high decision confidence — confidence also reflects data
staleness (how old is the scorecard?) and lane coverage (is this lane in the training set or
extrapolated?). The spec notes `cold-start → baseline default` but does not define the confidence
penalty for a cold-start lane. Define a named constant `COLD_START_CONFIDENCE_PENALTY = 0.08`
(or similar) so it is never a magic number. Without this, two couriers with identical scores but
different lane coverage will produce the same decision confidence, which is wrong.

**New vitest coverage required before surfaces:**

```
courierEngine.test.ts
  T1: courierScore(courier, opts) ∈ [0, 1] for all seeded combinations
  T2: ranking is a total order (no ties produce undefined sort behavior)
  T3: expectedLandedCost for a COD order > expectedLandedCost for same order PREPAID
      (COD adds true_RTO_cost; if this fails, the pricing model is wrong)
  T4: fragile SKU is blocked from couriers without 'fragile' capability tag
  T5: penalized courier ranks strictly below its pre-penalty self on the same lane
  T6: COD lane where cheaper courier is avoided → recommended !== cheapest (the hero assertion)
  T7: cold-start courier gets confidence ≤ (non-cold-start courier at same score - PENALTY)

slaRisk.test.ts
  T1: slaBreachRisk.p ∈ [0, 1]
  T2: an order past its SLA window has severity 'high'
  T3: slaRiskQueue is sorted by severity (high before med before low)

courierLearn.test.ts
  T1: a courier whose rolling breach rate crosses threshold gets a penalty applied
  T2: auto-restored courier's score ≥ pre-penalty score (not necessarily equal — it recovers
      to a weighted average, not the original; document the recovery formula)

seed.test.ts (extend existing)
  T-scale-1: s1 Today = 312/287/19/6 after SCALE seed additions (the sacred invariant)
  T-scale-2: every RoutingDecisionLog references a valid orderId
  T-scale-3: deprecated courier does not appear in any seed routing recommendation
  T-scale-4: D2C seller s5 today counts partition correctly (auto + oneTap + needYou = total)
```

---

## 5. NFRs — <300ms and honesty

The spec lists `<300ms` for `scoreCouriers` and `slaBreachRisk`. These are credible for a
registry-driven deterministic engine over ~10 couriers × ~5 lane classes — the computation is
O(n × lanes) with no I/O. They are also not testable in vitest (which runs in Node without a
browser performance budget). **Do not assert timing in unit tests.** Instead, document the
performance assumption in the engine file's header comment: "This engine is designed for
≤20 couriers per registry; at 100+ couriers the linear scan should be replaced with a
pre-indexed map." This is honest — it states what the design handles without faking a benchmark.

The A-B sandbox (ML-vs-static) in Simulate needs a model abstraction to read honestly. The
`slaBreachRisk` engine is registry-driven (static). An A-B sandbox that claims to compare
"ML-vs-static" against a dataset that is itself the source of the static rules is circular.
**Recommendation:** label the sandbox "Rule-based vs. scored" and make the comparison be between
two different merchant weight configurations (e.g., cost-optimized weights vs. SLA-optimized
weights). This is honest and demonstrates the same UI affordance without requiring a fictional
ML model. The spec's own doctrine forbids faking precision.

---

## 6. Scope / file-layout consistency

SCALE as specced adds four `src/lib/` files: `courierRegistry.ts`, `courierEngine.ts`,
`slaRisk.ts`, `courierLearn.ts`. These mirror the existing pattern (`sourceRegistry.ts`,
`allocation.ts`, `selectors.ts`, `landedMargin.ts`). The naming and location are consistent.

The new surface (`Logistics / SCALE home`) adds one route. The existing `modules.ts` registers all
31 module routes. SCALE adds a net-new surface (not a module number in the existing M1-M31 list),
so it either gets a new module ID (M32?) or lives as a named route outside the M-series. **Decide
this before scaffolding.** The `scripts/smoke.mjs` script covers 41 routes; it must be updated with
the SCALE route before the chunk is marked done.

The surfaces that extend existing modules (M6, M8, M23, M16) are additive — they do not need new
routes. The concern is M16 Settings, which already has a `settings` route. SCALE's routing-config
panel (`RoutingRule` sliders, whitelist/ban, RTO-insurance toggle) will be a tab on M16. Ensure
the one-way door items (courier ban, RTO-insurance) call `routeTier` correctly — they are
`reversible: false` options, which means they will always route to REVIEW or ESCALATE regardless
of confidence. This is correct and already handled by `routeDecision.ts`. No change needed, but
it must be tested explicitly (a test that confirms a courier-ban option with confidence 0.99
routes to REVIEW, not AUTO).

---

## ADR-SCALE-001: `courierEngine.ts` as a separate module

```
ADR-SCALE-001: Courier engine as separate module, not an extension of allocation.ts
Date: 2026-06-23
Status: Proposed

Context:
SCALE needs a second-stage verdict over couriers after the source stage. Two options:
(A) Extend allocation.ts to a two-stage (source → courier) plan function.
(B) New courierEngine.ts module composed by the Fulfilment agent.

Decision: Option B.

Rationale:
allocation.ts has one job and 50 lines. Extending it creates a function with two reasons
to change (source reliability, courier performance). Separate modules follow the existing
sourceRegistry.ts / allocation.ts pattern. Composition at the agent layer is cleaner and
keeps each engine independently testable.

Consequences:
  Positive: allocation.ts tests unchanged; courierEngine.ts independently testable;
    the two stages can evolve at different cadences.
  Negative: Fulfilment agent must call two functions and compose the result into one Decision.
  Risks: if the agent composition is done inconsistently across surfaces, the two verdicts
    can diverge. Mitigate by exposing a single `fulfilmentPlan(order, sources, merchantCfg)`
    convenience function in the Fulfilment agent that calls both and returns a unified result.
```

---

## Summary — must-fix before build

| # | Issue | Severity |
|---|---|---|
| P0-1 | `agentDomain['logistics']` label mismatch in generate.ts — silent wrong domain label on all routing Decisions | Must fix before seed |
| P0-2 | `Order.zoneClass` must be derived (selector), not stored — stored value diverges from pincode with no validator to catch it | Must fix before types are finalized |
| P0-3 | `Order.scanTimeline` must be a computed selector, not a stored object — otherwise it can contradict orderMachine state | Must fix before types are finalized |
| P0-4 | SCALE decisions in s1 today window must be accounted for in the 312 construction comment before seeding — one unintended today Decision breaks the sacred invariant at app startup | Must decide before seed |
| P1-1 | Cold-start confidence penalty must be a named constant, not implicit — otherwise two couriers at equal score but different lane coverage produce identical (wrong) confidence values | Must fix before courierEngine.ts is written |
