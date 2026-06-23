# Supply Chain Specialist Review -- Helm v2 Delta

**Reviewer:** Supply Chain Specialist
**Review date:** 2026-06-23
**Scope:** v2 DELTA only (items 1-14 in SPEC-V2-DELTA.md + V2-A and V2-B build chunks). v1 not re-reviewed.
**Verdict going in:** Under Gate-2 review
**Indian marketplace context:** Flipkart/Amazon.in/Meesho seller operations; Easy Ship / FBF / Self-Ship; Kirana-belt pin codes; Big Billion Days scale.

---

## 1. Reliable ATP -- Phantom Mechanisms

### The spec formula

```
Reliable_ATP = Raw - QC_hold - Damaged - Reserved
             - Raw x feed_age_risk(source)
             - Raw x (1 - fulfilment_rate(source))
             - Scarcity_reserve
```

### Are these the right root causes?

The spec names six phantom sources. Here is the operational reality check against each, plus two that are missing.

| # | Mechanism | In spec? | Operationally correct? | Notes |
|---|---|---|---|---|
| R1 | Returns added back before QC passes | Yes | Correct -- the most common daily phantom | A return in "received" state is scanned in, triggers inventory +1 in many OMS integrations before the QC step completes. Common in marketplaces running centralized FC returns (FBF) and in seller-fulfilled returns where the seller's WMS auto-receives on POD scan. |
| R2 | Damaged units still counted in raw | Yes | Correct | Damage is often tagged at a separate QC station hours or days after receipt. Window between physical damage and system status update is a live phantom window. |
| R3 | Stale 3PL / FBF / multi-channel feeds | Yes (feed_age_risk term) | Correct in principle; the term is structurally sound | See P1-1 below -- the formula conflates two distinct failure modes. |
| R4 | Unreserved campaign stock | Yes (Scarcity_reserve) | Correct | On Big Billion Days / flash sales, a seller may commit a pool to the sale event verbally/through a campaign-opt-in UI but the OMS does not hard-reserve until the sale goes live. The gap is live, sellable inventory that should be fenced. The spec's `Scarcity_reserve` handles this if sellers can pin a counted campaign pool. Confirm M14 write-back to Reliable ATP actually subtracts this on opt-in, not on sale-start. |
| R5 | Unreserved stock at order-confirm (before reserve@confirm fires) | NOT explicit | P0 gap -- see below | This is the race between two near-simultaneous buyer orders on the same SKU. v1 has reserve@confirm in the state machine. The formula must reflect that `Reserved` is updated in the same transaction as order confirmation, not deferred. If confirmation and reservation are decoupled by even a few hundred ms, two orders can both read the same Raw and both pass the ATP check. |
| R6 | In-transit inbound (ASN raised, not yet received) | NOT explicit | Partially covered | Some seller WMS systems add ASN-line qty to "available" the moment the ASN is raised, before physical receipt at FC. This creates a phantom inbound window that can be days long on inter-city moves. The formula does not subtract "ASN-raised but not yet scanned inbound." For FBF inbound (M21) this is a real risk. |
| R7 | Listing-active SKU with zero physical count (catalog divergence) | NOT explicit | Minor but real | A SKU delisted then re-listed without inventory refresh can show Raw > 0 from a stale feed. Covered partly by feed_age_risk but worth naming explicitly as a mechanism in M5. |
| R8 | Split-fulfil partial-reserve (multi-node) | NOT explicit | Structural -- see promise-reliability section | When allocation routes part of a multi-item order to Node A and part to Node B, and Node B's reservation fails (OOS or timeout), the Node A reservation is orphaned. Neither node's Raw decrements but Node A's Reserved increments. The formula needs to handle orphaned-reserve cleanup. |

### Is `feed_age_risk x Raw` structurally sound?

Directionally correct. Two notes:

(a) The formula multiplies one penalty against Raw for both feed latency (stale read) and low fulfilment rate (execution failure). These are independent risks that compound. The structurally cleaner separation is:

```
feed_staleness_penalty   = Raw x feed_age_risk(source)
execution_failure_hold   = Raw x (1 - fulfilment_rate(source, rolling_30d))
```

Both are already in the spec formula -- this is just a naming/documentation clarity note for the build. The math is the same.

(b) `feed_age_risk` should be a function of both age (minutes since last sync) and source type. FBF is pushed in near-real-time and warrants a low risk coefficient. A spreadsheet-fed 3PL with a daily batch sync warrants a high coefficient. The spec says "configurable" -- this is correct; make sure the seeded defaults reflect realistic Indian marketplace source types (FBF, Easy Ship self-ship, 3PL aggregator, brand WMS direct).

Source: deposco.com, "Fix Available to Promise (ATP) stock" (https://deposco.com/blog/available-to-promise-atp-stock/) -- confirms the returns-before-QC and stale-feed mechanisms as the top two phantom generators in practice.

---

## 2. First-Mile Integrity Chain

### The spec's chain

M6 (serialized flyer at pack) -> scan events (pickup handover) -> M7 (L/B/H at pick) -> M10 (packing video analysis) -> M9 (ROBD at return) -> fused integrity verdict.

### Sequence assessment

The spec has the **pack step before the pick step** in the build order but the **L/B/H verification at pick**. This needs clarification: in Indian First Mile ops, these are two distinct physical moments:

```
Step 1 (Pack station, seller warehouse):
  - Seller packs item into shipping box
  - Packing video recorded (M10 source)
  - Serialized/barcoded flyer PRINTED and affixed to outer carton
  - L/B/H + actual weight VERIFIED here against catalog (M7 trigger)
  - Flyer contains: Order-ID, Item-ID, Seller-ID, Pack-timestamp, L/B/H, actual-weight, video-hash

Step 2 (Pickup handover, same location):
  - Delivery Executive (DE) arrives
  - DE scans flyer barcode -> system records: DE-ID, timestamp, GPS lat-long
  - Physical handover: system transitions order to HANDED_OVER
  - Manifest generated (order-count, total-weight, route-ID)
  - DE signs / app-acknowledges manifest -> proof of custody transfer

Step 3 (Hub scan, optional but standard in Indian ops):
  - Hub scan on arrival -> confirms package in network custody
  - Discrepancy between manifest-weight and hub-scale = weight dispute trigger BEFORE last-mile

Step 4 (Delivery attempt, buyer location):
  - SDD/NDD delivery
  - ROBD if triggered (high-value, first-time buyer, high-RTO-risk pin code)

Step 5 (Return receipt, back at pickup point or FC):
  - ROBD verdict recorded (open-box inspection)
  - QC branch: resalable / damaged / wrong-item / empty-box
  - Reliable ATP restocked ONLY on QC-pass (not on return receipt)
```

### What the spec gets right

- Flyer binds order<->package<->pickup<->return: correct. This is how Indian marketplaces implement chain of custody for SPF disputes. The scan at pickup handover is the proof-of-dispatch event; without it, sellers have no recourse on "item not received" claims.
- L/B/H verification at pick: correct placement IF "at pick" means at pack station (Step 1 above), not at moment of pickup handover (Step 2). Clarify in the spec. The catalog-vs-actual mismatch is best caught at pack, not at pickup, because fixing it requires re-boxing -- by pickup-handover time it is too late.
- Packing video linked to order/serial: correct. This is the primary SPF defense against empty-box and swap-fraud claims. Video must be attached to the serialized flyer record, not stored as a separate unlinked asset.
- ROBD recorded result + media: correct. Flipkart Open Box Delivery is an established Indian practice for electronics/appliances. The key point is that ROBD-clean means the buyer confirmed the item is correct AND undamaged in front of the DE -- this is the strongest possible return-fraud defense (https://www.gonukkad.com/blog/how-to-check-open-box-delivery-in-flipkart).
- Fused integrity verdict drives auto-process-clean-ROBD: correct sequence.

### Where the chain needs sharpening

**P0-1 -- Hub scan event is missing from the chain.** In actual Indian First-Mile ops (Easy Ship / Flipkart Smart Fulfillment / Delhivery / Ecom Express), the package is scanned at the origin hub after pickup handover and before last-mile dispatch. This hub scan is the first independent weight+dims verification -- and it is the point where weight disputes are typically raised by the logistics provider against the seller, not at delivery. If Helm's weight-discrepancy flow fires only at handover (Step 2) or at return (Step 5), it misses the standard dispute trigger point. The integrity chain should be:

```
Pack+verify (M7) -> Flyer-print (M6) -> Pickup-scan (M6) -> Hub-scan -> Last-mile -> ROBD(M9) -> QC(M9) -> Verdict(M10)
```

Hub scan can be a seeded event in the order lifecycle even if it is not a full new module.

**P1-2 -- The flyer's L/B/H field must come from the physical verification at pack, not from the catalog.** The spec says "L/B/H verification at pick vs catalog -- mismatch flags a listing defect." This is correct as a defect signal. But the flyer itself should carry the MEASURED L/B/H (from the pack station verification), not the catalog L/B/H. The measured value is what the logistics provider will charge against. Using catalog dims on the flyer is the source of most weight-discrepancy disputes -- the seller flyer says catalog-dims, the carrier hub says measured-dims, and the gap generates a dispute (https://scandim360.in/how-flipkart-logistics-can-reduce-seller-disputes-with-automated-weight-systems/).

**P1-3 -- ROBD trigger logic is underspecified.** The spec says "auto-process clean ROBD" but does not define when ROBD is triggered. In practice, Indian marketplaces trigger ROBD on: (a) high-value electronics/appliances above a price threshold; (b) first-time buyers (higher return-fraud risk); (c) high-RTO-risk pin codes; (d) seller request. All four are operationally meaningful. The seeded data should show an ROBD trigger on at least one of these criteria, not as a blanket rule.

**P1-4 -- The integrity verdict must be append-only and timestamped per event, not a single final flag.** A single `integrity_verdict: clean/flagged` is insufficient for SPF appeal drafting. The verdict should be a list of scan events with outcomes:

```
[
  { event: "pack_verify", ts, weight_catalog: 420g, weight_actual: 485g, delta: 65g, flag: "listing_defect" },
  { event: "flyer_print", ts, serial: "FL-2025-00192847" },
  { event: "pickup_scan", ts, de_id, gps, manifest_id },
  { event: "hub_scan", ts, hub_id, weight_hub: 490g },
  { event: "delivery_attempt", ts, outcome: "delivered" },
  { event: "robd", ts, buyer_confirmed: true, media_hash },
  { event: "return_qc", ts, verdict: "clean" }
]
```

This event log is what gets submitted as SPF evidence. The spec's "auto-assembled SPF" is correct -- it can only be auto-assembled from a structured event log, not from a single verdict flag.

Source: ecomsprint.com, "What is SPF in Flipkart? How to get SPF Claim Approved?" (https://ecomsprint.com/spf-in-flipkart-explained/) -- confirms that SPF claims require timestamped evidence chain per shipment; Scandim360 (https://scandim360.in/flipkart-smart-fulfilment-and-weight-discrepancy-issues-how-scandim360-solves-the-problem/) -- confirms weight discrepancy triggered at hub scan, not at seller handover.

---

## 3. Promise-Reliability Allocation

### The spec formula

```
Expected_cost(source) = shipping_cost
                      + P(cancel) x true_cancel_cost
                      + split_cost
```

### Is this operationally sound?

Yes -- this is the correct framing. The LTV-loaded cancellation cost (not just lost contribution, but CS handling + apology credit + repeat-rate erosion) is the key insight that separates a promise-integrity-aware system from a naive lowest-shipping-cost router. Indian marketplace sellers genuinely underestimate cancellation cost because the platform absorbs some of it (seller rating hit, not immediate cash loss) -- the spec surfaces the true cost, which is valuable.

### Multi-node allocation correctness

**Scarcity race (allocate 1, reserve 1, never accept-then-cancel):** Correct principle. The v1 order state machine has reserve@confirm. The critical execution requirement is that the reservation and the confirmation are atomic -- single database transaction or equivalent. If the spec relies on two separate calls (first confirm, then reserve), there is a race condition window. Build note: use optimistic locking or a compare-and-swap on the inventory row; reject the second order if the CAS fails.

**Source-confirm timeout cascade:** The spec says "never park in limbo." This requires:
- A timeout per source (configurable; seeded default: 4 hours for seller-fulfilled, 30 mins for FBF)
- On timeout: cascade to next-best source or route to review if no alternative
- Cancelled-by-timeout must fire the Promise-Fallout mechanism as `source_confirm_timeout` (not `customer_cancel`)

The spec does not explicitly name the timeout values or the cascade action. P1-5 below.

**Split-only-if-the-promise-holds-on-every-shipment:** Correct. This means: if Item A can be delivered SDD from Node X but Item B can only be delivered NDD from Node Y, the system should not accept the order as SDD. The customer's promise is the slower of the two legs, and the split should only be approved if both legs hold their individual promises. The spec's routing of all split decisions to human review is the right guardrail here -- splits are high-complexity, high-promise-risk decisions.

### What is missing

**P1-5 -- No definition of P(cancel) source.** The formula requires `P(cancel of least-reliable source)` but the spec does not define how this probability is computed. In practice it should be: `1 - fulfilment_rate(source, rolling_30d)`. This is already in the Reliable ATP formula as `(1 - fulfilment_rate(source))`. The two formulas should read from the same source-reliability register so a downgraded source auto-raises P(cancel) in the allocation engine simultaneously with its ATP penalty. This linkage is the self-correcting mechanism -- source degrades -> ATP penalty increases + P(cancel) increases -> allocation router stops picking it -> it stops getting orders -> it cannot further damage the metric.

**P1-6 -- No definition of split_cost.** Split cost should include: incremental shipping cost of the second shipment + P(partial-deliver-frustration) * LTV-loaded cost. The spec mentions split_cost as a term but does not define it. For the demo, a configurable Rs-per-split-shipment + a trust-penalty coefficient is sufficient.

---

## 4. Unified Cross-Channel Pickup Tasklist + Sale/Surge Readiness Gate

### Pickup tasklist (M7)

The "unified cross-channel/entity pickup tasklist -- one run, one handover" is operationally correct and reflects how Indian sellers with multiple storefronts (Flipkart + Amazon + own D2C) actually operate when using a courier aggregator (Shiprocket, Pickrr, Vinculum etc.). The DE arrives once and picks up all packages regardless of destination channel -- the sort happens at the hub.

What the spec does not specify: **how SDD/NDD priority tags affect sequence within the run.** In practice, SDD orders go in a separate priority bag / have a different AWB color. The pickup tasklist should surface: SDD-count, NDD-count, standard-count, and flag if any SDD orders are at risk of missing the cutoff given the current sequence.

**P1-7 -- SDD cutoff-at-risk alert on the tasklist.** If a seller has 3 SDD orders and the tasklist shows the pickup ETA is 14:47 against a 15:00 platform cutoff, the tasklist should surface a warning and allow the seller to call the DE or call a backup pickup. This is the operational reality of SDD promise management in Indian First Mile.

### Sale/Surge readiness gate (M8, M14)

The gate logic -- verify and lock sellable stock before an SDD/NDD/sale promise -- is operationally correct. On Big Billion Days, Flipkart explicitly requires sellers to confirm stock readiness before going live (https://wareiq.com/resources/blogs/flipkart-big-billion-days-sale-inventory-tips/). The gate makes this a system check, not a manual one.

**P0-2 -- Lock timing relative to sale-start is unspecified.** The spec says "verify and lock sellable stock before an SDD/NDD/sale promise" but does not specify when the lock fires relative to the sale event. In Indian marketplace practice:
- Pre-sale opt-in: seller commits a quantity pool (e.g., 200 units for BBD)
- T-24h: platform confirms the pool and hard-reserves in inventory
- T-0 (sale live): the reserved pool is the only source of ATP for flash orders; raw stock above the pool is available for non-sale channels

If the readiness gate fires only at T-0 (sale-start), there is a gap: a seller can oversell the same 200 units on a non-sale channel between opt-in and T-0. The gate should fire at opt-in (soft reserve) and confirm/hard-reserve at T-24h. The `Scarcity_reserve` term in Reliable ATP must be updated at opt-in.

Source: wareiq.com, "Flipkart Big Billion Days Sale 2026: Inventory Tips for Sellers" (https://wareiq.com/resources/blogs/flipkart-big-billion-days-sale-inventory-tips/) -- confirms pre-sale stock confirmation and locking is a real platform requirement.

---

## 5. 3PL Selection / E2E 3PL Offload

### What the spec covers

M1 adds E2E 3PL offload as a fulfilment model. The Logistics agent owns 3PL selection and routes 3PL switch decisions to human review.

### Operational correctness

3PL selection in Indian e-commerce is a multi-criteria decision:

| Criterion | Operationally meaningful? | In spec? |
|---|---|---|
| SLA (delivery days by pin-code zone) | Yes -- primary | Implicit in promise-reliability allocation |
| Cost per shipment (by weight slab + zone) | Yes -- feeds landed-margin engine | Yes (shipping_cost in Expected_cost) |
| RTO rate (return-to-origin by 3PL) | Yes -- major | Partially (fulfilment_rate) |
| COD remittance cycle | Yes -- cash-flow impact | Not explicit |
| Proof of delivery (POD) quality | Yes -- SPF evidence | Not explicit |
| Weight discrepancy rate | Yes -- fee recovery | Not explicit |

**P1-8 -- 3PL scorecard is underspecified.** The Logistics agent should compare 3PLs on at least: cost, SLA, RTO rate, weight-dispute rate, COD-remittance cycle. The current spec treats 3PL selection as a routing decision (route to review when switching) but does not define the comparison dimensions. For the demo, a seeded 3PL comparison table with 2-3 carriers scored across these dimensions is sufficient to make the feature credible.

**P1-9 -- E2E 3PL offload must define the handover point.** If a seller fully offloads to a 3PL (like WareIQ, Shiprocket Fulfillment), the First-Mile integrity chain changes: the 3PL is now the entity generating the manifest, running the pack station, and doing the pickup. The serialized flyer must still be generated -- but by which system? The spec should clarify that E2E-3PL mode generates the flyer from Helm's engine (via API to the 3PL WMS) or from the 3PL's own system with Helm pulling the serial back via webhook. The integrity chain is only as strong as the weakest link -- if the 3PL does not generate a Helm-native flyer, the SPF evidence chain breaks.

Source: locus.sh, "First-Mile vs Last-Mile Logistics Optimization" (https://locus.sh/blogs/first-mile-vs-last-mile-logistics-optimization/) -- confirms multi-carrier allocation with SLA/cost/performance scoring as standard practice.

---

## 6. IPOR + Promise-Fallout Mechanism Attribution

### Is fulfilled-as-promised / accepted the right NSM?

Yes. IPOR = fulfilled_as_promised / accepted_orders is operationally the correct NSM for promise integrity. It is analogous to Perfect Order Rate in SCOR framework (ASCM SCOR v12 -- https://www.ascm.org/learning-development/certifications-credentials/scor/), which defines a perfect order as delivered on time, in full, damage-free, with correct documentation. IPOR is a simplified, seller-portal-appropriate version of the same construct.

The "accepted" denominator is correct: a cancelled-before-dispatch order should not count as a delivered-as-promised or a failed-delivery -- it should count as a promise not kept (reduces IPOR numerator).

### Is the mechanism attribution operationally meaningful?

The spec lists mechanisms:
- phantom-stock
- QC-blocked
- source-OOS
- oversell
- stale-feed
- promise-date-miss

These are the right categories. Two additions would make attribution more actionable:

**M-A: `source_confirm_timeout`** -- the order was confirmed and allocated to a source but the source did not confirm dispatch within the timeout window. This is a separate failure mode from OOS (the stock existed, but the source failed to act). Operationally it points to a different fix (source SLA enforcement vs. inventory replenishment).

**M-B: `logistics_failure`** -- the item dispatched on time but the logistics provider failed (NDR gone to RTO without reattempt, or parcel lost in transit). This is a promise failure that is NOT the seller's fault and should be flagged separately in the fallout view. Including it in IPOR without separating it from seller-caused failures gives a misleading picture of seller execution quality.

Source: ASCM SCOR framework -- Perfect Order Rate definition (https://www.ascm.org/learning-development/certifications-credentials/scor/).

---

## 7. Where Real Ops Complexity Is Glossed

The following are places where the spec simplifies ops complexity. Listed in order of materiality to a credible demo.

| # | What is simplified | Materiality | Implication |
|---|---|---|---|
| S1 | Reserve@confirm assumed atomic; race condition not addressed in spec | High | If two concurrent orders fire against the same SKU, the state machine's reserve@confirm must be atomic. Not a formula change -- a build requirement. Already in v1 but confirm implementation is a CAS, not a read-modify-write. |
| S2 | feed_age_risk is a single coefficient; real staleness is bimodal (fresh or stale) | Medium | A near-real-time FBF feed has near-zero risk. A batch-sync 3PL feed flips from 0 to high at the batch window boundary. A smooth coefficient is a reasonable simplification for the demo. |
| S3 | Hub scan absent from integrity chain | Medium | Named above as P0-1. Significant for weight-discrepancy credibility. |
| S4 | 3PL COD remittance cycle not in cash-flow model | Medium | COD on Flipkart/Amazon.in is settled in 7-14 day cycles. For a seller running 70% COD (common in Tier 2/3), this is a major working-capital variable. Not in the spec. Low priority for demo but worth noting. |
| S5 | ROBD trigger logic not defined | Low-Medium | Named above as P1-3. Demo works without it but the seeded ROBD case needs a plausible trigger reason. |
| S6 | Multi-warehouse ATP aggregation not in formula | Low | The formula is per-source. Cross-source aggregation (sum of per-source Reliable_ATP) is correct for display but requires per-source reservation to avoid overselling from aggregate pool. Low risk if each source is reserved independently. |
| S7 | Inbound ASN phantom (R6 above) | Low | Relevant only for FBF-heavy demo sellers. Easy to seed. |

---

## 8. Flow / State Table: First-Mile Integrity Chain

```
PACK STATION
  +--[Seller packs item]
  |
  +--[L/B/H + actual weight measured]-->[vs catalog]
  |       mismatch? --> FLAG: listing defect (M7)
  |
  +--[Packing video recorded]--> video_hash stored
  |
  +--[Serialized flyer printed]
  |       fields: order_id, item_id, seller_id, pack_ts, measured_L/B/H,
  |               actual_weight, video_hash, serial_no
  |
  v
PICKUP HANDOVER (M6 scan event)
  +--[DE scans flyer barcode]
  |       records: de_id, gps, pickup_ts, manifest_id
  |       order state: PACKED -> HANDED_OVER
  |
  +--[Manifest signed / app-acknowledged]
  |       proof of custody: seller -> logistics
  |
  v
HUB SCAN (integrity chain event -- P0-1)
  +--[Hub scans AWB / flyer serial]
  |       records: hub_id, hub_ts, hub_weight
  |       hub_weight vs flyer_actual_weight
  |       delta > threshold? --> FLAG: weight discrepancy (-> Finance M11)
  |
  v
LAST-MILE DELIVERY
  +--[Delivery attempt]
  |       delivered? --> ROBD check (if triggered)
  |       NDR? --> NDR flow (M23)
  |
  v
ROBD (if triggered) (M9)
  +--[DE opens package in front of buyer]
  |       buyer confirms item correct + undamaged?
  |         YES: robd_verdict = clean, buyer_confirmed = true
  |         NO:  robd_verdict = flagged, return initiated
  |
  v
RETURN QC (M9 -- only if returned)
  +--[QC at seller warehouse or FC]
  |       verdict: resalable / damaged / wrong_item / empty_box
  |       resalable? --> restock Reliable ATP (NOT raw stock bump)
  |       damaged/wrong_item/empty_box? --> SPF trigger
  |
  v
FUSED INTEGRITY VERDICT (M10)
  +--[Aggregate event log]
  |       weight delta (pack vs hub), video match, ROBD result, QC result
  |
  +--[Auto-assemble SPF claim]
  |       attach: video_hash, hub_scan_delta, robd_media, qc_photos
  |
  +--[Defect signal -> catalog loop]
        listing_defect? --> M7 flag -> Catalog agent -> review
```

### Promise-Reliability Allocation State Table

```
ORDER RECEIVED
  |
  +--[Read Reliable_ATP per source]
  |       exclude: raw stock / stale feeds / QC-hold / damaged
  |
  +--[Compute Expected_cost per source]
  |       = shipping + P(cancel) x true_cancel_cost + split_cost
  |       P(cancel) = 1 - fulfilment_rate(source, rolling_30d)
  |
  +--[Select lowest Expected_cost source with ATP >= order_qty]
  |
  +--[Atomic: confirm order + reserve ATP]
  |       CAS on inventory row; reject concurrent order if CAS fails
  |       state: PENDING -> CONFIRMED; Reserved += order_qty
  |
  +--[Source-confirm timeout watch starts]
  |       timeout: 4h seller-fulfilled / 30min FBF (configurable)
  |       timeout fires? --> cascade to next source OR route to review
  |       timeout attribution: Promise-Fallout mechanism = source_confirm_timeout
  |
  +--[Split check (if multi-item, multi-source)]
  |       all legs hold promise? --> proceed
  |       any leg fails? --> route split decision to review
  |
  v
DISPATCH (HANDED_OVER state)
  |
  +--[Reliable_ATP decremented (hard) at handover, not at confirm]
  |       confirm = soft reserve; handover = hard decrement
  |
  v
PROMISE-FALLOUT ATTRIBUTION (if order does not deliver as promised)
  mechanism candidates:
    phantom_stock | QC_blocked | source_OOS | oversell |
    stale_feed | promise_date_miss | source_confirm_timeout | logistics_failure
  each mapped to: financial_impact (Rs), first_time_buyer_flag, preventability_flag
```

---

## 9. Supply Chain Verdict

### Supply Chain verdict: CONDITIONAL PASS with 2 P0s and 9 P1s

The v2 delta is operationally coherent and grounded in real Indian marketplace First-Mile dynamics. The Reliable ATP formula covers the dominant phantom mechanisms. The serialized flyer chain is the right architecture for SPF chain-of-custody. The promise-reliability allocation formula with LTV-loaded cancellation cost is the correct framing. The IPOR NSM is sound.

The two P0 gaps are both structural: the missing hub-scan event in the integrity chain (creates a credibility gap in weight-discrepancy claims) and the unspecified lock timing in the readiness gate (can create the very oversell it is meant to prevent). Both are small build additions, not architecture changes.

---

## P0/P1 Contributions

### P0s (must resolve before V2-B build starts)

**P0-1 -- Hub scan missing from integrity chain.**
The spec's First-Mile chain goes Pack -> Pickup-handover -> Delivery -> ROBD -> QC. The standard Indian logistics chain includes a hub scan between pickup and delivery that is (a) the point where weight disputes are typically raised by the carrier and (b) the first independent verification of package integrity after seller handover. Without a hub scan event in the seeded order lifecycle, the weight-discrepancy flow (Finance -> dispute) has no credible trigger point. Fix: add `hub_scan` as a seeded order lifecycle event between `HANDED_OVER` and `OUT_FOR_DELIVERY`; include hub_weight field; trigger Finance weight-dispute decision if `|hub_weight - flyer_actual_weight| > threshold`. This is a seed-data and event-log addition, not a new module.

**P0-2 -- Readiness gate lock timing unspecified; gap creates pre-sale oversell window.**
The sale/surge readiness gate fires on "verify and lock sellable stock before an SDD/NDD/sale promise." If the lock fires at sale-start (T-0) rather than at opt-in, a seller who opts into a flash sale at T-48h and keeps selling on other channels can deplete the committed pool before the sale begins. Fix: define two gate events -- (a) soft-reserve at opt-in (subtracts `Scarcity_reserve` from Reliable ATP across all channels immediately); (b) hard-lock at T-24h (blocks the pool from non-sale-channel orders). The `Scarcity_reserve` term in the Reliable ATP formula is the correct mechanism -- it must be written at opt-in, not at sale-start.

### P1s (resolve before V2-B build; do not block V2-A)

| # | Finding | Where |
|---|---|---|
| P1-1 | Phantom mechanism R5 (concurrent-order race) not explicit in formula commentary; build must confirm atomic CAS at reserve@confirm | Reliable ATP / order state machine |
| P1-2 | Phantom mechanism R6 (ASN-raised inbound phantom) not covered; add as named mechanism in M5 and subtract from Raw in formula for FBF-inbound path | Reliable ATP formula / M21 FBF |
| P1-3 | Flyer L/B/H field must carry MEASURED dims from pack-station verification, not catalog dims -- using catalog dims reproduces the exact weight-dispute it is meant to prevent | M6 flyer schema |
| P1-4 | ROBD trigger criteria unspecified; define: price threshold (e.g., Rs 5,000+), first-time buyer flag, high-RTO pin code, seller opt-in; seed one ROBD triggered on each criterion | M9 ROBD |
| P1-5 | Integrity verdict must be a timestamped event log (per-event with outcome), not a single verdict flag; SPF auto-assembly requires structured event log | M10 integrity verdict schema |
| P1-6 | Source-confirm timeout values and cascade action not defined; specify defaults (4h seller-fulfilled, 30min FBF) and attribute timeout-triggered cancellations as `source_confirm_timeout` in Promise-Fallout, not `customer_cancel` | Fulfilment agent / M12 |
| P1-7 | P(cancel) in allocation formula should read from same source-reliability register as `fulfilment_rate(source)` in Reliable ATP formula; decouple creates inconsistency where ATP is penalised for a source but allocation still picks it | Promise-reliability allocation engine |
| P1-8 | SDD cutoff-at-risk alert missing from unified pickup tasklist; surface SDD count, cutoff time, and ETA warning if at risk | M7 pickup tasklist |
| P1-9 | 3PL scorecard dimensions underspecified; add COD-remittance cycle and weight-dispute rate as mandatory comparison dimensions alongside cost + SLA + RTO rate | Logistics agent / M23 3PL selection |

---

## Research Sources

- [Fix Available to Promise (ATP) stock](https://deposco.com/blog/available-to-promise-atp-stock/) -- Deposco: returns-before-QC and stale-feed as top phantom generators
- [What is SPF in Flipkart? How to get SPF Claim Approved?](https://ecomsprint.com/spf-in-flipkart-explained/) -- SPF evidence chain requirements per shipment
- [How Flipkart Logistics Can Reduce Seller Disputes with Automated Weight Systems](https://scandim360.in/how-flipkart-logistics-can-reduce-seller-disputes-with-automated-weight-systems/) -- weight dispute triggered at hub scan; catalog vs. measured dims
- [Flipkart Smart Fulfilment and Weight Discrepancy Issues](https://scandim360.in/flipkart-smart-fulfilment-and-weight-discrepancy-issues-how-scandim360-solves-the-problem/) -- Scandim360 on flyer dims vs. carrier hub dims
- [How to Check Open Box Delivery in Flipkart in 2025](https://www.gonukkad.com/blog/how-to-check-open-box-delivery-in-flipkart) -- ROBD process: buyer confirms item before DE leaves
- [Swap Fraud in Ecommerce Returns: The Hidden Loss Draining Indian Sellers](https://trackvid.in/blogs/swap-fraud-ecommerce-returns-india.html) -- empty-box and swap-fraud SPF patterns
- [Flipkart Big Billion Days Sale 2026: Inventory Tips for Sellers](https://wareiq.com/resources/blogs/flipkart-big-billion-days-sale-inventory-tips/) -- pre-sale stock confirmation and locking requirement
- [First-Mile vs Last-Mile Logistics Optimization](https://locus.sh/blogs/first-mile-vs-last-mile-logistics-optimization/) -- multi-carrier allocation with SLA/cost/performance scoring
- [ASCM SCOR Framework -- Perfect Order Rate](https://www.ascm.org/learning-development/certifications-credentials/scor/) -- IPOR as a seller-portal variant of Perfect Order Rate
- [Seller Protection Fund (SPF) Policy Guide 2026](https://wareiq.com/resources/blogs/flipkarts-seller-protection-fund-spf-policy/) -- SPF scope and claim conditions
