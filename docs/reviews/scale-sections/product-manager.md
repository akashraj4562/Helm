# Gate-2 Review — SCALE (Smart Courier Allocation Engine)
**Reviewer:** Head of Product (PM)
**Date:** 2026-06-23
**Verdict:** CONDITIONAL PASS

---

## Verdict rationale

SCALE is the right next pillar. The engine design is tight, the doctrine continuity is real, and the
seeding checklist is honest — every seed is a real flow, not a mock. The spec earns a CONDITIONAL
PASS because two sequencing risks and one persona ambiguity, if left unresolved, will either bloat
the build or dilute the demo story. Resolve the four must-fix items below before the first line of
SCALE code is written.

---

## Must-fix before build (in priority order)

**1. Anchor the demo story to a single hero, then freeze scope around it.**
The spec lists COD-RTO reroute as the hero in §4 but then calls the auto-reroute-to-prevent-breach
the "(hero)" in §1. Two heroes = no hero. The spec needs one sentence that names the primary demo
flow, and every FULL-LOOP feature in the build plan must serve that flow. See Q4 answer below.

**2. Tier the 9 features before the build plan is written.**
The build plan cannot be sequenced without a clear FULL-LOOP vs NAVIGABLE+SEEDED split. Without
this, the first chunk risks building five surfaces at read-only depth and zero at decision depth —
the exact failure mode that dilutes portfolio demos. The tiering table below is the required
pre-work. The Prompt Engineer cannot sequence chunks without it.

**3. Resolve the D2C sellerType placement relative to AdAnalytics (V2-F).**
V2-F (AdAnalytics) is the confirmed next build after V2-E. AdAnalytics adds a Brand/Advertiser
persona. SCALE adds D2C-merchant as a third sellerType. If both are building persona infrastructure
simultaneously or in rapid succession, the data model for `Seller.sellerType` risks two incremental
extensions with no clean owner. Decide: does D2C land in V2-F alongside the Brand persona work, or
does it land in SCALE as stated? Either answer is defensible — but it must be decided now, before
AdAnalytics build starts. The current spec assumes SCALE owns it; confirm or move it explicitly.

**4. State the SHI roll-up impact decision explicitly (Open Q6).**
The spec defers this. It cannot be deferred into build. If SCALE L1 metrics (SLA-breach, COD-RTO,
damage, variance) change existing SHI numbers, the seeded distribution in V2-E breaks — and with it,
the Console "Seller Success" tab that was already reviewed and built. The decision is not hard: keep
SCALE metrics as a displayed sub-panel on the existing SHI (additive, not reweighted) for v3, with
the full blend as a future upgrade. State this explicitly in the spec so the build doesn't
accidentally reweight and break a tested invariant.

---

## Feature-tiering table (Answer to Q7)

The criterion: FULL-LOOP = a real routing Decision flows through the review-first drawer with a
write-back (courier assigned / rerouted) + a ledger entry created. NAVIGABLE+SEEDED = the surface
exists, real seed data populates it, but no Decision is created and no write-back occurs in the demo.

| # | Feature | Tier | Rationale |
|---|---|---|---|
| 1 | Courier Scoring Engine | **FULL-LOOP (foundation)** | Powers every other feature; must be live and deterministic before anything else. Not a surface — the engine. Build first. |
| 2 | Courier Capability Management | **NAVIGABLE+SEEDED** | Roster + scorecard display. Real data, real UI. No write-back needed in demo — management actions (ban/whitelist) are one-way doors, show the gate, don't walk through it. |
| 3 | Payment-Mode-Aware Routing (COD-RTO) | **FULL-LOOP** | This is the hero (see Q4). The COD-lane routing Decision with the cheaper-courier-blocked rationale + ₹ RTO-loss shown + approve → courier set + ledger entry. Must be end-to-end. |
| 4 | SLA Violation Prediction & Monitoring | **NAVIGABLE+SEEDED** | Risk queue + smart tags are high-value display. Full loop not needed for demo — the queue feeds feature 5, which is the loop. |
| 5 | Dynamic SLA-Breach Prevention & Alternate Routing | **FULL-LOOP (secondary)** | Auto-reroute → View record (auto-executed, not review). Ledger shows predicted-vs-actual. This is the "Learn" proof — must close the loop. Second full-loop after the hero. |
| 6 | SKU-Sensitive Routing | **NAVIGABLE+SEEDED** | Fragile SKU restriction is compelling seed data. The routing engine enforces it on the existing hero flow — no separate full-loop needed. Display the rationale in the COD-RTO drawer. |
| 7 | Real-Time Feedback Loop (courierLearn) | **NAVIGABLE+SEEDED** | The deviation alert + score reweight is a seeded story told via the deviation card. Full loop (watching a courier degrade over time) is not demoable in a single session. Show the before/after, not the accumulation. |
| 8 | SLA Commitment Smart Contracts | **NAVIGABLE+SEEDED** | Contract templates + violation ledger is strong display content. The penalty Decision (payout-penalty from SLA contract) is explicitly a one-way door → human. Show it gated, not executed. |
| 9 | Exception Order Handling & Auto-Intervention | **NAVIGABLE+SEEDED** | Stuck-order detection + recovery panel is real content. The auto-intervention ticket is seeded. Full loop on exception-to-resolution is high-effort for low incremental demo value above feature 5. |

**Summary:** 3 FULL-LOOP (engine + COD-RTO hero + auto-reroute secondary), 6 NAVIGABLE+SEEDED.
This ratio matches the established Helm pattern: 2-3 hero flows per pillar, everything else at
navigable depth. The demo is coherent; the build is realistic.

---

## Answer to Q4 — The hero

**The hero is the COD-RTO reroute, not the auto-reroute-to-prevent-breach.**

Reason: the COD-RTO reroute is a review-first Decision — it goes through the drawer, shows the two
couriers compared (scores + ₹ expected-landed-cost), names the specific RTO risk, and produces an
approve action that writes the courier back to the order and creates a ledger entry. That is the
full loop, in one deliberate human action. It demonstrates the decision quality of the engine, the
₹-grounding of the recommendation, and the doctrine (review-first, ledger-always) in a single flow
that a reviewer or portfolio viewer can follow from trigger to outcome in under 90 seconds.

The auto-reroute-to-prevent-breach is the *supporting* flow — it demonstrates autonomy within the
gate framework (auto-execute because reversible + low-₹ + high-confidence), and it shows the
"Learn" loop closing. It earns its place as the second full-loop. But it cannot be the hero because
it is auto-executed: the drawer shows "View record," not "Review." There is no human moment. In a
demo, a flow with no human decision is a flow the audience cannot step into. The COD-RTO reroute
gives them a step-in moment; the auto-reroute proves the system works without them.

The demo story: "SCALE caught that your cheapest courier has a 38% RTO rate on COD orders to this
zone. Here is the decision: approve Delhivery at ₹47 more freight, save ₹312 expected RTO loss.
[Approve.] That order is now tracked. Separately, this order was at breach risk — SCALE rerouted
it automatically, within your pre-approved band. Here is the record."

---

## Persona fit assessment

**D2C-merchant sellerType:** Earns its place if — and only if — it is scoped to the routing-config
surface (M16 sliders, whitelist/ban) and the courier scorecard view, and does not require a
separate onboarding flow, a separate commission model, or a separate Console persona. The 1P/3P
distinction in V2-C was clean because it reused the same sellerType field. D2C must be equally
minimal. If the build plan shows D2C requiring more than 3 new data-model fields and 1 new View-as
mode, it is over-scoped for a pillar that is primarily about routing intelligence.

**KAM courier-partner-health view (Console):** Earns its place. The KAM Console already exists and
is reviewed. Courier-partner health is a natural KAM responsibility — it mirrors how marketplace
KAMs actually manage logistics partners. Adds genuine depth to the Console persona without
requiring a new surface. Keep it.

**Owner's "RTO/SLA losses avoided by SCALE" metric (SHI roll-up):** Earns its place as a
sub-panel on the existing SHI, not as a reweight of the composite. The portfolio narrative needs
this number — it is the answer to "what did SCALE save?" But it must be additive display, not a
change to the existing SHI computation. See must-fix item 4.

No persona is redundant. The D2C addition carries the most implementation risk and should be
explicitly bounded before build.

---

## SHI ≡ MHI unification assessment

Renaming by sellerType is the right call, with one condition: the label change must be purely a
display concern — `sellerType === 'D2C' ? 'MHI' : 'SHI'` at the render layer, with the
underlying composite unchanged. If it requires two separately-computed composites or two separately-
seeded distributions, it adds complexity with zero demo value. The spec describes it correctly
("same construction"); the build plan must enforce that "same construction" means one function,
one distribution, one seed — rendered with two labels. The risk is that a future build accidentally
bifurcates the computation. Guard it with a test: `computeHealthIndex(seller) === computeHealthIndex(merchant)` for equivalent inputs.

---

## Build sequencing vs AdAnalytics (V2-F)

**Recommended order:**

```
V2-F (AdAnalytics)           — already reviewed, queued; build it first, fully
  ↓
SCALE Chunk A (engine + data-model)
  — courierRegistry.ts, courierEngine.ts, slaRisk.ts, courierLearn.ts
  — data-model deltas (SKU.sensitivity, Order.courierId/zoneClass, new entities)
  — extend 312 invariant suite; no UI yet
  ↓
SCALE Chunk B (hero surface)
  — Logistics / SCALE home (scorecards + risk queue)
  — M6 order detail: assigned courier + score + routing Decision (the COD-RTO hero)
  — M16 routing config (merchant sliders, whitelist/ban as one-way doors)
  ↓
SCALE Chunk C (secondary surfaces + close loops)
  — auto-reroute View record + ledger (secondary full-loop)
  — exception/recovery panel (seeded)
  — SLA contracts (seeded)
  — feedback-loop deviation card (seeded)
  — D2C sellerType + MHI label (if confirmed in-scope)
  — SHI sub-panel addition (additive display only)
  ↓
SCALE Chunk D (extensions)
  — M23 NDR RTO-prediction extension
  — M8 SDD/NDD courier-score integration
  — Console KAM courier-partner health
  — Simulate routing A-B sandbox
```

**What to cut or defer:** The routing A-B sandbox (Simulate extension) and the AWB/scan ingestion
connectors (M29/M20) are Chunk D — defer if time is short. They are navigable-seeded content, not
demo-critical. The A-B sandbox is a strong portfolio signal but requires a self-contained story;
do not half-build it. Build it completely or seed it as a saved experiment in the existing Simulate
surface without a new interaction model.

**Where SCALE risks sinking time without payoff:** The scorecard cardinality question (Open Q3).
If the build attempts pincode-level granularity instead of zone-class (metro/tier2/tier3), the seed
data explodes and the UI becomes unreadable. Zone-class is the right granularity — resolve Q3 as
closed: use zone-class, note pincode-level as the production direction.

---

## The one-paragraph demo story

SCALE is the courier dimension of the decision layer. A COD order is heading to a tier-2 zone.
The cheapest courier has a 38% RTO rate on this lane — SCALE blocks it, surfaces the decision:
approve Delhivery at ₹47 more freight, avoid ₹312 in expected RTO loss. One tap. Done. Separately,
three orders were at SLA-breach risk — SCALE rerouted them automatically within the seller's
pre-approved band; the records are in the ledger, predicted-vs-actual already tracking. The engine
scored seven couriers across four zone classes this morning; one was auto-penalized after yesterday's
breach rate crossed the threshold. Every routing call is a decision. Every decision is in the ledger.
The seller sees what was avoided, not just what was shipped.

---

## Patterns cited

- AP-07 (form an opinion, don't survey): applied — Q4 gives one hero answer with reasoning.
- P (review-first + ledger-always): doctrine continuity confirmed in the feature tiering.
- AP (half-loop surfaces): the tiering table is designed to prevent the 6-features-at-read-only failure mode.
