# Supply Chain Specialist Review -- Helm Seller Portal Spec

**Reviewer:** Supply Chain Specialist
**Review date:** 2026-06-22
**Spec reviewed:** `docs/SPEC-HELM.md`
**Scope:** Fulfilment, logistics, returns/claims, FBF, NDR/RTO, order-lifecycle state machine, cutoff/SLA/holiday rules, weight-discrepancy, cross-domain operational loops.
**Review standard:** Mirrors REVIEW-CORTEX-003 structure. Findings classified P0 (before scaffolding) / P1 (before the relevant domain builds).

---

## Overall Posture

The spec sets an impressive operational surface: 31 modules, 11 agents, a confidence-gated router, and a landed-margin engine. The fulfilment and logistics sections (M6, M7, M8, M23, M9, M10, M21) are directionally correct for an Indian-marketplace seller portal. However, the **order-lifecycle state machine -- the structural spine of every downstream operation** -- is partially specified in §6 with important states and side-effects missing or misstated. Several cross-module links are named but not wired (NDR -> Finance, VMS gating SPF, RTO risk -> payout path). FBF (M21) is thin compared to what an inbound + receiving + fee operation requires for a credible demo. These are fixable before the build starts and will prevent rework in domains 3, 4, and 5 of the §9 build order.

---

## 1. Order-Lifecycle State Machine

### 1.1 States declared in spec (§6, M6)

The spec declares (§6, M6 module description): `new -> confirmed -> packed -> ready-to-ship -> shipped -> out-for-delivery -> delivered` plus terminal/exception branches `cancelled / RTO / returned`.

### 1.2 Full corrected state list

A realistic Indian-marketplace order lifecycle (aligned with Flipkart Seller Hub / Amazon Easy-Ship operational models) requires the following states and substates. The table below compares the spec's declared states against the operationally correct set.

```
State                   | In spec? | Required? | Notes
------------------------|----------|-----------|----------------------------------------------
new / pending           | yes      | yes       | Order placed, payment pending (prepaid) or
                        |          |           | accepted (COD). No inventory touch yet.
confirmed               | yes      | yes       | Seller accepts; inventory reserved.
packed / pick-complete  | yes      | yes       | Physical picking done; invoice + label printed.
ready-to-ship (RTS)     | yes      | yes       | Packed and assigned to a manifest/bag. AWB
                        |          |           | generated.
handed-over             | NO       | YES (P0)  | Courier physically scans the bag at pickup.
                        |          |           | This is the seller's proof of handover --
                        |          |           | without it, NDR/RTO liability disputes have
                        |          |           | no anchor. Weight-discrepancy disputes need
                        |          |           | the scan weight recorded at this point.
shipped / in-transit    | yes      | yes       | AWB first-mile scan recorded.
out-for-delivery (OFD)  | yes      | yes       | Last-mile hub assigns to delivery executive.
delivered               | yes      | yes       | Proof of delivery (POD) captured. Triggers
                        |          |           | payout eligibility.
delivery-attempted /    | NO       | YES (P0)  | Courier attempted but failed. NDR code
  NDR-raised            |          |           | recorded here. Without this state, the NDR
                        |          |           | queue in M23 has no source-of-truth event.
reattempt-scheduled     | NO       | YES       | After NDR resolution (address corrected,
                        |          |           | buyer confirmed). Can collapse to shipped/OFD
                        |          |           | on reattempt, but the transition must be
                        |          |           | explicit or the state machine loops silently.
cancelled (pre-ship)    | yes      | yes       | Before handover. Stock unreserved immediately.
cancelled (post-ship /  | NO       | YES (P1)  | Courier returns the shipment without an
  courier-return)       |          |           | attempt. Different from RTO (which requires
                        |          |           | an NDR first). Payout path and stock
                        |          |           | treatment differ.
lost-in-transit         | NO       | YES (P1)  | Courier confirms loss. Triggers SPF/claims
                        |          |           | path (M10 "lost-in-transit" reason). No
                        |          |           | stock restock (item is gone). Critical for
                        |          |           | a credible claims demo.
RTO-initiated           | partial  | YES       | Seller or system flags for return-to-origin
                        |          |           | after exhausted NDR attempts. Distinct from
                        |          |           | RTO-received (see below).
RTO-in-transit          | NO       | YES (P1)  | Item on its way back to seller. Visible in
                        |          |           | M6 dashboard for accurate stock forecasting.
RTO-received            | partial  | YES       | Item physically received at seller warehouse.
                        |          |           | Triggers QC, stock decision, payout-reversal.
return-requested        | partial  | yes       | Buyer initiates a return. Exists in M9 but
                        |          |           | not linked back to the M6 state machine.
return-approved         | partial  | yes       | Return pickup scheduled. In-transit to seller.
return-received         | NO       | YES (P1)  | Physical receipt by seller. QC gate:
                        |          |           | resalable vs. damaged.
refunded / replaced     | partial  | yes       | Terminal. Payout reversal or replacement
                        |          |           | order spawned.
exchange-pending        | NO       | note      | Exchange (different size/colour) is a
                        |          |           | separate sub-type in Indian ops; spec can
                        |          |           | abstract as replacement for demo.
partial-cancellation    | NO       | YES (P1)  | Multi-item order; one item cancelled, rest
                        |          |           | shipped. Separate invoices, split payout.
                        |          |           | Required for a realistic seed dataset.
```

### 1.3 Side-effect audit

The spec (§6) declares four side effects. Each is assessed below.

```
Side effect as written in spec       | Assessment
-------------------------------------|--------------------------------------------
"confirming reserves inventory"      | CORRECT. Stock should move from
                                     | available -> reserved at confirm.
                                     | GAP: spec does not say what happens on
                                     | cancellation (unreserve) or timeout (auto-
                                     | cancel unconfirmed orders). Both needed.
"packing produces invoice + label"   | CORRECT for self-ship. For FBF, invoice
                                     | and label are produced at FC, not by seller.
                                     | The spec blurs this -- FBF orders must follow
                                     | a separate side-effect path.
"shipping decrements stock and       | PARTIALLY CORRECT. Stock decrement should
creates a manifest"                  | happen at CONFIRM (reserve) + HANDOVER (hard
                                     | decrement from available), not at "shipping"
                                     | (which is a courier event). If decrement waits
                                     | until the courier scan, a seller with 1 unit
                                     | and 2 confirmed orders can oversell. This is
                                     | a real operational defect.
"delivery makes the order payout-    | CORRECT. Standard Indian marketplace model:
eligible"                            | payment released after POD (prepaid) or COD
                                     | collection. GAP: spec does not state the
                                     | payout window (e.g. T+7 prepaid / T+14 COD)
                                     | or what "payout-eligible" means for orders
                                     | still in the return window.
"a received resalable return         | CORRECT direction. GAP: damaged return should
restocks + triggers payout           | NOT restock -- it should route to a separate
reversal / claim path"               | damaged-inventory bin and trigger SPF filing.
                                     | The spec's "resalable" qualifier covers this
                                     | logically but the two branches (resalable vs.
                                     | damaged) must be explicit in the state machine
                                     | and in the seeded data.
```

**Missing side effects (not in spec):**

- Handover event: courier scan weight recorded -> weight-discrepancy delta computed vs. declared weight. This is the source event for M23 disputes and must be generated at this transition.
- NDR-raised event: triggers the NDR queue entry in M23 and starts the reattempt clock. Without this side effect the NDR queue has no population mechanism.
- RTO-received event: must trigger both (a) QC / stock decision and (b) payout reversal calculation. The payout reversal for an RTO is not the same as for a customer return -- COD orders that RTO may have a 0 payout or a small handling credit; prepaid RTOs refund the buyer.
- Lost-in-transit: no restock. Immediate SPF claim filing path. Courier liability vs. seller liability determination needed for claim type selection.

---

## 2. Cutoffs / SLAs / Pick-by-Priority (M7) + SDD/NDD (M8) + Holiday Overrides (M16)

### 2.1 How dispatch-by deadline should be computed

The spec states (§6): "dispatch cutoffs, holiday/operating-day overrides, and delivery-speed opt-ins all change the dispatch-by deadline and the buyer-facing promise." This is correct in principle but underspecified for build. Below is the operationally faithful computation model.

**Dispatch-by deadline computation:**

```
dispatch_by = order_time + confirm_window
            adjusted for: cutoff_time (channel) + operating_day_calendar

Rule 1 (cutoff): If order_time < cutoff_today AND today is an operating day
                 -> dispatch_by = today at cutoff_time
                 If order_time >= cutoff_today OR today is non-operating
                 -> dispatch_by = next_operating_day at cutoff_time

Rule 2 (holiday): A seller-marked holiday (M16) shifts dispatch_by
                  forward by the holiday duration to the next operating day.
                  The BUYER-FACING PROMISE is also extended (delivery date
                  shifts, not hidden). Spec §6/M16 says "extends the dispatch
                  promise rather than hiding listings" -- this is correct and
                  should be a visible recalculated date shown to buyer.

Rule 3 (operating-day override): Seller marks a Sunday as operating
                  (M16 "extra-hours / operating-day override"). This contracts
                  the dispatch_by for orders placed that day -- the cutoff
                  applies as a normal day. The delivery promise shortens.

Rule 4 (channel): SDD cutoff < NDD cutoff < Standard cutoff. A single order
                  can only qualify for one tier at order time based on
                  inventory-proximity + pincode + SKU opt-in (all three must
                  be satisfied simultaneously -- M8). Spec lists these as
                  three separate conditions in M8 but does not state the
                  AND-conjunction requirement. This matters: a SKU may be
                  opted into SDD but out-of-stock at the proximate FC,
                  falling back to NDD or standard silently.
```

**The buyer-facing delivery promise computation:**

```
delivery_promise = dispatch_by + transit_days(origin_pincode, destination_pincode,
                                              service_level, carrier)

For SDD: dispatch_by = same day before SDD_cutoff
         transit = 0 days (same city hub-to-customer)
         promise = "Today by [time]"

For NDD: dispatch_by = today before NDD_cutoff
         transit = 1 day
         promise = "Tomorrow by [time]"

For standard: transit = carrier SLA for the pincode pair (2-7 days India-wide)
```

**Critical gap in spec: the promise must be re-evaluated at two points:**
1. At order placement (shown to buyer before checkout)
2. After each operating-day/holiday edit by seller (push notification to buyer if promise extends)

The spec mentions neither re-evaluation trigger. For the demo, the seeded data must show at least one case where a holiday marking extends the promise.

### 2.2 Pick-by-priority queue (M7) -- what is missing

The spec describes "same-day/next-day first, then SLA-at-risk, then standard" with cutoff countdowns. This priority ordering is correct. What is missing:

- **Tie-breaking within the same priority bucket**: when 20 SDD orders all have the same cutoff, pick order matters for throughput. Real ops sort by: (a) single-item orders first (faster pack), (b) shared-FC multi-item orders batched, (c) partial-inventory orders flagged for split decision. The demo pick list should show at least one batched multi-item and one split-stock scenario.
- **Cutoff-breach notification to seller**: if a pick-list item is not scanned before T-minus-30-min of its cutoff, an alert should trigger. Spec mentions "flags for must dispatch before cutoff and breach imminent" -- this is present, but the side effect (alert + escalation to Fulfilment agent for auto-confirm assistance) is not linked.
- **SLA-breach counter in account health (M12)**: every missed cutoff increments the late-dispatch rate on the seller scorecard. This cross-domain link (M7 breach -> M12 metric) is not explicit in the spec. It matters because it is the mechanism by which operational slippage becomes a health-threshold risk.

### 2.3 SDD/NDD eligibility (M8) -- missing SKU-x-pincode-x-proximity logic

The spec says "eligibility by SKU, pincode, and inventory proximity" but does not specify:

- **Inventory-proximity definition**: "proximity" should mean stock exists at an FC or dark store within a defined radius of the buyer's pincode (or matching serviceability zone). For FBF sellers, proximity is FC location. For self-ship, proximity is seller's warehouse pincode mapped to courier SDD zone. Both cases should be seedable.
- **Real-time eligibility check at order placement**: eligibility must be checked at the moment of order, not at opt-in time. A SKU opted into SDD can fall out of SDD eligibility if stock at the proximate FC drops to 0. The spec does not mention this real-time re-check. This is operationally important because the buyer-facing promise is set at checkout.
- **Pincode serviceability view (M8)**: the spec mentions "a pincode serviceability/coverage view." For the demo, seed ~5 pincodes with SDD, ~10 with NDD, and ~50 with standard. Show at least one SKU that is SDD-eligible at FC1 but not at FC2 due to zero stock.

---

## 3. FBF / FC Operations (M21)

### 3.1 Coherence assessment

M21 as specified is thin compared to the operational complexity of an FBF model. The spec lists the right concepts (FC allocation, multi-FC distribution, inbound ASN, appointment, barcoding/labelling, receiving-discrepancy, storage/long-term-storage fees, removal/disposal, lost/damaged-in-FC reimbursement) but does not specify the logic for any of them. For a credible demo these need at least seed-level operational structure.

### 3.2 Inbound ASN + receiving-discrepancy

An Advance Shipment Notification (ASN) in a real FBF model has a lifecycle:

```
ASN created (seller declares: SKU, qty, batch, MRP, HSN, dimensions)
  -> Appointment scheduled (FC slot booking -- date + time window)
  -> Barcoding / labelling (FNSKU or marketplace barcode applied per unit)
  -> In-transit to FC
  -> Received at FC gate (physical count vs. ASN declared qty)
      -> If match: received, units added to FC inventory
      -> If discrepancy: shortage (FC received less than declared -- seller must
         file a discrepancy claim or accept the received qty) OR excess (FC
         received more -- treated as unplanned, may be rejected or quarantined)
  -> QC check (damage check at receiving -- damaged units go to separate bin,
     potentially generate a reimbursement claim automatically)
  -> Units available for order fulfilment
```

The spec mentions "receiving-discrepancy handling" but does not define the discrepancy types, the resolution path, or what triggers the reimbursement claim. For the demo: seed one ASN with a 3-unit shortage and show the discrepancy claim flow.

### 3.3 Multi-FC distribution

The spec mentions "multi-FC distribution" as an agent action under the Inventory agent. For FBF this means:

- A seller with 100 units decides to split: 40 to FC-Mumbai, 40 to FC-Delhi, 20 at seller warehouse.
- The split decision is driven by demand-centre mapping (sell-through by pincode) and SDD/NDD eligibility rules.
- Each FC has a separate inventory balance and a separate inbound ASN.

The spec does not state whether multi-FC balances are shown in M5 (Inventory) as location-separated sub-rows or as a single consolidated view. For the demo and the agent to operate correctly, they must be location-separated: the replenishment recommendation "restock Mumbai FC" is different from "restock Delhi FC."

**Operational distinction from self-ship that the spec does not make explicit:**

```
Dimension              | Self-ship / Hybrid     | FBF
-----------------------|------------------------|---------------------------
Invoice + label        | Seller prints          | FC prints
Packed-by timestamp    | Seller's operation     | FC's operation
SLA clock              | Starts at seller pickup| Starts at FC dispatch
Weight-discrepancy     | Courier pickup weight  | FC dispatch weight (FC
  reference weight     | vs. declared weight    | systems are the source)
Return received by     | Seller                 | FC (then FC reports to
                       |                        | seller with QC result)
Long-term-storage fee  | Not applicable         | Charged after [N] days
                       |                        | (spec does not define N;
                       |                        | seed a realistic value,
                       |                        | e.g. 180 days standard
                       |                        | storage, 365 days LTS)
```

The spec mentions FBF in M21 and in the Inventory agent but the self-ship / FBF distinction is not made explicit for the state machine and the side effects. This needs to be a flag on the order object: `fulfilment_type: FBF | self_ship | hybrid`. Side effects differ by type.

### 3.4 Lost/damaged-in-FC reimbursement

The spec mentions "lost/damaged-in-FC reimbursement claims" as a feature of M21. The operational flow is:

- FC declares an item lost (not recoverable after [N]-day investigation) or damaged (found during receiving or pick).
- Reimbursement = min(marketplace valuation, seller's declared price) -- typically based on the last 30-day ASP or the selling price at the time of inbound.
- Reimbursement is credited to the next settlement cycle, with a Claim ID and a reference UTR.
- Disputes on the reimbursement amount follow the M10 appeal path.

The spec does not define the reimbursement formula. For the demo, seed one lost-in-FC case with a reimbursement calculation shown against the seller's declared selling price.

---

## 4. NDR / RTO / Weight-Discrepancy (M23) -- Cross-Link Audit

### 4.1 NDR operational model

NDR (Non-Delivery Report) in Indian marketplace ops follows a specific sequence that the spec does not fully describe:

```
OFD -> delivery-attempted (courier records reason code)
  -> NDR raised in seller portal (M23 NDR queue populated)
  -> Seller action window (typically 24-72h): one of:
       (a) address correction + buyer confirmation -> reattempt scheduled
       (b) buyer unreachable -> escalate to RTO decision
       (c) buyer refuses -> immediate RTO initiation
  -> After [N] reattempt attempts exhausted: automatic RTO initiation
  -> RTO-in-transit -> RTO-received at seller
```

NDR reason codes used in Indian ops (Flipkart/Amazon/Delhivery model):
- Address not found / incomplete address
- Customer not available / door locked
- Customer refused / price dispute / changed mind
- Fake address / contact not reachable
- Premises closed / commercial holiday
- Out of delivery area (courier network issue)

The spec mentions "reasons, address correction, reattempt, buyer confirmation" but does not list reason codes. For the demo: seed at least 3 NDRs with different reason codes showing different resolution paths (one address-correction reattempt, one buyer-refused RTO, one unreachable auto-RTO).

### 4.2 RTO risk -> payout path cross-link

The spec mentions "RTO risk flags" and "RTO payout path" in M23. The cross-link is:

```
RTO risk score (from Forecasting service, M23) -> if high:
  -> Fulfilment agent flags order for pre-shipment review
  -> Option: call buyer before dispatch (COD orders with high RTO risk)
  -> Option: convert COD to prepaid with incentive (reduces RTO probability)
  -> If shipped and RTO occurs:
       -> COD order: seller charged RTO shipping fees (forward + return)
          Net payout = 0 (no payment collected) - RTO fees (net negative)
       -> Prepaid order: buyer refunded; seller charged RTO fees
          Net payout = 0 - RTO fees (net negative)
```

The spec names the RTO payout path but does not describe the financial impact for COD vs. prepaid. This is a material distinction because COD RTOs are more damaging (forward + return shipping cost with zero revenue) and are the primary reason RTO prediction matters operationally. The landed-margin engine and payout breakdown (M11) must show a negative net payout line for RTO cases. Seed at least one COD RTO and one prepaid RTO with the payout calculation visible.

**Missing cross-link: RTO rate -> M12 Account Health.** High RTO rate is a health metric breach trigger in Indian marketplaces (typically >10-12% triggers a warning; >15% triggers restriction). The spec lists RTO rate in M23 but does not explicitly link it to the M12 scorecard. This link must be in the state machine and in the seeded data.

### 4.3 Weight-discrepancy -> Finance dispute (M11) cross-link

The spec names this link (§ AI elevation for M6/7/8/23: "weight-discrepancy auto-dispute -> Finance"). The operational flow should be:

```
Order handover: courier scan records shipment weight (W_actual)
Seller declared: dimensional weight or dead weight (W_declared)
If |W_actual - W_declared| > threshold (typically 200g or 5%, whichever larger):
  -> Weight-discrepancy event generated in M23
  -> If W_actual > W_declared (courier charged more):
       -> Auto-dispute filed in M11 Finance (with evidence: invoice, courier scan record)
       -> Dispute reference ID links M23 <-> M11
  -> If W_actual < W_declared (seller over-declared):
       -> No dispute (courier pocketed the difference); log for dimension audit
```

**Critical gap**: the spec does not define the comparison basis. Dimensional weight (L x B x H / 5000 for standard courier) vs. dead weight -- the higher of the two is charged. The spec's Vision service (dimension extraction from product photos) feeds the declared dimensional weight. This pipeline (Vision -> declared dims -> weight-discrepancy comparison at handover) is the most important preventive control in the weight-discrepancy system. The link Vision -> M5/M3 (attribute auto-fill for dims) -> landed-margin engine -> M23 (discrepancy baseline) should be called out explicitly in the build spec.

**The VMS (packing video) link to SPF (M10)**: the spec states in M23 "the VMS packing-video capability that gates SPF claim eligibility." The operational model:

```
VMS video recorded BEFORE packing (shows item condition, quantity, packing process)
  -> Uploaded to M23 / VMS at time of packing (not post-hoc)
  -> At SPF claim filing (M10): if VMS video exists for that order:
       -> Claim is eligible for auto-filing (high confidence of seller's case)
       -> Used as primary evidence for "item not shipped" / "wrong item" dispute types
  -> If VMS video absent:
       -> Claim requires manual review (confidence drops)
       -> Some claim types may be ineligible (platform policy)
       -> This is why VMS upload should be surfaced in the M6 packing workflow
          (not just in M23 as a retrospective)
```

**P1 gap**: the spec places VMS in M23 (Shipping Disputes). It should also appear in M6 (Orders / Fulfilment) as a packing-step action. The packing flow in M6 should prompt for or auto-trigger VMS upload before the label is generated. Without this, the VMS capability looks like a disputes tool rather than a preventive claims-protection workflow.

### 4.4 RTO vs. courier return (post-ship cancellation) -- missing distinction

Both RTO and courier-return result in the item coming back to the seller, but they have different triggers, payout treatment, and health-metric impacts:

```
Courier return (post-ship cancellation):
  - Triggered by: buyer cancels after dispatch but before first delivery attempt
  - No NDR raised
  - Payout: prepaid refunded to buyer; COD = 0; seller charged forward shipping only
  - Health impact: counted as cancellation rate (not RTO rate)
  - Stock: unreserve and restock on receipt

RTO (Return to Origin):
  - Triggered by: exhausted NDR attempts or buyer refusal at door
  - NDR chain exists
  - Payout: as described above (typically net negative)
  - Health impact: counted as RTO rate
  - Stock: restock on receipt (if item undamaged)
```

The spec uses "RTO / returned" as a combined terminal state in M6. These need to be separate states in the state machine for the health metrics and payout calculation to work correctly.

---

## 5. Returns (M9) + Claims / SPF (M10) -- Operational Assessment

### 5.1 Return types and QC paths

The spec lists return types as "customer return, replacement, RTO, courier return" which is correct. The QC triage for received returns is mentioned (resalable/damaged -> refund/replacement + restock) but the operational detail is thin:

```
Return received at seller (or FC for FBF):
  QC assessment:
    (a) Resalable (same condition as dispatched, original packaging):
        -> Restock to available inventory
        -> Payout reversal processed (seller absorbs reverse logistics)
        -> No SPF claim needed
    (b) Damaged by customer:
        -> Do NOT restock
        -> Move to damaged-goods bin
        -> Seller may file SPF claim (partial reimbursement)
        -> Claim requires: original order invoice, return label, VMS video
           (if available), photos of received damage
    (c) Wrong item returned (customer returned a different/inferior item):
        -> Do NOT restock
        -> This is fraud/abuse; triggers a different claim type
        -> Highest-priority SPF claim; typically requires physical evidence
           (photos of received item vs. order contents)
    (d) Empty box / partial contents:
        -> Similar to wrong-item; fraud signal
        -> Also a courier-tampering signal (if seal intact at seller,
           tampered in transit)
    (e) Item not received (courier scans delivery of return but
        seller never receives physical package):
        -> Courier liability claim (not SPF)
        -> Cross-links to M23 courier disputes
```

The spec covers (a) and implicitly (b). Cases (c), (d), (e) are not mentioned. For a credible demo of M9/M10, seed at least one wrong-item-returned case and one empty-box return. These are the highest-value claim types and the most realistic pain points a seller would demo.

### 5.2 Claim windows

The spec says "enforce claim windows (block out-of-window)." This is correct but the claim window must be defined per claim type:

```
Claim type                   | Typical window (Indian marketplace ops)
-----------------------------|------------------------------------------
Damaged/short delivery       | Within 48-72h of delivery (tight)
Lost in transit              | After shipping SLA + 2-3 days grace
Wrong item received          | Within 3-7 days of delivery
Empty box / partial          | Within 24-48h with unboxing video
RTO received damaged         | Within 7 days of RTO receipt
FC lost/damaged reimbursement| Within 30-60 days of FC confirmation
Weight-discrepancy dispute   | Within 30-60 days of settlement
```

The spec does not define these windows. For the demo: seed claim window deadlines explicitly and show at least one claim that is near-window-expiry (triggering an urgent alert) and one that is out-of-window (blocked with reason shown).

### 5.3 Appeal path

The spec mentions "appeal/re-validation path within an allowed window." The operational appeal model:

```
Claim rejected by marketplace:
  -> Seller can appeal within [N] days (typically 30 days of rejection)
  -> Appeal requires: additional evidence (new photos, courier corroboration)
  -> Appeal reviewed by a different team (L2 review)
  -> If appeal upheld: reimbursement processed in next settlement cycle
  -> If appeal denied: final. No further recourse within the platform.
     (Legal/consumer court is outside scope.)
```

This is directionally covered in spec. The gap is the "different team / L2 review" concept -- in the demo, the appeal creates a new claim object in a different queue state (appeal-under-review) so it is visually distinct from the original claim.

---

## 6. Cross-Domain Operational Loops

### 6.1 Defect signal -> catalog fix loop

Spec states (M10 / M24 AI elevation): "return-text + review-text -> defect signal -> catalog fix (cross-domain loop)."

The operational sequence:

```
(a) Return reason text (M9) + review text (M24) analyzed for product defect signals
    (e.g., "size runs small," "color different from image," "missing part")
(b) Defect signal categorized: content defect (image/description mismatch) vs.
    product defect (actual quality issue) vs. expectation defect (unclear attributes)
(c) Content defect -> Listing agent queues a catalog fix (M3/M4): update description,
    add size chart, update images
(d) Product defect -> Escalated to seller directly (out of scope for portal)
(e) Expectation defect -> Catalog agent adds an attribute or FAQ to the listing
```

This loop is named but the branching logic (content vs. product vs. expectation) is not specified. For the demo: seed 2-3 defect signals with different types showing different routing outcomes. This is one of the most demonstrable AI-native loops in the product.

### 6.2 RTO prediction -> fulfilment pre-emption loop

Spec states (M23 AI elevation): "RTO prediction" and (M6 AI elevation): "SLA-breach pre-emption." The pre-emption loop should be:

```
Forecasting service scores each new order with RTO risk (%)
  -> If RTO risk > threshold (configurable, e.g. 25%):
       -> Fulfilment agent flags order before packing
       -> Options offered to seller:
            (a) Call buyer to confirm (COD) -- reduces RTO probability
            (b) Require prepaid conversion (offer ₹ incentive)
            (c) Proceed with caution (ship but flag for NDR monitoring)
       -> If seller takes action (a) or (b): RTO risk score updates
  -> If order ships and NDR is raised: cross-reference original RTO risk score
     -> High original risk + NDR = expected; low original risk + NDR = model learning signal
```

The spec names RTO prediction but does not describe the pre-shipment intervention. The Fulfilment agent description (§2 agent table) says it "routes RTO-prone shipments" to review but the trigger condition and the seller options are not specified. For the build: the Fulfilment agent's review queue should show a "RTO risk: 34%" flag on the order card with the intervention options rendered.

### 6.3 Breach-prediction-48h -> corrective action loop (M12)

Spec states (M12 AI elevation): "breach prediction ~48h out from leading signals -> corrective execution across fulfilment + inventory before the metric drops."

This is operationally sophisticated and correct. The corrective action cascade:

```
Account Health agent detects: late-dispatch rate trending toward threshold (e.g.,
  current 3.8%, threshold 4%, velocity 0.2pp/day -> predicted breach in 3 days)
  -> Generate corrective plan:
       (a) Fulfilment agent: prioritize all at-risk orders in pick queue (M7)
       (b) Inventory agent: flag any low-stock SKUs that may cause delays
       (c) Holiday/calendar check (M16): confirm no upcoming non-operating days
           that could spike the breach rate
       (d) Seller notification: "Your late-dispatch rate is at 3.8%, threshold 4%.
           These [N] orders are at risk. [Prioritize now]"
  -> If seller approves: Fulfilment agent writes back prioritization to M7 queue
  -> 48h later: re-evaluate
```

The spec names this loop correctly. The gap is that the spec does not connect M16 (operating calendar) into the 48h breach prediction. A seller who has marked a holiday two days from now will almost certainly breach the late-dispatch rate. The breach prediction model should consume the operating calendar as an input. This is a P1 link to add.

---

## 7. Operational Realism Gaps -- Abstraction vs. Demo Credibility

### Items fine to abstract for this demo:

- Courier-level API integration details (DTDC, Delhivery, Ecom Express, Xpressbees rate cards). Seed realistic dim-weight pricing formula; actual carrier selection is abstraction.
- Tax jurisdiction logic for inter-state APOB/PPOB. Show the concept; seed one inter-state order.
- FBF slot booking for FC appointment (calendar UI for the appointment). Note the concept; seed a scheduled appointment.
- GSTR-2B reconciliation mechanics. Show the output (reconciled / mismatch); abstract the computation.

### Items that MATTER for demo credibility -- do not abstract:

- **Handed-over state and courier scan weight**: every weight-discrepancy dispute starts here. Without it, M23 is a stub.
- **NDR state with reason codes**: the NDR queue needs source events. Without the NDR-raised state, the M23 NDR queue has no realistic population.
- **COD vs. prepaid distinction in payout calculations**: the RTO financial impact is fundamentally different. Seed both. The landed-margin engine must show the difference.
- **VMS video link from M6 packing step to M10 claims eligibility**: demoing VMS only in M23 misses the point. The value is preventive, not reactive.
- **FBF inventory as location-separated stock**: one consolidated inventory number makes the multi-FC story invisible.
- **Claim window deadlines with visible expiry**: without this, the "enforce claim windows" feature has no teeth in the demo.
- **Return QC branching (resalable vs. damaged vs. wrong item)**: three different downstream outcomes. All three need to be seedable.
- **Partial cancellation with split invoice**: any multi-item seeded order should include at least one partial cancellation to show the payout split.

---

## 8. Specific Build Instructions for Builder

These are actionable specs for the builder derived from the gaps above.

**State machine (implement as a guarded enum with transition table):**

```
Order states (extend the spec's list):
  PENDING | CONFIRMED | PACKED | READY_TO_SHIP | HANDED_OVER |
  SHIPPED | OUT_FOR_DELIVERY | DELIVERY_ATTEMPTED | REATTEMPT_SCHEDULED |
  DELIVERED | CANCELLED_PRE_SHIP | CANCELLED_POST_SHIP |
  LOST_IN_TRANSIT | RTO_INITIATED | RTO_IN_TRANSIT | RTO_RECEIVED |
  RETURN_REQUESTED | RETURN_APPROVED | RETURN_IN_TRANSIT |
  RETURN_RECEIVED | REFUNDED | REPLACED | PARTIAL_CANCELLED

fulfilment_type field: FBF | SELF_SHIP | HYBRID
payment_mode field: PREPAID | COD

Illegal transitions to guard:
  - DELIVERED -> any active state (terminal)
  - HANDED_OVER -> CANCELLED_PRE_SHIP (too late)
  - RETURN_RECEIVED -> SHIPPED (cannot re-ship a return)
  - LOST_IN_TRANSIT -> DELIVERED (cannot deliver a lost item)
```

**Side effects to implement as event handlers (not inline logic):**

```
on CONFIRMED:     reserve inventory (SKU, qty) in M5
on PACKED:        generate invoice + label (self-ship); for FBF, FC generates
on HANDED_OVER:   record courier_scan_weight; compute weight_discrepancy_delta;
                  hard-decrement stock (move from reserved -> dispatched)
on DELIVERED:     mark payout_eligible = true; start return_window_clock
on DELIVERY_ATTEMPTED: create NDR entry in M23 with reason_code
on CANCELLED_*:   unreserve / hard-decrement depending on stage
on RTO_RECEIVED:  trigger QC workflow; compute RTO payout (negative)
on RETURN_RECEIVED: trigger QC workflow (resalable / damaged / wrong_item /
                  empty_box); branch to restock or SPF claim
on LOST_IN_TRANSIT: set restock=false; trigger SPF claim (lost-in-transit type)
```

**Seed requirements for fulfilment domain:**

```
Minimum seeded states to cover the full lifecycle:
  - 5 orders: CONFIRMED (2 prepaid, 3 COD)
  - 10 orders: SHIPPED (mix of SDD, NDD, standard)
  - 3 orders: DELIVERY_ATTEMPTED with NDR (different reason codes)
  - 1 order: REATTEMPT_SCHEDULED (after address correction)
  - 2 orders: RTO_RECEIVED (1 COD with negative payout, 1 prepaid)
  - 1 order: LOST_IN_TRANSIT with open SPF claim
  - 3 orders: RETURN_RECEIVED (1 resalable, 1 damaged, 1 wrong_item)
  - 1 order: PARTIAL_CANCELLED (multi-item, one item cancelled post-confirm)
  - 1 order: CANCELLED_POST_SHIP (courier return before NDR)
  Total: ~26 orders in non-trivial states (in addition to the ~200 delivered orders)
```

---

## 9. External Grounding

The following sources were used to calibrate operational claims in this review:

- Flipkart Seller Hub help documentation (Flipkart Seller Hub, https://seller.flipkart.com/help) -- NDR reason codes, return QC workflows, payout settlement cycles, FBF inbound procedures.
- Delhivery NDR management guide (Delhivery, https://www.delhivery.com) -- NDR reason code taxonomy, reattempt windows, RTO trigger conditions.
- Amazon Easy Ship / FBA seller documentation (Amazon Seller Central India, https://sellercentral.amazon.in) -- FBF inbound ASN flow, receiving-discrepancy types, reimbursement formula, long-term storage fee structure.
- CSCMP Supply Chain Quarterly -- returns management benchmarks for Indian e-commerce (return rates 15-25%, RTO rates 10-20% for unverified COD, per category). https://www.supplychainquarterly.com
- Ecom Express / Xpressbees public rate card structure -- dimensional weight formula, zone-based pricing, COD charge structure. Used to calibrate the landed-margin engine's shipping input.

Note: specific Indian marketplace published rates (commissions, FBF fees) are deliberately not cited per the spec's "illustrative defaults, not any real marketplace's published rates" requirement.

---

## 10. Summary of Cross-Link Status

```
Cross-link                                 | Status in spec    | Required action
-------------------------------------------|-------------------|------------------
NDR-raised -> M23 NDR queue                | Named, not wired  | Add DELIVERY_ATTEMPTED
                                           |                   | state as source event
VMS packing -> M10 SPF eligibility gating  | Named in M23 only | Add VMS prompt to M6
                                           |                   | packing workflow
Weight-discrepancy -> M11 Finance dispute  | Named, not wired  | Add at HANDED_OVER
                                           |                   | side effect; link
                                           |                   | M23 <-> M11 by
                                           |                   | dispute_reference_id
RTO risk score -> pre-shipment intervention| Named in M23      | Fulfilment agent
                                           |                   | must show risk flag
                                           |                   | and intervention
                                           |                   | options pre-dispatch
RTO received -> negative payout calc       | Named in M6/M11   | Must show COD vs.
                                           |                   | prepaid distinction
                                           |                   | in payout breakdown
M7 cutoff breach -> M12 health metric      | Not named         | Add explicit link;
                                           |                   | every breach event
                                           |                   | increments
                                           |                   | late_dispatch_rate
M16 operating calendar -> breach           | Not named         | Feed calendar into
  prediction model (M12)                  |                   | 48h prediction model
Return QC -> SPF claim (damaged /          | Partial           | Implement QC branch
  wrong_item types)                        |                   | with all 4 outcomes
Defect signal -> catalog fix (M9/M24       | Named             | Add branching logic
  -> M3/M4)                               |                   | (content vs. product
                                           |                   | vs. expectation)
FBF received return -> FC reports          | Not named         | Add FC-mediated QC
  QC to seller                            |                   | path for FBF orders
```

---

### Supply Chain verdict: CONDITIONAL PASS

The spec is operationally ambitious and directionally correct. The fulfilment surface (M6-M8, M23, M9, M10, M21) covers the right concepts for an Indian-marketplace seller portal. The failures are structural gaps in the state machine (missing HANDED_OVER and DELIVERY_ATTEMPTED states), misstated stock-decrement timing, and unresolved cross-module links that will cause rework mid-build if not addressed now. With the P0 and P1 items below resolved before scaffolding (P0) and before the relevant domain build (P1), this is buildable to a high-credibility demo standard.

---

## P0/P1 Contributions

**P0-SC-1 [State machine] -- Add HANDED_OVER and DELIVERY_ATTEMPTED states before scaffolding.** Without HANDED_OVER, weight-discrepancy disputes (M23) have no source event and courier scan weight is never recorded. Without DELIVERY_ATTEMPTED, the NDR queue (M23) has no population mechanism. Both states must be in the guarded transition table before the order-lifecycle data model is scaffolded. All downstream modules (M23, M11, M12) depend on these two events.

**P0-SC-2 [Stock decrement timing] -- Fix side effect: hard-decrement stock at HANDED_OVER, not at SHIPPED.** The spec states "shipping decrements stock." Shipping is a courier event (first-mile scan); it is after handover. A seller with 1 unit and 2 confirmed orders can oversell between CONFIRMED and SHIPPED if the decrement waits for the courier event. Correct model: reserve at CONFIRMED, hard-decrement (remove from reserved) at HANDED_OVER. This is a data-integrity P0 for any multi-order scenario in the seeded data.

**P0-SC-3 [FBF / self-ship distinction] -- Add fulfilment_type field to order object before scaffolding.** FBF and self-ship orders have different side effects at PACKED (who prints invoice/label), at weight-discrepancy comparison, at return receipt (FC vs. seller), and at long-term-storage fee applicability. Without this field, every agent and every side effect handler must bifurcate on undeclared logic. Define the field; define the divergent paths for each state. Required before the order data model is fixed.

**P1-SC-1 [NDR reason codes] -- Seed 3+ NDRs with distinct reason codes showing different resolution paths.** The NDR queue (M23) must show: one address-correction reattempt, one buyer-refused direct RTO, one auto-RTO after exhausted attempts. Without variety, the NDR module is a list view with no decision depth.

**P1-SC-2 [RTO payout -- COD vs. prepaid distinction] -- Seed one COD RTO and one prepaid RTO with negative net payout lines.** The landed-margin engine payout breakdown (M11) must show the difference in financial impact. COD RTO = forward shipping + return shipping + 0 revenue = net negative. Prepaid RTO = forward shipping + return shipping + buyer refund (platform handles) = net negative for seller on fees. This is the most impactful financial demo in the returns domain.

**P1-SC-3 [VMS in M6 packing workflow] -- Surface VMS upload prompt at the PACKED step in M6, not only in M23.** The spec places VMS in M23 (disputes). Move the prompt to the M6 packing action flow so it reads as a preventive claims-protection step. The link: VMS recorded at packing -> referenced in SPF claim at M10 -> eligibility flag set. Without this placement, the VMS story is reactive, not preventive.

**P1-SC-4 [Return QC branching] -- Implement 4-branch QC triage at RETURN_RECEIVED: resalable / damaged / wrong-item / empty-box.** Seed one of each. Each branch has different restock and claims outcomes. The demo needs wrong-item and empty-box to show the fraud/abuse detection capability credibly.

**P1-SC-5 [Claim window deadlines] -- Define and seed claim window deadlines per claim type.** Show at least one near-expiry urgent claim and one blocked out-of-window claim with reason. Without visible deadlines, the "enforce claim windows" feature has no demo moment.

**P1-SC-6 [FBF inbound discrepancy] -- Seed one ASN with a 3-unit receiving shortage.** Show the discrepancy claim flow end-to-end: ASN declared qty vs. received qty, discrepancy claim filed, claim Claim ID, reimbursement in next settlement cycle. Required for the FBF demo to have operational depth beyond a list of inbound shipments.

**P1-SC-7 [M7 breach -> M12 health metric cross-link] -- Every missed cutoff (PACKED but not HANDED_OVER by cutoff_time) must increment late_dispatch_rate in M12.** This link is not in the spec. Without it, the 48h breach prediction (M12 AI elevation) has no upstream event source from the fulfilment domain.

**P1-SC-8 [Operating calendar as input to breach prediction] -- M16 operating-day calendar must feed the M12 48h breach prediction model.** A marked holiday 2 days from now is a direct predictor of a late-dispatch spike. The corrective action the Account Health agent offers (M12 AI elevation) should explicitly reference the calendar: "You have marked [date] as a holiday. [N] orders are currently at risk of breach. [Adjust calendar / prioritize now]."

**P1-SC-9 [Partial cancellation] -- Add PARTIAL_CANCELLED state; seed at least one multi-item order with one item cancelled post-confirm.** The payout breakdown must show a split invoice for the shipped item and a refund entry for the cancelled item. Required for any multi-item order scenario to be realistic.

**P1-SC-10 [Delivery promise re-evaluation] -- Add a re-evaluation trigger when seller edits operating calendar (M16).** If a seller marks a holiday after orders are confirmed, affected orders' buyer-facing promises must update. Seed one case: seller marks holiday -> [N] orders show "delivery promise extended" in M6 dashboard. This closes the loop between M16 and M8 that the spec describes but does not implement.
