# Data Analyst Review -- Helm Seller Portal Spec

**Reviewer:** Senior Data Analyst, Product Staff
**Spec:** `docs/SPEC-HELM.md`
**Review date:** 2026-06-22
**Scope:** Formula tie-out, provenance model, ledger precision, KPI consistency, seed integrity. Not UX, tech stack, or agent architecture.

---

## 1. The Canonical Landed-Margin Formula

The spec (§1 Doctrine, §3 Shared Intelligence, §5 M11) describes the landed-margin engine as "the spine" but never writes the formula in one place. A builder seeding ~200 orders across 31 modules will implement this in at least four locations (the engine itself, M11 payout breakdown, the Decisions drawer, and Owner Growth & P&L). Without a single canonical definition, those four implementations will diverge at the paisa level the moment a rate input or rounding convention differs by one line of code.

### 1.1 Canonical formula (explicit, by term)

```
Net Landed Margin (₹) =
  SP                    -- Selling Price (₹)
  - COM                 -- Commission (category-rate x SP)
  - COL                 -- Collection fee (~2% x SP)
  - FXD                 -- Fixed order-handling fee (₹ per order, tier/category-dependent)
  - SHIP                -- Shipping fee (dim-weight x zone-rate matrix)
  - GST_FEES            -- GST on marketplace fees (18% x (COM + COL + FXD + SHIP))
  - TCS                 -- Tax Collected at Source (1% x SP, marketplace collects on behalf of seller)
  - TDS                 -- Tax Deducted at Source (applicable to certain seller categories; illustrative default 1%)
  - RRC                 -- Returns-Risk-Adjusted Cost (return_propensity x (return_shipping + restocking_loss))
  - ADS                 -- Attributed Ad Spend (cost-per-order from active campaigns for the SKU)
  - STO                 -- Storage Cost (volume x daily-rate x days-held)
  - WCC                 -- Working-Capital Cost (net_receivable x days_to_settlement x cost_of_capital_daily_rate)
  -----------------------------------------------------------------------
  = Net_Margin          -- Net Landed Margin (₹); must equal payout minus seller cost-basis
```

**Signed conventions:** all fee terms are deducted (positive values = deductions). SP is positive. The result can be negative (a loss-making order).

### 1.2 Term definitions and provenance tags

Every numeric input must carry a provenance tag: `{value, basis: measured|projected, confidence?: %, source: string}`. The table below defines each term, its unit, and its default basis.

| Term | Unit | Basis | Source | Notes |
|---|---|---|---|---|
| SP | ₹ | measured | Order record | The actual selling price at time of dispatch, not MRP. |
| COM | ₹ | measured | Marketplace fee schedule x category code | Rate is a configurable rule; the rate itself is "measured" (published by the platform); the monetary amount is derived. |
| COL | ₹ | measured | ~2% x SP, configurable | Applied on gross order value. COD orders may carry a higher rate -- specify in the rate config. |
| FXD | ₹ | measured | Configurable per category/tier | Single fixed fee per fulfilled order; does not apply to cancellations pre-dispatch. |
| SHIP | ₹ | measured or projected | Dim-weight x zone matrix | If the order has shipped and the AWB is reconciled: measured. If the order is pending dispatch or a simulation: projected from declared dim-weight. This is the dominant source of measured-vs-projected divergence and the root cause of weight-discrepancy disputes. Flag explicitly. |
| GST_FEES | ₹ | derived | 18% x (COM + COL + FXD + SHIP) | GST on fees, not on SP. Derived deterministically from the fee sum. |
| TCS | ₹ | measured | 1% x SP (illustrative default, configurable) | Marketplace collects on behalf of seller. Show as a deduction from payout; reconcile with M22 GSTR-3B. |
| TDS | ₹ | measured or projected | Per TDS certificate / configurable rate | Depends on seller PAN category. Projected until certificate arrives; measured once reconciled. |
| RRC | ₹ | projected | return_propensity x (return_shipping + restocking_loss) | Always projected at order time. Becomes measured at return closure. The distinction must be preserved in the ledger. |
| ADS | ₹ | measured or projected | Campaign spend attributed to order via last-click or assisted attribution model | Projected for in-flight campaigns; measured post-click window. Attribution model must be declared and consistent across M13 (Ads) and the margin engine. |
| STO | ₹ | projected or measured | Volume x daily_storage_rate x days_held | FBF SKUs: measured from FC storage invoice. Self-ship: projected or zero. |
| WCC | ₹ | projected | net_receivable x days_to_payout x daily_cost_of_capital | Always projected at order time (payout date is not yet known). Express as: (SP - direct_deductions) x (estimated_settlement_days / 365) x annual_cost_of_capital_rate. Configurable. |

**Critical note on RRC:** Return-risk-adjusted cost is the one term that cannot be known deterministically at order time. It is always projected. The ledger must eventually replace the projected value with the measured actual when a return is received and QC-classified. If the spec does not model this replacement, the ledger cannot calibrate RRC accuracy and the precision claim breaks.

### 1.3 The single source of truth

**There is one engine. There is one call to it. Every surface reads the engine's output -- it never re-computes.**

Concretely:
- The landing-margin engine is a pure function: `computeMargin(order, rateConfig) -> MarginBreakdown`.
- M11 payout breakdown renders `MarginBreakdown` directly -- it does not re-derive fees.
- The Decisions drawer renders `MarginBreakdown.impact_delta` for a proposed action -- it calls `computeMargin(order_modified_by_action) - computeMargin(order_current)`.
- Owner Growth & P&L aggregates `MarginBreakdown.net_margin` summed over the time window -- it does not re-aggregate from raw order fields.
- Simulations call `computeMargin` with projected inputs flagged as `basis: projected`.

If the builder implements even one "quick compute" outside this function, the numbers will diverge on the reviewer's screen. This is P0.

---

## 2. Provenance Model -- Data Contract

The spec requires "measured vs projected -- never fake precision" (§1 Doctrine, §3 Shared Intelligence). This is a data contract that must be defined before scaffolding because it shapes the schema, the UI rendering logic (measured values render differently from projected), and the ledger.

### 2.1 The ProvenanceTag contract

Every numeric input in the system carries:

```
ProvenanceTag {
  value:       number       -- the numeric value (₹, %, count, days, etc.)
  basis:       "measured"   -- sourced from a confirmed real-world event
               | "projected" -- estimated from a model, rate, or historical average
               | "derived"   -- computed deterministically from measured inputs
  confidence?: number       -- 0-100, required when basis = "projected"
  source:      string       -- human-readable: "order_record", "rate_config_v3", "return_propensity_model", "last_close_rate", etc.
  as_of:       ISO8601      -- timestamp of the measurement or projection
  settled_at?: ISO8601      -- populated when a projected value is replaced by a measured one (ledger update)
}
```

**Rules:**
1. `derived` is a subset of `measured` -- it has no uncertainty once its inputs are measured. Do not display a confidence % for derived values.
2. A `projected` value with no `confidence` field is a bare number and violates the contract. The UI must not display it without a confidence indicator.
3. When a `projected` value is later reconciled (e.g., RRC at return closure, SHIP after AWB reconciliation, TDS after certificate), the ledger record must preserve both the original projected value and the final measured value. The delta is the training signal for the precision claim.
4. The Policy Engine's "promote-to-shadow" feature (§3) depends on this contract: shadow runs compare projected outcomes from a candidate policy against measured actuals from the live policy. This only works if the data contract is enforced from day one.

### 2.2 UI rendering rules (for the builder, not the UX reviewer)

The data analyst specifies the rendering rule because it enforces the contract visually:
- `measured` values: display as plain ₹ figure.
- `projected` values: display with a tilde prefix and confidence badge, e.g. "~₹124 (82% conf)".
- `derived` values: display as plain ₹ figure with no badge (deterministic).
- Aggregate views (Owner P&L, Today KPIs): if any constituent is `projected`, the aggregate label must read "includes projections" with a tooltip listing which terms are projected.

This is the mechanism that prevents "never fake precision" from being a principle only in the README.

---

## 3. The Ledger and the >=85% Precision Claim

### 3.1 What "precision" means operationally

The spec states "a stated precision (target >= 85%)" (§1 Doctrine, §6). This number has no meaning until the metric is defined. Here is the definition:

**Precision (per decision type):**

```
Precision = 1 - mean( abs(predicted - actual) / actual )

Computed over:
  - The population of closed decisions (decisions where the actual outcome is now known)
  - Within a rolling 30-day window (sufficient to include one full payout cycle)
  - Separately for each decision type (pricing, repricing, restock, SPF claim, etc.)
    because a pricing decision has a different error distribution than a returns-risk estimate
  - Excluding decisions where the actual outcome is missing (not yet closed)
    -- these are "outstanding"; their exclusion must be surfaced, not silently dropped

The 85% threshold means: on average, the predicted outcome is within 15% of the actual outcome.
```

**Why not a simpler count-based precision?** A count-based definition (predicted_vs_actual within ±X% for Y% of decisions) is also acceptable and easier to explain in the UI. If the builder chooses this, define X (e.g., 20% error band) and Y (e.g., 85% of closed decisions). The threshold must be declared before the ledger is built, not tuned after seeing the seed data.

### 3.2 The ledger schema (minimum viable)

```
ledger_entries {
  id:                 UUID (primary key)
  decision_id:        FK -> decisions
  decision_type:      string (pricing | restock | spf_claim | reprice | ndr_reattempt | ...)
  agent_id:           string
  predicted_outcome:  JSON (MarginBreakdown or outcome-specific struct)
  predicted_at:       ISO8601
  actual_outcome:     JSON | null
  actual_at:          ISO8601 | null
  status:             "open" | "closed" | "voided"
  precision_delta:    number | null  -- abs(predicted - actual) / actual, populated on close
  notes:              string | null
}
```

**Close events** -- what causes a ledger entry to close (actual outcome populated):
| Decision type | Close trigger |
|---|---|
| Pricing / repricing | Payout cycle reconciled for the SKU in the relevant period |
| Restock | Subsequent order fulfilled from the restocked inventory |
| SPF claim | Claim status = accepted/rejected + reimbursement amount posted |
| NDR reattempt | Order delivered confirmed OR RTO confirmed |
| Sale-event simulation | Payout cycle reconciled after the sale event |
| RRC projection | Return received, QC classified, refund/restock path completed |

### 3.3 Seeded precision -- honest calibration

For a seeded build, "actual" values must be generated in a way that produces realistic precision, not suspiciously perfect scores that undermine the demo's credibility.

**Recommended seeding approach:**

1. Generate all predicted outcomes first, using the margin engine with the defined rate config.
2. For closed decisions (the ~60-day seed window provides roughly 40-50 closed decisions if seeded well), generate actuals by applying a realistic noise model:
   - Pricing decisions: actual GMV impact = predicted x (1 + N(0, 0.12)) -- 12% std dev reflects real demand variance
   - RRC: actual return rate = predicted x (1 + N(0, 0.20)) -- 20% std dev; returns are the noisiest input
   - Shipping (SHIP): actual = predicted x (1 + N(0, 0.08)) -- 8% std dev; weight discrepancies are the driver
   - SPF claims: actual reimbursement = predicted (claims are deterministic once accepted) or 0 (if rejected); model a 15% rejection rate
3. Resulting precision should land naturally around 82-88% -- credible, not perfect.
4. Leave ~30% of ledger entries in "open" status (decisions from the last 14 days where actuals aren't in yet). This is realistic and shows the system's live state.

**What to avoid:** Do not seed actuals = predicted exactly. A precision score of 100% on a demo signals the ledger is not real.

### 3.4 Precision display in the UI

The precision claim must be displayed as:
```
Ledger precision: 84.2% (last 30 days, 47 closed decisions)
Outstanding: 23 decisions (actuals pending)
```

Never display precision without (a) the sample size, (b) the time window, and (c) the count of outstanding decisions excluded. A 100% precision on 2 decisions is not a claim.

---

## 4. Confidence as % -- Operational Definition and Calibration

### 4.1 What confidence means in this system

The spec uses confidence % in two contexts that must not be conflated:

**Context A -- Routing confidence** (§1 Doctrine, §7 Guardrails): the probability that a proposed action will achieve its predicted outcome within acceptable error bounds. This determines the routing gate: >=97% auto-execute, >=90% 1-tap, >=75% review, <75% escalate.

**Context B -- Input confidence** (the ProvenanceTag contract above): the confidence in a projected input value (e.g., "return propensity = 18%, confidence 74%").

These are different numbers. The routing confidence is a function of the individual input confidences. If the builder conflates them, a decision with a 90% routing confidence could contain an input tagged at 45% confidence -- which means the auto-execution gate is misleading.

### 4.2 How routing confidence is computed (must be specified before build)

The spec does not define how routing confidence is derived from input confidences. This is a gap. Two acceptable approaches:

**Option A -- Weakest-link:** routing_confidence = min(input_confidences). Simple, conservative, easy to explain. If any input is uncertain, the whole decision is uncertain.

**Option B -- Weighted composite:** routing_confidence = weighted_average(input_confidences, weights_by_term_sensitivity). More accurate but requires defining sensitivity weights per term.

**Recommendation:** Option A for the seed build. Document as a named rule ("confidence = weakest input"). This is defensible, matches the "never fake precision" doctrine, and is calibratable against the ledger.

### 4.3 Calibration risk -- arbitrary confidence

The single largest risk in the spec's AI layer is arbitrary confidence values that sound precise but are not grounded in anything calibratable. A "94% confidence" on a repricing recommendation is credible only if the ledger shows that decisions at 90-97% confidence have actually achieved their predicted outcomes at that rate. Without ledger calibration, confidence numbers are decoration.

**For the seed build:** confidence values must be generated from the noise model (§3.3 above), not hand-crafted per decision. The seeded ledger must show that high-confidence decisions outperform low-confidence decisions in precision -- even by a small, believable margin. This is the minimum bar for the ledger to function as a real learning signal.

### 4.4 The confidence gate -- a specific data integrity requirement

When a decision is auto-executed at >=97% confidence, the ledger entry must record:
- The confidence value at time of decision
- The actual outcome once known
- The confidence bucket (97-100, 90-97, 75-90, <75) -- so the system can later compute "of all decisions at the 90-97% bucket, what % achieved their predicted outcome within 15%?"

This is the calibration loop. Without it, the confidence gate is a policy, not a learning mechanism.

---

## 5. Per-Persona KPIs as Mechanisms (Principle 12 alignment)

### 5.1 Operator Today counts (§4)

The spec states: "312 decisions overnight -- 287 auto-executed, 19 clustered into 4 patterns, 6 need you."

| KPI | Well-defined? | Issues and required definition |
|---|---|---|
| 312 "decisions overnight" | No | "Overnight" undefined. Define as: decisions evaluated by the router between 00:00 and 07:00 IST. "Decision" = one router invocation with one outcome. A single order touching 3 agents = 3 decisions. |
| 287 "auto-executed" | Partial | Well-defined if the routing gate is respected. The number must equal: decisions where routing_confidence >= 97% AND no policy block AND below-cap. Must reconcile: 287 + 19 + 6 = 312. |
| 19 "clustered" | No | "Clustered" undefined. Define as: decisions grouped by the router into a pattern where the same action resolves multiple items (e.g., "all 9 fashion SKUs priced below Buy-Box by 3-8% -- 1-tap re-prices all 9"). Clustering is a UI construct, not a routing construct. The 19 items cluster into 4 patterns. 4 patterns + 6 individual items = total review queue items the operator sees. |
| 6 "need you" | Partial | These are decisions where routing_confidence < 75% OR policy block OR never-auto-act category. Well-defined if the routing gate is defined. But: does "need you" include decisions currently in the review queue from prior batches? Or only new overnight decisions? Specify. |
| 312 consistency check | No | 287 + 19 + 6 = 312. This must hold as an arithmetic invariant. The seed must satisfy: sum(auto_executed) + sum(clustered_items) + sum(escalated) = total_decisions_in_window. If the Today screen ever shows a number that does not reconcile, the operator's trust breaks. |

**Mutual consistency requirement:** The 312 decisions in Today must tie to the Decisions queue -- if the operator opens the queue, they must see 19 + 6 = 25 unresolved items (the 287 auto-executed items are View record, not actionable). This is a cross-surface KPI consistency constraint that the seed must enforce.

### 5.2 Owner Growth & P&L (§4)

| KPI | Well-defined? | Issues |
|---|---|---|
| GMV | No | Define: sum(SP) for all orders dispatched in the time window. Cancelled pre-dispatch orders excluded. COD orders: counted at dispatch (not at delivery). Include a "returns netted" variant for Owner view. |
| AOV | No | Define: GMV / count(dispatched_orders). Not "average order value including cancellations." The denominator matters. |
| Units | No | Define: sum(quantity) per dispatched order, not per SKU or per order line. |
| "Wins" | No -- most problematic | The spec names a "Wins" surface for the Owner but never defines what a "Win" is. Define: a decision where the ledger shows actual_outcome >= predicted_outcome x 0.90 (i.e., within 10% of target or better). A "Win" is a closed ledger entry with precision_delta <= 0.10. This makes Wins a function of the ledger -- measurable and honest. |
| Cash (working capital) | No | Define: sum(net_receivable) for dispatched-but-not-yet-paid orders + wallet balance - outstanding ad spend liability - active loan repayment due in next 7 days. This is the cash-flow view. Must reconcile with M11 pending settlements. |

**The same GMV on every screen** -- the spec requires cross-surface consistency. The definition above (sum of SP for dispatched orders, excluding pre-dispatch cancellations) must be the one formula used in Today's Operator KPIs, Owner Growth & P&L, M2 Home Dashboard, and any Agent recommendation that references GMV impact. If the Decisions drawer cites a "+₹2.1L GMV/wk" impact for a pricing recommendation, that ₹2.1L must use the same GMV definition.

### 5.3 Admin Console analytics (§4)

| KPI | Well-defined? | Issues |
|---|---|---|
| Agent health | No | Define: for each agent, compute (decisions_routed_correctly / total_decisions) in a 7-day window, where "correctly" means the routing matched the confidence gate. A routing that auto-executed a 94% confidence decision (should have been 1-tap) is an agent health defect. |
| Signal (build-next confidence) | No | Signal items carry a confidence % (§4). Define: confidence = fraction of seeded seller-interaction evidence that supports the feature hypothesis. For a seeded build, these are illustrative; but the % must come from a declared count, e.g. "17 of 22 sellers in the last 30 days triggered the scenario this feature would address." Not a hand-picked number. |
| Reconciliation issues (Admin) | No | Define: count of open ledger entries where abs(predicted - actual) / actual > 0.20 AND status = closed AND precision_delta > 0.20. These are the decisions that missed the 85% precision target. The Admin sees them as an SLA issue. |

### 5.4 M11 Payout -- the critical reconciliation view (§5)

The spec requires: "per-order payout breakdown that reconciles exactly (selling price - commission - collection - fixed - shipping - GST on fees - tax = net)" and "a reconciliation view (orders -> settled -> pending -> in-dispute)."

This is the hardest KPI consistency requirement in the spec. The reconciliation view must satisfy:

```
sum(orders.SP)
- sum(all fee deductions per the canonical formula)
= sum(settled.net_payout)
  + sum(pending.net_receivable)
  + sum(in_dispute.amount_at_risk)
  + sum(on_hold.amount)
```

Any residual (the left side minus the right side) must be zero or explicitly labeled "unreconciled" with a drill-through. If the seed produces a non-zero residual that is silently dropped, the reconciliation view is broken and the "tie out to the paisa" doctrine is violated.

---

## 6. Seed Integrity -- Constraints the Seed Must Satisfy

~200 orders over 60 days must satisfy the following integrity constraints. These are not suggestions -- they are the minimum bar for a believable, non-contradictory demo.

### 6.1 Order lifecycle integrity

```
Constraint 1 (state machine):
  Every order must be in exactly one valid lifecycle state.
  Valid terminal states: delivered | cancelled_pre_dispatch | rto | returned.
  Valid non-terminal: new | confirmed | packed | ready_to_ship | shipped | out_for_delivery.
  No order may skip a mandatory state (e.g., no order goes from "confirmed" to "shipped" without "packed").

Constraint 2 (time ordering):
  For every order: created_at < confirmed_at < packed_at < shipped_at < delivered_at.
  No backwards timestamps.

Constraint 3 (inventory side-effects):
  sum(confirmed_orders.qty_reserved) <= sum(inventory.available + inventory.reserved)
  Every delivered order decrements inventory.available by qty.
  Every returned-and-restocked order increments inventory.available.

Constraint 4 (payout eligibility):
  Only delivered orders appear in settled or pending payouts.
  Cancelled pre-dispatch orders appear as full refunds (no net deduction).
  RTO orders: net payout = 0 + COD cash recovery (if applicable) - return shipping cost.
```

### 6.2 Settlement cycle integrity

```
Constraint 5 (reconciliation balance):
  For each completed settlement cycle:
    sum(orders_in_cycle.net_margin_from_engine) = settlement.net_payout_transferred
    Delta must be zero or < ₹1 (rounding only).

Constraint 6 (status coverage):
  The seed must include at minimum:
    - 1 completed settlement cycle (all orders fully reconciled, UTR present)
    - 1 partially-complete cycle (some orders settled, some pending)
    - 1 cycle with at least 1 in-dispute order
    - 1 payout on hold (account health reason)
  This produces a non-trivial reconciliation view.
```

### 6.3 Dispute and SLA breach rates

For ~200 orders over 60 days, realistic rates (based on Indian marketplace benchmarks -- illustrative, not sourced):

| Event type | Target seed count | Rate | Notes |
|---|---|---|---|
| Late dispatch (SLA breach) | 8-12 orders | 4-6% | Higher than avg for demo visibility |
| NDR (non-delivery) | 6-10 orders | 3-5% | Includes reattempt cases |
| RTO confirmed | 4-8 orders | 2-4% | Subset of NDR cases |
| Returns initiated | 14-20 orders | 7-10% | Mix of customer returns + courier returns |
| Weight-discrepancy disputes | 3-5 | 1.5-2.5% | Against shipped orders |
| SPF claims raised | 4-6 | 2-3% | Against delivered or RTO orders |
| Open SPF claims | 2-3 | -- | Not yet resolved |
| Rejected SPF claims (with appeal window) | 1 | -- | Demonstrates appeal path |

These counts are small enough to seed manually but large enough to populate every status tab and create realistic trend charts. If the seed uses uniform random distribution of events, trends will be flat -- use a slight upward trend on volume (earlier days have fewer orders) and a periodic RTO spike to make the dashboard interesting.

### 6.4 Ledger seed constraints

```
Constraint 7 (open/closed ratio):
  Approximately 60% of ledger entries = closed (decisions from before day -14)
  Approximately 30% of ledger entries = open (decisions from days -14 to today)
  Approximately 10% = voided (decisions overridden before execution)

Constraint 8 (precision distribution):
  Closed entries: precision_delta distribution ~ N(0.08, 0.06) clipped to [0, 0.40]
  This yields ~84% of entries with precision_delta <= 0.15, consistent with the >=85% claim.
  Do not seed precision_delta = 0.00 for any entry.

Constraint 9 (confidence bucket coverage):
  Seed at least 5 closed entries in each confidence bucket:
    97-100% (auto-executed), 90-97% (1-tap), 75-90% (review), <75% (escalated)
  This lets the Admin Console show a calibration curve across buckets.
```

### 6.5 KPI cross-surface consistency (anti-divergence rules)

The following numbers must be the same everywhere they appear:

| Number | Appears in | Source of truth |
|---|---|---|
| Total GMV (trailing 30 days) | Today KPIs, Owner Growth & P&L, M2 Home Dashboard | sum(orders.SP) for dispatched orders in window |
| Pending settlement balance | Owner Cash view, M11 Payouts, Decision Terminal | sum(net_receivable from pending settlement entries) |
| Open returns count | M9 Returns dashboard, Account Health M12, Today triage | count(returns.status IN ['requested', 'approved', 'in_transit', 'received_pending_qc']) |
| Active disputes count | M10 Claims, M23 Disputes, Admin Console | count(disputes.status = 'under_review') + count(weight_disputes.status = 'filed') |

If any of these differ by even 1 between surfaces at the same point in time, the build fails the "tie out to the paisa" doctrine.

---

## 7. Metric Definition Table -- Complete Inventory

| Metric | Surface | Well-defined? | Definition required | Issues |
|---|---|---|---|---|
| Net Landed Margin | All (engine output) | No -- formula not written | See §1 | P0: single function, all surfaces read it |
| Routing confidence % | Decisions queue | No -- derivation undefined | See §4 | P0: must be defined before agent seeding |
| Ledger precision % | Ledger, Admin Console | No -- computation undefined | See §3.1 | P0: define before seeding actuals |
| 312 / 287 / 19 / 6 counts | Today | Partially | See §5.1 | Must reconcile arithmetically |
| GMV | Today, Owner P&L, M2 | No | See §5.2 | Uniform definition across all surfaces |
| AOV | Today, M2 | No | See §5.2 | Denominator: dispatched orders only |
| Units | Today, M2 | No | See §5.2 | Sum of item quantities, not order count |
| "Wins" | Owner Wins | No -- definition absent | See §5.2 | Currently undefined; must tie to ledger |
| Cash (working capital) | Owner Cash | No | See §5.2 | Must reconcile with M11 pending |
| Account health score | M12 | No -- weights undefined | Spec implies thresholds per metric; weights for composite must be declared | Medium risk |
| SPF precision | Ledger, Claims | No | See §3.1 -- decision-type specific | Must be its own bucket |
| RRC precision | Ledger | No | See §3.3 -- always projected | Noisiest term; calibrate separately |
| ACoS / ROAS | M13 Ads | No | ACoS = ad_spend / attributed_sales; ROAS = attributed_sales / ad_spend | Must use same attribution window as ADS term in margin engine |
| Settlement reconciliation | M11 | Partial | See §6.2 | Must balance to zero |

---

## 8. Open Flags

**F1 -- Attribution window for ADS term not declared.**
The margin engine deducts ADS (attributed ad spend per order). The Ads module (M13) reports ACoS and ROAS. These must use the same attribution window (e.g., 7-day click-through + 1-day view-through). If the attribution windows differ, the ADS deduction in the margin engine will not reconcile with the ACoS reported in M13. Specify before building M13.

**F2 -- COD vs prepaid treatment in WCC not specified.**
For COD orders, the working-capital cost is higher: the seller does not receive the SP until the courier remits, which can be 7-14 days post-delivery. For prepaid, the payout cycle drives WCC. The WCC formula must branch on payment_mode. The spec does not address this.

**F3 -- Multi-item orders and per-line vs per-order fee structure.**
Does commission apply per order or per line item? If an order contains 3 SKUs from different categories with different commission rates, the formula must specify: COM = sum(SP_line_i x commission_rate_for_category_i). The spec implies per-order breakdown but the formula is ambiguous for multi-SKU orders.

**F4 -- Promotion / event-price orders and margin engine.**
When a sale-event simulation (§3) is turned live, the SP changes. The engine must consume the effective event price, not MRP. Event orders should carry an additional tag: `event_code: string | null` so the Owner P&L can show "margin at event price vs standard price" as a post-event analysis.

**F5 -- "Wins" surface has no data definition.**
Owner Wins (§4) is named as a primary surface but carries no metric definition in the spec. Without a definition grounded in the ledger, this surface will be seeded arbitrarily and the Owner will see a number that means nothing. Resolve to: Wins = closed ledger entries where actual_outcome >= predicted_outcome x 0.90 and the decision was Operator-approved (not auto-executed). This gives the Owner a view of decisions the team validated and won.

---

### Data Analyst verdict: CONDITIONAL PASS

The spec's doctrine is directionally strong and the right instincts are present (landed-margin on every call, measured vs projected provenance, ledger, confidence gating). None of the four P0 findings are implementation mistakes -- they are specification gaps that, if left open, will result in the builder creating four independent implementations of the same formula or seeding confidence values that are uncalibrated. Fix the P0s before scaffolding. The P1s must be addressed before the relevant domain is built.

---

## P0/P1 Contributions

### P0 -- Must resolve before scaffolding (before any code is written)

**P0-DA-1 -- Canonical landed-margin formula not written.**
The spec names 10+ fee terms in three separate sections (§1, §3, §5 M11) without writing the formula in one place. A builder will implement it differently in the margin engine, the M11 payout UI, and the Decisions drawer. Result: the same order shows different net margins on different screens.
Fix: adopt the formula in §1.2 of this review as the canonical definition. Write it into SPEC-HELM.md §3 as a dedicated sub-section. The engine is a pure function; all surfaces read its output.

**P0-DA-2 -- Routing confidence derivation undefined.**
The spec assigns confidence thresholds (97/90/75) to routing gates but never specifies how confidence is computed from a decision's inputs. A builder will assign arbitrary values.
Fix: specify Option A (weakest-link: routing_confidence = min(input_ProvenanceTags.confidence) when any input is projected). Document as a named rule before agent seeding begins.

**P0-DA-3 -- Ledger precision definition and seeding method absent.**
">=85% precision" is an empty claim without (a) a formula for precision, (b) a close-trigger per decision type, and (c) a noise model for seeded actuals.
Fix: adopt the definitions in §3.1, §3.2, and §3.3 of this review. Seed actuals using the declared noise model (not hand-crafted). Build the precision display with sample size and window shown.

**P0-DA-4 -- Provenance data contract not defined as a schema.**
"Measured vs projected" is enforced by convention in the spec. Without a typed ProvenanceTag on every numeric input, a builder will add the tag as an afterthought to the UI, not as a load-bearing schema field, and the Policy Engine's promote-to-shadow feature will have no structured data to compare.
Fix: adopt the ProvenanceTag contract in §2.1 of this review as a named type in the data model before any module is scaffolded.

### P1 -- Resolve before the relevant domain is built

**P1-DA-1 -- "Wins" surface has no data definition.** [Owner domain] Define Wins as closed ledger entries where actual_outcome >= predicted_outcome x 0.90, Operator-approved. Without this, the surface is a decorative number.

**P1-DA-2 -- Reconciliation arithmetic invariant must be enforced in seed.** [Finance domain / M11] sum(settled + pending + in-dispute + on-hold) must equal sum(net_margin) from the engine for the matching order set. Any residual must surface, not disappear.

**P1-DA-3 -- ADS attribution window must be declared before M13 is built.** [Ads domain] The margin engine's ADS term and M13's ACoS/ROAS must share one attribution window. Declare it in the rate config before the Ads module is seeded.

**P1-DA-4 -- COD vs prepaid WCC branching.** [Finance domain] WCC formula must branch on payment_mode. COD orders have higher days-to-payout; the working-capital cost is materially different. Affects Owner Cash view and any simulation that models COD mix.

**P1-DA-5 -- Multi-SKU per-line commission formula.** [Fulfilment / Finance domain] Commission for multi-item orders must be computed as sum(SP_line x rate_category) not as a single rate on total SP. Specify before M11 and M6 seeding.

**P1-DA-6 -- Today KPIs arithmetic invariant must hold.** [Operator surface / shell] 287 + 19 + 6 = 312 must be enforced as a hard constraint, not a coincidence. The seed's decision records must sum to the Today headline count. Document this as a seed integrity test.

**P1-DA-7 -- GMV definition must be written into a shared constants file.** [All surfaces] One definition (sum of SP for dispatched orders, excluding pre-dispatch cancellations) written in one place, imported by every surface that displays GMV. No surface re-derives it.
