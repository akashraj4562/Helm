# Data Analyst Review -- Helm v2 Delta

**Reviewer:** Senior Data Analyst (Product Staff)
**Date:** 2026-06-23
**Scope:** v2 DELTA items only (SPEC-V2-DELTA.md). v1 spine (landed-margin engine, paisa tie-out, provenance tags, ledger, seed validator) is accepted as-is; not re-reviewed.
**Status going in:** Gate-2 review
**Status coming out:** CONDITIONAL PASS

---

## 1. Reliable ATP formula -- term-by-term audit

The spec states:

```
Reliable_ATP(source, SKU) =
  Raw_ATP
  - QC_hold
  - Damaged_blocked
  - Reserved
  - Raw_ATP x feed_age_risk(source)
  - Raw_ATP x (1 - fulfilment_rate(source))
  - Scarcity_reserve
```

### Term definitions (required before build)

| Term | Unit | Provenance | Definition required by builder |
|------|------|-----------|-------------------------------|
| Raw_ATP | units (integer >= 0) | measured | Physical count from the source feed (WMS, FBF, 3PL, channel). Timestamp of the feed snapshot must be stored alongside. |
| QC_hold | units | measured | Count of units currently in QC queue for this SKU at this FC/source -- not inferred, pulled from QC system state. Tagged: measured. |
| Damaged_blocked | units | measured | Units marked damaged/blocked in WMS. Tagged: measured. Not the same as QC_hold (a QC-clear unit may still be damaged). |
| Reserved | units | measured | Units hard-allocated to confirmed but un-dispatched orders + campaign locks (readiness gate, M8/M14). Must match the order state machine's reserved count exactly -- this is the single consistency point that can diverge. |
| feed_age_risk(source) | coefficient in [0, 1] | derived | Risk multiplier derived from the age of the last good feed for this source. Spec does not define the function -- see P0-1. |
| fulfilment_rate(source) | coefficient in [0, 1] | measured/derived | Rolling fulfilment rate of this source over the self-correcting reliability window (see section 6). Measured from historical dispatch records; derived into a rolling rate. |
| Scarcity_reserve | units (integer >= 0) | projected | Buffer held back for high-demand windows (campaigns, flash sales). Configurable per SKU/category/tenant. Tagged: projected. |

### The phantom identity -- consistency requirement

```
phantom(source, SKU) = Raw_ATP - Reliable_ATP
```

This must be computed from **the same Raw_ATP snapshot** used in the Reliable_ATP formula. The spec surfaces phantom on M5 (Inventory module) and the Decision Terminal rail. Both surfaces must read the same `reliableAtp.ts` pure function with the same snapshot inputs -- they cannot maintain independent copies of Raw_ATP or Reliable_ATP.

**Single source of truth rule:** `src/lib/reliableAtp.ts` is the one function that holds this formula. M5, the Decision Terminal, the allocation engine, the fulfilment agent, and the readiness gate (M8/M14) all call it. No agent, module, or seed file stores a pre-computed Reliable_ATP value that could silently diverge from the function. The seed stores the raw inputs; the function computes the output at call time.

**Drift tracking:** phantom grows when returns inflow outruns QC throughput. The spec flags this correctly. The drift metric is:

```
phantom_drift_rate(source, SKU) = delta(phantom) / delta(t)
```

This requires a time-series of (Raw_ATP, Reliable_ATP) snapshots per source/SKU. At minimum: snapshot on every feed ingestion event + on every QC-state change. Flag when drift_rate > configurable threshold for N consecutive periods.

### P0-1 -- feed_age_risk not defined (blocker for V2-A)

The spec names `feed_age_risk(source)` but does not define the function. This is load-bearing: a stale 3PL feed at Raw_ATP = 500 units with feed_age_risk = 0.4 yields a 200-unit deduction. Get it wrong and Reliable ATP is either too conservative (lost sales) or too permissive (phantom stock, cancellations).

**Required definition (builder must implement exactly one of these and document the choice):**

Option A -- step function:
```
feed_age_risk(source) =
  0.00   if age <= T1 (fresh threshold, e.g. 15 min for WMS, 4 h for 3PL)
  0.10   if T1 < age <= T2
  0.30   if T2 < age <= T3
  1.00   if age > T3  (feed treated as fully unreliable; Reliable ATP = 0 for this source)
```

Option B -- linear decay: `feed_age_risk(source) = min(1, age_hours / max_age_hours)`

Thresholds T1/T2/T3/max_age_hours must be **configurable per source type** (WMS vs 3PL vs channel vs FBF). Default values must be seeded. The self-correcting source-reliability mechanism (delta item 4) interacts with this: a source below the fulfilment_rate threshold triggers downgrade independently of feed age.

**This is P0. Without a defined feed_age_risk function, `reliableAtp.ts` cannot be written.**

---

## 2. IPOR -- definition, seeding, and reconciliation

### Precise definition

**IPOR (Inventory Perfect-Order Rate)**

```
IPOR =
  Numerator:   orders fulfilled exactly as promised (on time, complete quantity, correct item, no cancellation initiated by seller or phantom-stock cause)
  Denominator: accepted orders (orders that passed the readiness gate and were confirmed to the buyer)
  Window:      rolling 28 days (configurable; default 28d matches typical marketplace health review cycles)
```

**"Fulfilled as promised" means all four conditions hold simultaneously:**
1. Dispatched on or before the SLA cutoff (SDD/NDD/standard -- as applicable at confirmation time)
2. Correct SKU and quantity (no partial-ship without buyer consent)
3. No seller-initiated cancellation at any stage (buyer cancellations before dispatch do not penalize IPOR; system/phantom-stock cancellations do)
4. No return triggered within the promise window due to wrong-item/empty-box (detectable via ROBD + integrity verdict, M9/M10)

**Exclusions from denominator:** marketplace-initiated cancellations (e.g., fraud flags, payment failures) where the seller had no actionable path. These must be tagged with a distinct cause code and excluded from both numerator and denominator.

### Numerator/denominator events to instrument

| Event | Role | Required properties |
|-------|------|---------------------|
| order_confirmed | +1 to denominator | order_id, seller_id, tenant_id, sku, qty, promise_type (SDD/NDD/standard), sla_cutoff_ts, source_fc, reliable_atp_at_confirm |
| order_dispatched_on_time | +1 to numerator candidate | order_id, dispatch_ts, sla_met: bool |
| order_cancelled_seller | -1 from numerator; event for fallout | order_id, cancellation_cause (phantom_stock / qc_blocked / source_oos / oversell / stale_feed / promise_date_miss) |
| return_wrong_item_or_empty | -1 from numerator | order_id, return_cause, robd_verdict |
| order_partial_ship | conditional -- numerator deduction if no buyer consent | order_id, qty_promised, qty_shipped |

**Window boundary:** IPOR at time T counts orders with `order_confirmed.timestamp in [T-28d, T]`. An order confirmed on day 1 but cancelled on day 30 falls outside the window -- use `confirmed_ts` as the anchor, not `cancellation_ts`.

### Seeding honestly (not a suspicious round number)

The spec requires an IPOR figure on Today, Growth/P&L, and Console. Seeding 95.0% or 100.0% is a red flag -- it signals a made-up number.

**Seed protocol:**
1. Seed exactly N_accept accepted orders in the 28-day window (e.g., 247).
2. Seed exactly N_fallout fallout events with distinct causes drawn from the cause taxonomy (phantom_stock: 4, qc_blocked: 2, stale_feed: 1, promise_date_miss: 3, wrong_item_return: 2 = 12 fallout orders).
3. `IPOR_seed = (247 - 12) / 247 = 235 / 247 = 95.1%` -- computed from the seed data, not hard-coded.
4. The `validateSeedConsistency` validator must assert `IPOR == count(fulfilled_as_promised) / count(accepted)` to the first decimal place.

This ensures IPOR reconciles when the user drills from Today -> Growth -> Console -> M12 Promise-Fallout. Every surface reads the same seed orders, not a cached number.

**Counter-metric:** IPOR alone can be gamed by a seller who under-accepts (rejecting borderline orders to protect IPOR). Pair with **acceptance rate** (accepted / buyer-placed) as a guardrail. If acceptance rate falls below threshold while IPOR rises, flag in Account Health.

---

## 3. Seller Happiness Index (SHI) -- definition and distribution

### Component metrics and weights

The spec names the components but does not define weights, normalization, or distribution handling. This is the full definition:

| Component | Domain | Raw metric | Normalization to [0,100] | Suggested weight |
|-----------|--------|-----------|--------------------------|-----------------|
| Order-Fulfilment Rate (OFR) | Experience | dispatched on time / confirmed | linear: OFR x 100 | 25% |
| Return Rate (RR) | Experience | seller-fault returns / dispatched | inverted: (1 - RR) x 100; cap RR at 30% for normalization | 20% |
| sNPS (Seller Net Promoter Score) | Experience | % promoter - % detractor | linear rescale: (sNPS + 100) / 2 (maps [-100,+100] to [0,100]) | 20% |
| Platform-Engagement (PE) | Experience/Growth | DAU sessions or active-module breadth / benchmark | percentile rank across seller cohort, mapped to [0,100] | 10% |
| Seller-Retention (SR) | Growth | 1 if active in current + prior quarter; decay function if lapsed | binary or decay: 1.0 -> 0.0 over 90d lapse window x 100 | 10% |
| Revenue-Growth (RG) | Growth | (GMV_current_period - GMV_prior_period) / GMV_prior_period | clamp to [-50%, +100%]; rescale: (RG + 50) / 150 x 100 | 15% |

**Weights sum to 100%.** These are illustrative defaults -- all weights must be configurable per tenant in the Policy Engine.

**Composite formula:**

```
SHI(seller) = sum_i( weight_i x normalized_score_i )
```

**Normalization rules:**
- All component scores must be bounded [0, 100] before weighting. Never allow a single component to push SHI below 0 or above 100.
- Missing data (new seller with no sNPS yet): substitute the cohort median for that component and tag the composite as `[ASSUMPTION: insufficient data -- cohort median used]`.
- Weights applied to the normalized score, not the raw metric.

### Distribution, not just average -- required

The spec correctly warns that a few heavy users skew the average SHI. The Console must show:

| Display element | Definition |
|----------------|-----------|
| SHI distribution histogram | Buckets: 0-20 / 20-40 / 40-60 / 60-80 / 80-100, count of sellers per bucket |
| P10 / P50 / P90 | Percentile values of SHI across active sellers |
| Cohort breakdown | SHI by seller tier (Bronze/Silver/Gold/Platinum) and by GMV cohort (to detect whether top-GMV sellers skew the composite) |
| "At-risk" count | Sellers with SHI < 40 (configurable threshold) -- this is the actionable console signal, not the average |

**The average SHI alone is a vanity metric.** A platform where 80% of sellers have SHI = 30 and 20% have SHI = 95 will show an average SHI of ~43, obscuring the distribution problem. Only the histogram + percentiles expose this honestly.

**P1-1 -- SHI component weights not in spec.** The spec lists components but no weights. Builder will make up numbers. Weights must be declared in the spec (as configurable defaults) before V2-E build starts.

---

## 4. Cancellation true-cost -- deterministic pricing in the landed-margin engine

The spec states cancellation is priced at "LTV-loaded true cost (lost contribution + CS handling + apology + repeat-rate/LTV erosion)." This must be a deterministic formula, not a narrative.

### Component definitions

| Component | Formula | Unit | Provenance |
|-----------|---------|------|-----------|
| Lost_contribution | Selling_price - Variable_cost_to_serve (at the moment of cancellation) | Rs | derived (from landed-margin engine) |
| CS_handling_cost | configurable flat rate per cancellation event (default: Rs 45/cancellation, illustrative) | Rs | projected (configurable) |
| Apology_cost | configurable flat rate for apology voucher/communication (default: Rs 25, illustrative; 0 if platform does not issue apology) | Rs | projected (configurable) |
| LTV_erosion | P(churn | first_time_buyer) x LTV_first_time_buyer x indicator(order_is_first_order) + P(churn | repeat_buyer) x LTV_repeat_buyer x indicator(order_is_repeat_order) | Rs | projected (requires LTV seed values) |

**Full formula:**

```
Cancellation_true_cost =
  Lost_contribution
  + CS_handling_cost
  + Apology_cost
  + LTV_erosion
```

All four components must be present in the landed-margin engine output for every cancellation event. Each must carry its provenance tag (measured / projected / derived).

### Integration into the landed-margin engine

The cancellation true-cost is not a post-hoc analytics number -- it is an input to allocation decisions. When the fulfilment agent evaluates a split order or a thin-stock situation, it computes:

```
Expected_cost_of_cancel = P(cancel) x Cancellation_true_cost
```

This feeds the promise-reliability allocation formula (delta item 8). If `Expected_cost_of_cancel` exceeds the margin on the order, the agent should route to review rather than confirm.

**P0-2 -- LTV seed values required.** `LTV_first_time_buyer` and `LTV_repeat_buyer`, `P(churn | first_time_buyer)`, and `P(churn | repeat_buyer)` must be seeded as configurable constants (tagged: projected) before V2-A build. Without them, the cancellation true-cost formula has open variables and the landed-margin engine output is incomplete.

---

## 5. Seller P&L roll-up -- reconciliation to the landed-margin engine

The spec names: revenue, variable cost, contribution margin, fixed cost, EBIT, PAT, per-order unit economics (§12F). These must reconcile to the same orders and settlements visible in M11 (Payments) and the Decision Terminal.

### Roll-up structure

| Line | Definition | Source |
|------|-----------|--------|
| Gross revenue | sum(selling_price) across all settled orders in period | order state machine (delivered + settled) |
| Marketplace fees | sum(commission + collection_fee + fixed_fee + GST_on_fees) per order | landed-margin engine `marketplaceLines` |
| Net revenue | Gross revenue - Marketplace fees | derived |
| Shipping cost | sum(dim_weight x zone_rate) per order | landed-margin engine |
| Returns cost | sum(return_logistics + restocking_cost) per returned order | M9 Returns |
| Ads spend | sum(campaign_spend) in period | M13 Ads |
| Storage cost | FC storage charges (FBF/3PL) | M21 FBF |
| Working-capital cost | interest on float (M28 Wallet/Financing) | Cash wedge |
| Variable cost | Shipping + Returns + Ads + Storage + Working-capital | derived |
| Contribution margin | Net revenue - Variable cost | derived |
| Fixed cost | Configurable (SaaS fees, team, infra -- placeholder for demo) | projected (configurable) |
| EBIT | Contribution margin - Fixed cost | derived |
| Tax provision | TCS/TDS + GST output - GST input credit | M22 Tax |
| PAT | EBIT - Tax provision | derived |

**Reconciliation rule:** The sum of `marketplaceLines.net_payout` across all settled orders in the P&L period must equal `Net revenue` in the Seller P&L. The `validateSeedConsistency` function must assert this. If M11 Payments shows Rs 4,23,560 in settled payouts for a period, the Seller P&L Net revenue for that period must be Rs 4,23,560 -- not Rs 4,23,000 (rounding is a data integrity failure).

**Per-order unit economics:** the landed-margin engine already produces per-order economics. The Seller P&L per-order view is the average of landed-margin outputs across the period's orders, segmented by category/SKU where the seller drills. No new computation -- same engine, different aggregation window.

---

## 6. Preventability flag -- computation per fallout event

The spec defines the preventability flag as: "would Reliable ATP have blocked this failure?" This is a boolean classifier on each fallout event in M12 (Promise-Fallout).

### Computation

```
preventable(fallout_event) = true
  if fallout_event.cause in {
    phantom_stock,         -- Reliable ATP < 1 at time of confirmation; raw ATP > 0
    qc_blocked,            -- QC_hold > 0 at time of confirmation; was deducted by formula
    stale_feed,            -- feed_age_risk(source) > 0 at confirmation; deduction applied
    oversell,              -- Reliable ATP < qty_confirmed at confirmation time
    source_oos             -- Raw ATP > 0 but fulfilment_rate(source) too low to cover
  }

preventable(fallout_event) = false
  if fallout_event.cause in {
    promise_date_miss,     -- carrier/logistics failure after dispatch; ATP was sufficient
    wrong_item_return,     -- packing error not detectable by ATP engine
    buyer_cancel,          -- buyer-initiated; ATP was sufficient
    marketplace_cancel     -- platform-initiated; outside seller control
  }
```

**Data requirement:** to evaluate `preventable = true`, the system must log `reliable_atp_at_confirm` for every order at the moment of confirmation (the `order_confirmed` event, property listed in section 2). Without this snapshot, the preventability flag cannot be computed retroactively -- it requires the ATP state at confirmation time, not at fallout time.

**P0-3 -- `reliable_atp_at_confirm` must be stored on the order record.** This is not in the current order state machine spec. Add it as a required field on `order_confirmed`. Without it, the preventability flag is a narrative assertion, not a computed fact.

**The promote-to-shadow policy interaction (delta item 14):** the preventability flag also applies to Policy Engine shadows. If a shadow policy was active but not promoted, and a fallout occurs that the shadow would have prevented, `preventable_by_shadow = true`. This requires the Policy Engine to log the ATP-gate decision that would have fired under the shadow policy alongside the live decision. Same principle: compute from state-at-decision-time, not retroactively.

---

## 7. Self-correcting source reliability -- rolling-window rule

The spec names this mechanism (delta item 4) but does not define the threshold or the downgrade/restore rule. This is required before `reliableAtp.ts` can be written.

### Definition

**Tracking metric per source:**

```
rolling_fulfilment_rate(source, SKU, window) =
  fulfilled_orders(source, SKU, last N days) / confirmed_orders(source, SKU, last N days)
```

Default window: 14 days (configurable per source type). Minimum order count to evaluate: 10 orders (below this, insufficient data -- hold at last known rate or use category average).

**Downgrade rule:**

```
if rolling_fulfilment_rate(source) < DOWNGRADE_THRESHOLD (default: 0.80)
   AND consecutive_evaluation_periods >= 2  (prevents single-event overreaction)
then:
  source.reliability_status = DEGRADED
  feed_age_risk(source) += DEGRADATION_PENALTY (additive, default: 0.20)
  -- this reduces Reliable ATP from this source without fully zeroing it
  -- log: source_downgraded event (source_id, trigger_rate, new_penalty, timestamp)
```

**Restore rule:**

```
if rolling_fulfilment_rate(source) >= RESTORE_THRESHOLD (default: 0.90, higher than downgrade to prevent thrashing)
   AND consecutive_evaluation_periods >= 3  (recovery requires sustained improvement)
then:
  source.reliability_status = ACTIVE
  feed_age_risk(source) -= DEGRADATION_PENALTY  (restore to pre-downgrade level)
  -- log: source_restored event (source_id, recovery_rate, timestamp)
```

**Hysteresis:** downgrade at 0.80, restore at 0.90. This prevents oscillation when a source hovers at the boundary.

**Seed requirement:** the spec requires a seeded example of a source auto-downgraded over a rolling window (§9). The seed must include:
- A source with 14-day history
- At least 2 evaluation windows below 0.80
- The `source_downgraded` event in the decision ledger
- The `reliable_atp_at_confirm` values for orders during degraded vs active status (to show the formula deducting more during degraded periods)

**P1-2 -- thresholds not in spec.** DOWNGRADE_THRESHOLD, RESTORE_THRESHOLD, window, minimum order count, and DEGRADATION_PENALTY must be declared as configurable constants in the spec before V2-A build. Builder will otherwise make up values that may not be coherent.

---

## 8. Instrumentation gaps in the v2 delta

The following events are referenced by v2 features but not yet in the tracking plan:

| Event | Trigger | Required properties | Feeds |
|-------|---------|--------------------|----|
| reliable_atp_computed | Every ATP computation | source, sku, raw_atp, reliable_atp, phantom, all deduction terms, snapshot_ts | Drift tracking, M5, Terminal |
| order_confirmed | Order confirmation | order_id, seller_id, sku, qty, reliable_atp_at_confirm, promise_type, sla_cutoff_ts | Preventability flag, IPOR denominator |
| order_fallout | Any cancellation/return cause | order_id, cause (taxonomy), preventable: bool, true_cost_rs | M12, Ledger |
| source_downgraded | Source reliability drops below threshold | source_id, trigger_rate, prior_status, new_penalty | Self-correcting reliability, Ledger |
| source_restored | Source reliability recovers | source_id, recovery_rate, prior_status | Self-correcting reliability, Ledger |
| phi_drift_flagged | Phantom drift rate exceeds threshold | source, sku, drift_rate, window_periods | M5, Account Health |
| robd_verdict_recorded | Return inspection complete | order_id, return_id, verdict (clean/damaged/wrong_item/empty_box), media_attached: bool | M9/M10 integrity verdict, IPOR |
| integrity_verdict_issued | Fused serial+video+ROBD+L/B/H | order_id, serial_match: bool, video_clean: bool, robd_clean: bool, lbh_match: bool, overall_verdict | M10, Claims, IPOR |
| shi_computed | SHI calculation for a seller | seller_id, period, component_scores (object), weights (object), shi_composite, data_quality_flags | Console, segmentation |

**P0-3 (reiterated):** `reliable_atp_at_confirm` on `order_confirmed` is the single most critical instrumentation addition. Every downstream v2 feature that requires the preventability flag, IPOR integrity check, or promise-reliability attribution depends on this one property being logged at confirmation time.

---

## 9. RICE validation -- v2 delta features

The spec does not provide RICE scores for v2 delta items. The following represent the data analyst's calibration assessment for the most claim-bearing features:

| Feature | Reach claim | Impact claim | Data analyst verdict |
|---------|------------|-------------|---------------------|
| Reliable ATP / phantom reduction | "every promise, listing, allocation reads Reliable ATP" -- effectively 100% of order flow | Cancellation rate reduction | CREDIBLE in direction; magnitude not claimed -- appropriate. Reach is genuine (order-flow wide). |
| IPOR as NSM | Headline metric for promise integrity | "fulfilled-as-promised" | CREDIBLE as a metric design choice. Calibration concern: IPOR is sensitive to denominator definition (accepted vs placed). Denominator must be locked before v2 ships. |
| SHI (0-100 blend) | Console + Growth surfaces | Platform health signal | OPTIMISTIC. SHI is a composite with unstated weights -- any claimed "improvement" in SHI will be uninterpretable until weights are fixed. Distribution display partially mitigates this but does not substitute for defined weights. |
| Cancellation true-cost | Every cancellation event | Allocation quality improvement | CREDIBLE as a formula. Risk: LTV inputs are projected/assumed. Must be tagged as such on every cancellation true-cost output shown in the UI. |
| Self-correcting source reliability | Sources with poor fulfilment history | Phantom stock reduction | CREDIBLE mechanism. Risk: insufficient historical data to compute rolling_fulfilment_rate in early days -- seed must show at least one full 14-day window of events. |

**Key assumption at risk across all v2 features:** the entire promise-integrity stack assumes `reliable_atp_at_confirm` is logged. If that field is absent at build time, IPOR, preventability flags, and fallout attribution all degrade to manual reconstruction -- which is not possible at scale. This is the single most important data-integrity requirement in v2.

---

## 10. Metric definition tables (summary)

### Reliable ATP

| Parameter | Value |
|-----------|-------|
| Formula | `Raw_ATP - QC_hold - Damaged_blocked - Reserved - Raw_ATP x feed_age_risk(source) - Raw_ATP x (1 - fulfilment_rate(source)) - Scarcity_reserve` |
| Unit | units (integer; floor at 0, never negative) |
| Computed by | `src/lib/reliableAtp.ts` (single source of truth) |
| Inputs provenance | Raw_ATP: measured; QC_hold: measured; Damaged_blocked: measured; Reserved: measured; feed_age_risk: derived; fulfilment_rate: measured/derived; Scarcity_reserve: projected |
| phantom | `Raw_ATP - Reliable_ATP` (same snapshot) |
| Drift | delta(phantom) / delta(t) per source/SKU time series |

### IPOR

| Parameter | Value |
|-----------|-------|
| Numerator | Orders fulfilled exactly as promised: dispatched on time, correct SKU/qty, no seller-initiated cancel, no wrong-item/empty-box return |
| Denominator | Accepted orders (passed readiness gate, confirmed to buyer; excludes marketplace-initiated cancels) |
| Window | Rolling 28 days, anchored on order_confirmed.timestamp |
| Seed approach | Compute from seed order events; do not hard-code; assert via validateSeedConsistency |
| Counter-metric | Acceptance rate (accepted / buyer-placed); guards against gaming by under-accepting |

### SHI

| Parameter | Value |
|-----------|-------|
| Components | OFR (25%) / Return Rate inverted (20%) / sNPS rescaled (20%) / Platform-Engagement percentile (10%) / Seller-Retention decay (10%) / Revenue-Growth clamped (15%) |
| Formula | Weighted sum of normalized [0,100] component scores |
| Range | [0, 100] |
| Missing data | Substitute cohort median; tag with [ASSUMPTION] |
| Console display | Histogram (5 buckets) + P10/P50/P90 + cohort breakdown + at-risk count (SHI < 40) |

---

## P0/P1 contributions

### P0 -- resolve before V2-A scaffolding begins

| # | Finding | Impact if unresolved |
|---|---------|---------------------|
| P0-1 | `feed_age_risk(source)` function undefined. Step-function or linear-decay form, thresholds, and per-source-type configurability must be specified. | `reliableAtp.ts` cannot be written. Entire v2 promise-integrity stack blocked. |
| P0-2 | LTV seed values undefined (`LTV_first_time_buyer`, `LTV_repeat_buyer`, churn probabilities). Must be seeded as configurable projected constants. | Cancellation true-cost formula has open variables; landed-margin engine output for cancellation events is incomplete. |
| P0-3 | `reliable_atp_at_confirm` not on the order record. Must be added to `order_confirmed` event and order state machine. | Preventability flag is uncomputable. IPOR integrity attribution is uncomputable. Promise-Fallout (M12) cannot distinguish preventable from non-preventable fallout. |

### P1 -- resolve before the relevant chunk build begins

| # | Finding | Relevant chunk |
|---|---------|---------------|
| P1-1 | SHI component weights not declared in spec. Builder will invent weights; SHI will be uninterpretable. Declare as configurable defaults before V2-E. | V2-E |
| P1-2 | Self-correcting source reliability thresholds (DOWNGRADE_THRESHOLD, RESTORE_THRESHOLD, window, min order count, DEGRADATION_PENALTY) not in spec. Builder cannot implement the downgrade/restore rule. | V2-A |
| P1-3 | IPOR denominator boundary not specified for marketplace-initiated cancellations. Add explicit cause-code taxonomy and exclusion rule. | V2-A |
| P1-4 | SHI -- missing data substitution rule not in spec. New sellers or sellers with no sNPS data will produce undefined SHI. Add cohort-median substitution + [ASSUMPTION] tag rule. | V2-E |
| P1-5 | Phantom drift_rate threshold for flagging not defined. Add configurable threshold (e.g., drift_rate > 5% of Raw_ATP per hour for 3 consecutive periods). | V2-A |
| P1-6 | Seller P&L period definition not in spec. Day / Week / Month / Rolling-28d? Builder will pick arbitrarily. Must match M11 settlement cycle windows. | V2-E |
| P1-7 | SHI distribution display spec absent. Console currently has no design for histogram/percentiles. UX reviewer should pick this up; data analyst flags it as a measurement gap. | V2-E |

---

### Data Analyst verdict: CONDITIONAL PASS

The v2 delta's metric design is architecturally sound -- Reliable ATP as a pure function with provenance-tagged inputs, IPOR as a ratio anchored on confirmed orders, SHI as a weighted blend with distribution display, and cancellation true-cost as a deterministic formula feeding allocation. The direction is right and the discipline is consistent with the v1 spine.

Three P0s block V2-A scaffolding: `feed_age_risk` is undefined (the formula cannot be implemented), LTV constants are unseeded (cancellation true-cost has open variables), and `reliable_atp_at_confirm` is absent from the order record (preventability and IPOR integrity attribution are uncomputable). All three are specification gaps, not design flaws -- they are fixable in one pass before build starts.

The single most important data-integrity requirement in v2 is: **log `reliable_atp_at_confirm` on every `order_confirmed` event.** Everything downstream -- IPOR, preventability flags, promise-fallout attribution, the self-correcting reliability calibration loop -- depends on knowing what the ATP engine saw at the moment of commitment. Retroactive reconstruction is not possible at scale. This field must be present from the first order confirmed on v2 code.
