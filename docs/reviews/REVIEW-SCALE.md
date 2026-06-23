# Product Staff Gate-2 Review — SCALE (Smart Courier Allocation Engine)

**Subject:** `docs/SPEC-SCALE.md` · **Date:** 2026-06-23 · **Panel:** Supply-Chain, AI Engineer, Tech Lead, Data Analyst, UI/UX, Product Manager
**Sections:** `docs/reviews/scale-sections/{supply-chain,ai-engineer,tech-lead,data-analyst,uiux,product-manager}.md`

## Verdict: **CONDITIONAL PASS (6/6)**

SCALE docks cleanly into Helm's spine — the engine pattern, Decision contract, gates, and ledger reuse are all sound, and the courier dimension is the honest deep-version of the existing source-allocation. Every reviewer passed it **conditional on a set of must-fixes that are spec-level decisions, not architecture rework**. Resolve them here (this doc is the build contract) before `courierEngine.ts` is touched. There is strong cross-panel convergence on five things: **hero = COD-RTO reroute**; **engine separate, composed**; **don't fold SCALE metrics into SHI — give them their own index**; **derive zoneClass/scanTimeline, don't store**; **fix the score math (it triple-counts and mis-models constraints)**.

---

## 1. Build contract — resolutions to every must-fix

### A. The score math (Data Analyst 1–4, Supply-Chain M1)
The score is **not** a flat 7-way weighted average. Corrected `courierScore ∈ [0,1]`:
- **Eligibility first (filter, not score):** `skuFit` is a hard constraint. A courier not damage-compliant for a fragile/high-value SKU is **removed** from `scoreCouriers` output entirely (not scored low). Likewise a courier not serviceable for the dest pincode.
- **COD-success is a gate, not an ingredient:** on a COD order, a courier failing the COD-RTO threshold (see C) is **blocked**, not merely penalized.
- **Collapse the triple-count:** `1−RTO`, `1−NDR` and COD-success share one causal chain (NDR→unresolved→RTO). Use **one `lastMileReliability` composite** = `wOT·onTime + wFM·firstMilePickupRate + wLM·(1 − blendedFailureRate)` where `blendedFailureRate` fuses RTO+NDR, plus `damageRate` and `zonePerf` as the remaining independent axes.
- **Add `firstMilePickupRate`** (Supply-Chain M1) — the SLA clock starts at pickup; without it `slaRisk` fires on a signal not in the score.
- **Define `zonePerf` explicitly** (Data Analyst 3): `zonePerf = delivered_in_zone / shipped_in_zone` for that courier×zoneClass, independent of the network-wide `onTime`. Document numerator/denominator in code.
- **Named constants in `courierRegistry.ts`** (Data Analyst 4): `COLD_START_SCORE = 0.65` (cold-start = zone-average floored at 0.5, tagged **projected**); decay = `0.6·win7 + 0.4·win30` (exponential within window, not flat); observation floors `50 / 200`; tie-break **alphabetical by `courierId`** for a total order.

### B. Expected landed cost — Indian freight + COD reality (Supply-Chain M2/M3)
`expectedLandedCost = freight + P(RTO)·true_RTO_cost + P(SLA_breach)·breach_cost + P(damage)·damage_cost`, with:
- **`freight` on volumetric weight:** `chargeableGrams = max(deadGrams, l·b·h / volumetricDivisor)`. Add `volumetricDivisor` (≈5000) to the registry. Without it the cheapest-courier comparison is wrong for any non-flat SKU.
- **`true_RTO_cost` includes per-courier COD remittance lag:** `forward_freight + reverse_freight + working_capital_cost(orderValue × codRemittanceLagDays × dailyWcRate)`. Add `codRemittanceLagDays` to the registry (Bluedart ~T+3, Ecom ~T+6, regional ~T+12 — illustrative). Reuse `cancellationTrueCost`/`ltv` for the contribution+LTV erosion piece so figures reconcile.
- All ₹ tie out to the paisa (existing doctrine).

### C. COD-RTO gate as a matrix, not a flat 12% (Supply-Chain M4)
Replace the flat `<12% RTO` rule with an **18-cell threshold matrix** `category-risk-tier (3) × zoneClass (3) × buyerType (2)`. Illustrative: metro electronics ~8%, tier-2 fashion ~18%, tier-3 COD first-order ~32%. Seeds easily; makes the COD block legible and correct in both directions.

### D. The Learn loop — both endpoints (AI Engineer 1)
Close the loop explicitly in `courierLearn.ts`: **downgrade** when rolling-window failure rate > `T_DOWN` for the window; **restore** when it falls below `T_UP` (`T_UP < T_DOWN`, hysteresis) for `N` consecutive periods. Both thresholds + window are named constants. A downgrade and a restore are each a recorded Decision. Without `T_UP`/N, "auto-restore" is manual dressed as automation.

### E. The A-B sandbox needs a real model seam (AI Engineer 2)
Introduce a thin `CourierModel` interface with `source: 'registry_static' | 'rolling_window'`. Both Simulate arms call the same surface but genuinely differ (static registry vs the rolling-window-adjusted scores), and the Decision evidence shows which `source` produced the ranking. ~30 lines; turns the experiment from theatre into a real comparison. **Defer the whole A-B sandbox if time is short** (PM) — do not half-build it.

### F. SLA-breach as a lookup, surfaced as severity (AI Engineer 4, Data Analyst 5)
`slaBreachRisk` returns a **severity tag** from a named lookup `(scanState × zoneClass × courierPerfTier) → {p, severity, tag}` (~12–18 cells). **Monotonicity is a tested invariant** (later in timeline → higher; worse lane → higher). **Do not render the raw `p` as a percentage in the UI** — show the severity tag + smart tag only. Avoids fake-precision.

### G. Honest labels (AI Engineer 4)
Scorecard comparisons are **"zone average (seeded)"**, never "benchmark" (which implies external data the demo can't support). Cold-start and any modelled figure carry the **projected** ProvenanceTag.

### H. SHI ≡ MHI — separate index, not a reweight (Data Analyst Q6, PM 4)
**Do not fold** SCALE L1 metrics into the existing SHI blend (it's seller-attributable; courier metrics are partly outside the seller's control, and folding shifts the tested V2-E P10/P50/P90 distribution). Instead add a **Courier Health Index (CHI)** sub-panel beside SHI on the Console "Seller Success" tab, with a narrative bridge: *"Your CHI is pulling SHI down by ~Z points."* SHI ≡ MHI stays **one function with two labels** (label by `sellerType`) — guard with a test. The SHI invariant stays intact.

### I. Data model — derive, don't store (Tech Lead P0-2/P0-3)
- `zoneClass` → a pure selector `zoneClassFor(pincode)`, **not** an `Order` field.
- `scanTimeline` → a computed view `scanTimelineFor(order)` reading `Order.state` + timestamps via `orderMachine`, **not** a stored object that can contradict the state machine.
- Stored deltas only: `SKU.sensitivity`, `Order.courierId?`, `Order.routingDecisionId?`; new entities `Courier`, `CourierScorecard`, `SlaContract`, `RoutingRule`, `ExceptionCase`, `RoutingDecisionLog`, `AddressRisk`; extend `Seller.sellerType` → `'1P'|'3P'|'D2C'`.

### J. The 312 invariant (Tech Lead P0-4) — **non-negotiable**
Before seeding any SCALE decision into `s1`: decide the arithmetic explicitly. **Resolution:** the COD-RTO **hero** routing Decision is seeded into `s1`'s *today review* bucket and `bulkToday` auto count is reduced by 1 to absorb it (so `312 = 287/19/6` holds with the routing decision occupying one of the 6 "need-you"); all other SCALE decisions (auto-reroute View-record, penalize/restore, exception) go into the **historical** bucket (createdAt > 24h). Document the math in the seed comment. Add invariants: courierScore∈[0,1]; ranking total order; expectedLandedCost ties to paise; COD seed blocks the cheaper courier; fragile SKU excluded from non-compliant couriers; penalized courier ranks below its pre-penalty self; slaRisk monotonic.

### K. Domain-label fix (Tech Lead P0-1)
Seeded routing decisions pass `domainLabel: 'Logistics / courier (SCALE)'` explicitly via `buildDecision` (don't rely on the agent→label map which resolves `logistics`→`'Logistics / NDR-RTO'`).

### L. Festival/peak overlay (Supply-Chain M5) + tier2 split (Q3)
A seeded `contextMultiplier` (festival/strike window → per-lane RTO ×1.3–1.5) as a **configurable risk overlay**, not a demand model. Split `tier2` → `tier2_direct` / `tier2_relay` to capture the biggest within-class variance at low seed cost.

---

## 2. Feature tiering (PM 2 + UX) — published before any build

| # | SCALE feature | Tier |
|---|---|---|
| 1 | Courier Scoring Engine (the foundation) | **FULL-LOOP** |
| 5 | Dynamic SLA-breach prevention — **COD-RTO reroute = HERO** | **FULL-LOOP** |
| 5b | Auto-reroute-to-prevent-breach (auto-exec → View record) | **FULL-LOOP** (secondary) |
| 3 | Payment-mode-aware routing (COD gate, RTO-loss, RTO-insurance) | NAVIGABLE+SEEDED |
| 4 | SLA prediction & monitoring (risk queue + smart tags) | NAVIGABLE+SEEDED |
| 6 | SKU-sensitive routing | NAVIGABLE+SEEDED |
| 2 | Courier capability management (roster/scorecards) | NAVIGABLE+SEEDED |
| 7 | Feedback loop (deviation → reweight → downgrade/restore) | NAVIGABLE+SEEDED |
| 8 | SLA smart contracts + violation ledger | NAVIGABLE+SEEDED |
| 9 | Exception handling & recovery panel | NAVIGABLE+SEEDED |
| — | Routing A-B sandbox (Simulate) | NAVIGABLE+SEEDED (defer if tight) |

**Hero (Q4):** the **COD-RTO reroute** — the only flow with a human decision moment (drawer shows two couriers, scores compared, ₹ RTO-loss saved, seller taps Approve). Auto-reroute is the supporting View-record that proves autonomy-within-the-gate.

## 3. Surfaces (UX) — one home, tiered, gated
- **One "Logistics / SCALE" nav surface (Q5)** — do not scatter. It may **absorb M23 + M8 as sub-tabs** to keep the nav count flat. M6 gets the hero + a one-line cross-link; Terminal rail gets an SLA-risk **count badge**; Console (KAM) gets courier-partner health.
- **Scorecards:** tiered — card face = composite score + 7-day trend delta; peek = 2 worst sub-factors; expand = zone×payment×SKU matrix. Reuse `GroupedList`; at-risk couriers first.
- **SLA-risk queue:** grouped-summary (High/Med/Low collapsed, ≤3 per group, highest open). Reuse `GroupedList` + `SlaBadge` from `Orders.tsx`.
- **M16 routing config:** one-way-door controls (ban / sub-threshold whitelist / RTO-insurance) render **locked with a REVIEW badge + confirmation**, not plain toggles. Sliders (cost/SLA/RTO) tune freely.
- **Decision-log / explainability:** override heatmap one level inside the expand, `ProvenanceTag` per cell ([M]/[P]), single saturation channel.
- **Hero in the drawer:** two-row courier-comparison table (mirror `AllocationPanel`), `+₹ RTO-loss avoided [measured]` delta + a separate `COD cash-blockage [projected]` row.
- **A-B sandbox:** entry from M16 ("Test before activating"), real empty state, exit = a REVIEW-tier Decision through the drawer (not a silent save).

## 4. Build sequence (PM)
**V2-F AdAnalytics (already reviewed) → SCALE.** SCALE chunks:
- **Chunk A — engine + data model, no UI:** `courierRegistry.ts`, `courierEngine.ts` (separate, composed — Q1), `slaRisk.ts`, `courierLearn.ts`, `CourierModel` seam; data-model deltas (derived selectors); seed the SCALE world construction-fixed; **extend the invariant suite**. Gate: typecheck + vitest green, 312 intact.
- **Chunk B — the hero:** Logistics/SCALE home + the COD-RTO reroute Decision on M6 + M16 routing config.
- **Chunk C — secondary surfaces (all seeded):** scorecards, SLA-risk monitor, exception/recovery panel, decision-log/explainability, CHI sub-panel on Console, payment-aware + SKU-sensitive + smart-contract views.
- **Chunk D — extensions:** M23/M8 integrations, Console KAM courier health, Simulate A-B sandbox (defer if tight), Terminal SLA-risk badge.

## 5. Open questions — resolved
- **Q1** engine boundary → **separate `courierEngine.ts`, composed by the Fulfilment agent** (single-responsibility; doesn't break the 3 existing allocation tests).
- **Q2** determinism vs ML → deterministic registry **is** honest, provided the `CourierModel` seam makes the A-B arms genuinely differ and raw `p` is never shown as precision.
- **Q3** cardinality → **zone-class** is right for the seed; split `tier2` direct/relay.
- **Q4** hero → **COD-RTO reroute**.
- **Q5** footprint → **one Logistics/SCALE surface** (absorb M23+M8 as sub-tabs); cross-links elsewhere.
- **Q6** SHI roll-up → **separate CHI sub-panel**, SHI stays one-function-two-labels, distribution intact.
- **Q7** scope → tiering table in §2 (3 full-loop, rest navigable+seeded; A-B deferrable).

## 6. Cross-build note
D2C `sellerType` is **owned by SCALE** (confirmed) — extend `Seller.sellerType` in the SCALE build, before AdAnalytics touches persona infra. Guard SHI≡MHI as one function with two labels with a test.
