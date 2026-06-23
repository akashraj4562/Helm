# SCALE Gate-2 Review — Data Analyst

**Reviewer:** Senior Data Analyst / Analytics PM
**Date:** 2026-06-23
**Verdict: CONDITIONAL PASS**

---

## 1. The Courier Score Formula

The spec defines:

```
courierScore = weightedAvg(onTime, 1−rto, codSuccess, skuFit, 1−ndr, 1−damage, zonePerf)
```

There are three problems here before a single line of code is written.

### 1a. Double-counting: RTO, NDR, and COD-success are not independent

`1−rto` (overall RTO rate) and `1−ndr` (non-delivery rate) are not parallel channels — NDR is the upstream event that, unresolved, converts to an RTO. A courier with high NDR will have high RTO almost by construction; including both inflates the signal from the same failure pathway. The effective weight on the RTO/NDR axis is the sum of both component weights, not either weight alone, and the spec does not acknowledge this.

`codSuccess` compounds the problem. A failed COD delivery frequently triggers an NDR attempt cycle, which then resolves as an RTO. The three components — `codSuccess`, `1−ndr`, `1−rto` — share a common causal chain. Including all three without accounting for that causal dependency overstates the "last-mile reliability" dimension relative to `onTime`, `1−damage`, and `zonePerf`.

**Must-fix:** Either (a) collapse `1−rto` and `1−ndr` into a single composite (e.g. `1 − max(rtoRate, ndrRate)`, or a weighted blend of the two), and keep `codSuccess` as a separate COD-specific gate rather than a score component; or (b) document the explicit causal independence assumption and justify it. The current formula, taken at face value, double- and triple-counts the same failure mode.

### 1b. `skuFit` is not normalized on the same 0..1 scale as the others

All six other components are percentages drawn from operational performance data. `skuFit(sensitivity)` is a binary or categorical rule: fragile → compliant couriers only, else 1.0. This is not a performance signal — it is a hard constraint. Putting a hard constraint inside a weighted average means a fragile SKU routed to a non-compliant courier gets a lower-but-nonzero score rather than being blocked. That is not the right semantics. The spec's own sentence confirms this: "fragile SKU restricted to compliant couriers (damage saving shown)" — that is a filter, not a score contribution.

**Must-fix:** Move `skuFit` out of the weighted average and implement it as a pre-score eligibility filter (`scoreCouriers` returns only eligible couriers). A courier that cannot handle the SKU type should return `null` or be excluded from ranking entirely, not rank low.

### 1c. `zonePerf` is not defined

The spec lists `zonePerf` in the registry schema and score formula but does not define its numerator or denominator. Is this a composite of the other per-lane metrics (which would again cause double-counting)? Is it a separate ground-truth scan-event metric (transit-time variance, network reach)? The ambiguity means two engineers will implement different numbers and both will claim they are correct.

**Must-fix:** Define `zonePerf` explicitly: what it measures, how it is computed from available data, and why it is independent of `onTime` (if it is).

---

## 2. Decay Weighting and Cold-Start

The spec mentions "7/30-day trend" on scorecards but does not define the blend formula. An exponential decay (λ-weighted) and a simple two-window ratio (7d / 30d) give materially different scores for a courier with a recent performance spike. Without a specified formula, the seeded scorecard cannot be verified as deterministic — the number shown in the UI depends on whichever engineer implements it first.

For cold-start, the spec says "cold-start → baseline default." It does not state: what the baseline value is, whether it is the fleet average or a fixed constant, and whether a courier with 0 observations in a zone-class is treated identically to one with 5 observations (which is also sparse, not cold).

**Recommendations:**
- Define the decay formula explicitly. A simple, auditable form: `score = (7d_rate × 0.6) + (30d_rate × 0.4)`, where rates are event counts, not averages-of-averages. Both windows must have a minimum observation floor (recommend: 50 deliveries for a valid 7d score; 200 for a valid 30d score) below which the window falls back to the wider window or the baseline.
- State the baseline constant explicitly in `courierRegistry.ts` as a named export (e.g. `COLD_START_SCORE = 0.65`), not buried in a comment. This makes it testable.
- The invariant suite (§2.5) should include: a courier with 0 observations in a zone returns exactly `COLD_START_SCORE`, and a courier with only 5 observations in a zone does not return a score claimed to 4 decimal places.

---

## 3. SLA-Breach Probability — Calibration and Monotonicity

The spec states: `slaBreachRisk` is "deterministic from the order's scan-timeline position vs the courier's lane SLA + a seeded ETA signal."

This is an honest framing. The concern is not the determinism — Helm's doctrine mandates it and the approach is correct for a demo. The concern is whether the output is **presented as a calibrated probability or as an ordinal risk signal**, and whether the formula is monotonic.

Two conditions must hold:

1. **Monotonicity:** An order that has missed pickup scan must show strictly higher `p` than an order that has completed pickup scan, holding lane constant. An order on a tier-3 lane must show higher `p` than the same timeline position on a metro lane, holding courier constant. These are not ML requirements — they are logical requirements that any deterministic formula must satisfy.

2. **No fake precision:** The output `p: number` is shown in the UI. If the formula produces `p = 0.7234` from a scan-timeline position, it implies precision the seeded data does not support. The spec says "deterministic numbers, never ranges; confidence as %." The SLA risk score should be expressed as a small set of calibrated values (e.g. `{0.20, 0.45, 0.75, 0.92}`) with explicit mapping from (scan-state × lane-class × courier-perf-tier) rather than a continuous output that implies a fitted model.

**Must-fix:** Define the `p` lookup table as a named constant in `slaRisk.ts` — a matrix of `(scanState, zoneClass, courierPerfTier) → p`. All values seeded directly from that table. No interpolation. The table should be small enough to be reviewed in a PR comment.

---

## 4. Scorecard Cardinality — Data Density Lens (Open Q3)

The spec proposes scorecard dimensions of: `zone-class × paymentMode × sensitivity × courierId`.

Working through the cells:
- zone-class: 3 (metro / tier2 / tier3)
- paymentMode: 2 (COD / prepaid)
- sensitivity: 3 (standard / fragile / high_value)
- couriers in registry: ~5–7

That is 3 × 2 × 3 × 6 = **108 scorecard cells** for a seed of ~312 orders.

The 312-order invariant is tested at the order level, not at the courier-assignment level. Not all 312 orders will have courier assignments (only dispatched orders do). Assume 60–70% are dispatched: ~185–218 orders, distributed across 108 cells. Average cell density: ~1.7 orders. That is insufficient for a score that claims to reflect per-lane performance.

**Recommendation (Q3 answer):** Zone-class is the right granularity — do not drop to pincode×pincode (millions of cells, all empty) and do not collapse further (metro aggregate loses tier-3 signal entirely). But the sensitivity dimension should be removed from the scorecard scoring layer and treated as a constraint (as argued in §1b). This reduces the scorecard to `zone-class × paymentMode × courierId` = 3 × 2 × 6 = **36 cells**, giving average density of ~5–6 orders per cell — marginal but legible for a demo. Fragile/high-value routing is enforced by the eligibility filter, not by a separate score dimension.

---

## 5. Open Q6 — SHI ≡ MHI Roll-up: Fold In or Sub-panel?

**Recommendation: Sub-panel, not fold-in.**

The existing SHI distribution has seeded P10/P50/P90 breakpoints and a tested seller-health segmentation. Rolling SCALE L1 metrics (SLA-breach rate, COD-RTO rate, damage rate, delivery-time variance) into the SHI blend changes the weight of each existing dimension without a principled recalibration. The specific risks:

1. **Distribution shift without recalibration:** SLA-breach rate and COD-RTO rate are correlated with the seller's fulfilment behavior and the courier assignment — a seller on a high-RTO courier will see their SHI drop even if their own behavior is unchanged. The existing SHI is seller-attributable. Adding courier-attributable metrics breaks that attribution.

2. **Seeded number consistency:** The Console "Seller Success" tab shows a distribution with specific percentile values. If SCALE L1 metrics are folded in, those numbers change. Either the existing seed numbers were wrong (implication: prior reviews were misleading) or the new numbers need to be re-derived. Neither is free.

3. **The right frame for SCALE metrics:** Courier performance is an operational input the seller partially controls (via routing rules) but does not directly operate. Showing it as a SHI sub-panel — a secondary Health Index under the same card — makes the attribution correct: "your SHI is 74; your courier health (SCALE L1) is pulling it down by an estimated 6 points." This is more actionable than blending it opaquely.

**Concrete recommendation:**
- SHI stays as-is (cost/experience/growth blend unchanged).
- Add a `CourierHealthIndex` (CHI) sub-panel on the Console "Seller Success" tab and on M12 Account Health: SLA-breach rate, COD-RTO rate, damage rate, delivery-time variance, each with a 30d trend line.
- The CHI rolls up to a single 0–100 score using a fixed weight vector (stated explicitly in `courierEngine.ts`).
- The narrative shown to the seller is: "Your SHI is [X]. Your courier health is [Y] — improving this could lift SHI by an estimated [Z] points." The Z estimate is deterministic from a fixed formula, not a model prediction.

This preserves the tested SHI invariant, makes attribution honest, and gives SCALE its own visible measurement surface.

---

## 6. Must-Fix Before Build

1. **Collapse the RTO/NDR/COD-success overlap** in the score formula — three components share a causal chain. Collapse `1−rto` + `1−ndr` into one composite or justify independence explicitly. COD-success should be a gate, not a blend component.

2. **Remove `skuFit` from the weighted average** — it is a hard constraint (eligibility filter), not a performance signal. A non-eligible courier must be excluded from scoring, not scored low.

3. **Define `zonePerf` with a numerator/denominator formula** — currently undefined. Without this, two engineers implement two different numbers.

4. **Specify the decay blend formula and cold-start constant as named exports** — "7/30-day trend" is not a formula. Minimum observation floors required. All seeded scorecard values must be derivable from the stated formula.

5. **Replace continuous `slaBreachRisk p` with an explicit (scanState × zoneClass × courierPerfTier) → p lookup table** — no interpolation, no fake precision. Monotonicity is a required invariant in the test suite.

---

## Summary

The spec's overall direction is sound: the courier dimension extends the existing allocation/landed-cost engine cleanly, the determinism doctrine is respected, and the hero flow (COD-RTO reroute via review-first drawer) is well-chosen. The five issues above are math-integrity failures, not scope disagreements. Items 1–3 in particular would produce a score that double-counts failures, silently routes fragile SKUs to ineligible couriers, and shows an undefined metric in the UI. These must be resolved before `courierEngine.ts` is written.
