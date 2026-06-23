# AI Engineer — Gate-2 Review: SCALE (Smart Courier Allocation Engine)

**Reviewer:** AI Engineer, Product Staff  
**Date:** 2026-06-23  
**Spec reviewed:** `docs/SPEC-SCALE.md`  
**Verdict:** CONDITIONAL PASS

---

## Overall read

The SCALE spec is architecturally coherent and correctly positioned as a deterministic stand-in for a future online-learning routing model. It mirrors the existing engine style well — integer paise, registry-driven constants, pure modules, vitest-guarded. The core concern is not "is this honest?" (it largely is) but "are the specific design choices for the deterministic functions principled enough that the system's behaviour is explainable and consistent — not just presentable?" Three of the four areas below have concrete issues that must be resolved before build. One (open Q2 on the A-B sandbox) has a clear answer that clarifies the design.

---

## 1. The Learn loop (§2.4 + Feature 7) — does it actually close?

**The loop as specced:** deviation-detection → score reweight → auto-downgrade → auto-restore. Implemented as a rolling-window reducer over ledger outcomes in `courierLearn.ts`.

**What makes this honest:** the existing source auto-downgrade in `sourceRegistry.ts` / `allocation.ts` follows precisely the same pattern — a registry entry whose measured performance has degraded changes the expected-cost computation, and any downstream decision using that source is immediately affected. A rolling-window reducer applied to courier ledger entries is the exact analogue. The loop is closed as long as (a) every breach/RTO outcome is a ledger entry, (b) the reducer runs over those entries, and (c) the score used in `scoreCouriers()` reads the post-penalty registry value rather than a cached pre-penalty value. All three must be verified in implementation; if (c) is broken the loop is present in data but not in behaviour.

**What makes it potentially hand-wavy:** the spec seeds "a feedback-loop deviation that reweighted a score and changed the subsequent recommendation." A single seeded example is *illustration*, not a closed loop. The loop only reads as real if the seed also shows the *before* state (the courier's pre-penalty score, its previous recommendation rank) alongside the *after* state, and the ledger entry that triggered the change. Without the before/after comparison in the UI, reviewers cannot distinguish "the score changed because something happened" from "the score was always this number." The seeding checklist must include the courier's pre-penalty scorecard state as a navigable ledger record.

**Must-fix 1:** The auto-restore threshold must be defined in the spec, not deferred to implementation. Auto-downgrade is triggered at threshold T1 (breach/RTO rate crosses). Auto-restore needs a defined T2 (rolling-window rate falls below T2 for N consecutive periods). Without T2 specified, the restore is a manual override dressed as an automated loop, which is not a closed Learn cycle. Define T1, T2, and the window size (7d default, 30d configurable?) in the spec before build.

---

## 2. Determinism vs the ML story — answering Open Q2

**The question:** Is a registry-driven deterministic `slaBreachRisk` honest enough, or does the A-B sandbox (ML-vs-static) demand a visible "model" abstraction so the experiment reads true?

**Answer: a thin `ModelInterface` abstraction is the right call, and it is not much work.**

Here is why the raw registry-lookup approach creates a honesty problem. The A-B sandbox is labelled "ML-vs-static." If both arms of the experiment call the same registry, the experiment is comparing two views of the same constant — it is not an A-B test, it is a display toggle. That is theatre, and it violates the doctrine's prohibition on fake precision. The user looking at the Simulate surface will correctly ask: "what exactly is the ML arm doing differently?"

The minimum honest design is a single `CourierModel` interface with two implementations:

```typescript
interface CourierModel {
  score(courierId: string, ctx: ScoringCtx): number;
  slaBreachRisk(order: Order): SlaRiskResult;
  source: 'registry_static' | 'rolling_window';  // shown in the UI
}

const StaticModel: CourierModel = { ... }   // existing registry lookups
const RollingWindowModel: CourierModel = { ... }  // courierLearn.ts rolling-window output
```

The `source` field surfaces in the routing Decision's evidence panel as "Score basis: registry (static)" or "Score basis: rolling 7-day window." The A-B sandbox in Simulate swaps the model reference for the same order. Now the two arms genuinely differ — one uses the static registry rate, the other uses the post-feedback rolling-window rate for the same courier on the same lane. The seeded deviation example (a courier whose rolling-window rate has diverged from its registry baseline after recent breaches) produces a visible delta in routing recommendation between the two arms. That is a real experiment. No ML inference is happening — but the framing is honest because the `source` field makes the distinction visible rather than hiding it.

**Must-fix 2:** Add the `CourierModel` interface and `source` discriminant before build. `courierEngine.ts` should accept a `model: CourierModel` parameter (defaulting to `StaticModel`). `slaRisk.ts` likewise. The A-B sandbox passes `RollingWindowModel` to the alternate arm. This is approximately 30 lines of added code but it makes the entire ML-vs-static framing defensible.

---

## 3. Scoring and prediction design — principled gaps

**Cold-start / baseline:** the spec notes "cold-start → baseline default" in the `courierScore` formula comment but does not define what baseline is. If a new courier is added to the roster with no ledger history, does it receive the zone-average across all couriers, a conservative floor (penalised-courier level), or a neutral 0.5? This matters because new couriers will route real orders. Recommend: cold-start score = zone-class average across all couriers with ≥30 ledger entries for that zone, floored at 0.5. Show provenance as `projected` (not `measured`) so the evidence drawer correctly labels it — consistent with how `reliableAtp.ts` handles projected inputs.

**Decay weighting (7d/30d):** the spec references 7/30-day trend display on scorecards but does not specify how the rolling-window reducer weights recent vs older outcomes. A flat average over the window treats a breach from 28 days ago identically to one from yesterday, which underreacts to recent failure. Recommend exponential decay within the window: weight_i = e^(−λ × days_ago) with λ chosen so that a 7-day-old breach carries ~50% of a same-day breach's weight. This is one additional line in the reducer and makes the "trend" on the scorecard represent something real rather than a simple mean.

**Tie-breaks:** the spec resolves ties with "merchant default / lower freight." This is correct but incomplete. When two couriers have identical scores and identical freight, the spec is silent. Add a deterministic final tie-break: alphabetical by `courierId`. This is not a product-meaningful choice but it guarantees ranking is a total order (a required invariant per §2.5) and eliminates any sort-stability dependency.

**Routing `confidence`:** the spec does not define how a routing Decision's `confidence` field is derived from `courierScore`. This is a gap. The existing `routeDecision.ts` uses `confidence` as the sole input to `routeTier()` — if routing confidence is undefined, the gate logic is unanchored. The confidence for a routing Decision should be derived from the winning courier's score with a principled formula. Simplest coherent derivation: `confidence = topScore × (1 − |topScore − secondScore|)`. The second factor is a margin-of-victory discount: when the top two couriers are nearly tied, confidence is reduced. A clear winner at score 0.92 with a second at 0.60 yields `confidence = 0.92 × 0.68 = 0.626` — landing in REVIEW, which is correct for a competitive lane. A dominant winner at 0.92 with a second at 0.30 yields `confidence = 0.92 × 0.38 = 0.349` — too low, the formula needs a floor. Revised: `confidence = max(topScore − 0.15, topScore × (1 − |topScore − secondScore| × 0.5))`. Alternatively, use the simpler weakest-link pattern already in the system: `confidence = topScore` but require `topScore ≥ 0.80` for AUTO, `≥ 0.65` for ONE_TAP, with the standard gates applying above those floors. Either way, define and test this before build. Leaving it undefined guarantees inconsistency with the rest of the decision layer.

**Must-fix 3:** Define cold-start baseline, decay-weighting scheme, tie-break rule, and the `confidence`-from-`courierScore` derivation in the spec before build. Add a test: "a single-courier roster produces confidence < AUTO threshold" (no margin of victory → should never auto-execute with no alternative).

---

## 4. Where seeded-as-real risks dishonesty — NFR labelling

The spec does not explicitly state NFRs like "precision > 92%" or "<300ms serving" as goals for the demo — but the SLA-breach prediction produces a `p: number` that reads as a probability. The doctrine prohibits fake precision. Two specific risks:

**SLA breach probability `p`:** `slaBreachRisk` returns a `p: number`. If the UI renders this as "92% chance of breach" when it is derived from a deterministic lookup of `onTime` + `scanTimeline` position, that is false precision. The correct label is "SLA risk: High / Medium / Low (basis: lane on-time rate + scan position)." The numeric `p` should be used internally for severity ranking but not surfaced verbatim to the user. The `tag: SmartTag` field (already in the spec) is the right surface — use that. If `p` is shown, it must carry a `projected` provenance label, same as every other probabilistic output in the system.

**Scorecard benchmark:** courier scorecards show 7/30-day trend + benchmark. "Benchmark" implies comparison to an external baseline. In a seeded system, the benchmark must be labelled "seeded baseline" or "zone average (seeded)" — not "industry benchmark" or "platform average." Without this label, the scorecard implies a data claim the demo cannot support.

**Must-fix 4:** In the UI layer, surface `slaBreachRisk.p` via `severity` tag only (not as a raw percentage). Add provenance labels to scorecard benchmarks. These are one-line copy changes but they are the difference between doctrine-compliant and doctrine-violating surfaces.

---

## Summary of must-fix items

| # | Issue | Blocking reason |
|---|---|---|
| MF-1 | Define T1, T2, and window size for auto-downgrade / auto-restore in spec | Without these, the Learn loop is not closed — restore is manual, not automated |
| MF-2 | Add `CourierModel` interface + `source` discriminant; A-B sandbox uses distinct model implementations | Without this, the ML-vs-static sandbox is theatre, not an experiment |
| MF-3 | Define cold-start baseline, decay weighting, tie-break, and `confidence`-from-`courierScore` formula | Without these, scoring is unprincipled and gate routing is unanchored |
| MF-4 | Surface `slaBreachRisk.p` via severity tag (not raw %) in UI; label scorecard benchmarks as seeded | Without these, two surfaces violate the fake-precision doctrine |

No must-fixes are architecture changes — all four are spec-level additions or design decisions that should be resolved in writing before a line of `courierEngine.ts` is committed. The engine design is sound; the gaps are in the edges where deterministic functions produce outputs that UI surfaces must handle carefully.

---

## Recommendations (non-blocking)

- Consider seeding the before/after scorecard state in the feedback-loop deviation example so the Learn loop is visibly closed in the demo narrative, not just functionally present.
- The `expectedLandedCost` formula reuses `cancellationTrueCost` — good. Verify that `true_RTO_cost` also folds in COD cash-blockage timing (days-in-transit × working capital rate) as a separate line item, not just the return-processing cost. This makes the COD lane penalty legible and auditable.
- For the A-B sandbox, seed one lane where `StaticModel` and `RollingWindowModel` recommend *different* couriers (because the rolling window has accumulated recent breach data). Without a visible delta, the experiment teaches nothing.
