# Supply Chain Review - Cutoff Wall

**Reviewer:** Supply Chain Specialist
**Date:** 2026-06-23
**Feature:** Cutoff Wall (M7 - Picking by Cutoff, V2-A)
**Files reviewed:**
- `src/lib/cutoffSlots.ts`
- `src/surfaces/fulfilment/CutoffWall.tsx`

**Review scope:** Operational faithfulness of the slot model, bucketing logic, per-slot breakdown, buyer-cancel rate signal validity, missing dispatch-ops detail.

---

## 1. Slot Structure and SDD/NDD/Standard Mapping

### What is built

Six 2-hour windows covering 08:00-20:00, each mapped to a speed tier:

| Slot | Cutoff | Speed |
|---|---|---|
| 08:00-10:00 | 10:00 | Same-Day |
| 10:00-12:00 | 12:00 | Next-Day |
| 12:00-14:00 | 14:00 | Standard |
| 14:00-16:00 | 16:00 | Standard |
| 16:00-18:00 | 18:00 | Standard |
| 18:00-20:00 | 20:00 | Next-Day |

### Assessment

The SDD mapping is **operationally tight but off by the industry norm.** Real Indian marketplace SDD (Flipkart "In a Day" / Amazon "Same-Day Guarantee") requires order placement before 10:00-11:00 AM for same-calendar-day delivery in Tier-1 cities -- the seller-side cutoff for handing to a carrier is earlier still, typically 09:00-10:00, not 10:00. A cutoff that runs all the way to 10:00 and promises same-day means the carrier has from 10:00 AM to deliver by end of day: that is feasible only for dense metro FCs (Mumbai, Delhi, Bengaluru) with owned last-mile (Ekart / Delhivery express). For sellers in Tier-2 cities or using 3PL, SDD at 10:00 cutoff is at the edge of credibility.

The NDD mapping for the 18:00-20:00 slot is operationally sound and matches Meesho NDD practice (Meesho Next Day Dispatch registers a 11 AM fixed packing slot but late-evening orders can still qualify for NDD if picked up that night; sources: [Meesho NDD Program Guide -- selleranalyticshub.com](https://selleranalyticshub.com/blog/meesho-ndd-program-guide), [Meesho NDD shipworks.in](https://shipworks.in/blog/meesho-ndd-kya-hota-hai)).

The three middle slots all being "Standard" is the key structural problem, addressed in finding F-1 below.

---

## 2. Bucketing Logic: Arrival Window vs. Dispatch-Due Window

### What is built

`ordersIn` is the denominator for every downstream metric (processed, pending, cancelled, cancel rate). The code treats it as orders that arrived / were received in the 2-hour window. The legend and UI caption read "orders in" with no further disambiguation.

### Assessment - this is the most important operational question

**The correct bucket for a dispatch wall is dispatch-due window, not arrival window.**

Here is why. A seller at 14:20 staring at the wall needs to answer: "Which orders must I act on in the next 100 minutes before the 16:00 cutoff cuts off?" The answer is: orders whose dispatch-due deadline falls within this slot - regardless of when the buyer placed them. An order placed at 08:30 might have a 14:00 or 16:00 dispatch SLA depending on seller tier, SKU weight, and carrier route. An order placed at 13:55 is almost certainly due in this slot.

Arrival-window bucketing tells you: "this many orders came in between 12:00 and 14:00." That is an interesting demand signal but it is not the operational trigger. It does not tell the seller which orders they are racing against the clock for.

The wall as built would show the 12:00-14:00 slot as fully receiving orders that closed at 14:00 -- but those orders are now in the done column from a receipt perspective, while their dispatch SLAs may still be open. A seller optimising against this wall would misread the urgency.

**This is finding F-2 (P1): the wall should bucket by dispatch-due-before-cutoff, not by arrival-in-window.** The live slot's "pending" column should be: orders whose dispatch SLA expires at this slot's cutoff and are not yet marked Ready-to-Dispatch or handed over. That is the number that actually drives seller action at 14:20.

---

## 3. Per-Slot Breakdown: Processed / Pending / Cancelled

### What is built

- `processed` = ordersIn - cancelled (done slots), or partial progress (live slot)
- `pending` = ordersIn - processed - cancelled
- `cancelled` = ordersIn * cancel_rate (seeded)

### Assessment

Processed and pending are directionally right for a Gantt-style wall. Two issues:

**Issue A - "processed" conflates picked/packed/handed-over.** In real first-mile ops, "processed" can mean any of: (i) label printed, (ii) item picked, (iii) packed and sealed, (iv) manifest generated, (v) physically handed to carrier, (vi) scan at hub. For the seller, the only state that matters for beating a cutoff is (v) physically handed to carrier -- because a packed order sitting on a shelf at 15:59 has missed the 16:00 cutoff as surely as an unpicked one. The current data model does not distinguish these states.

**Issue B - the upcoming slot's `processed = ordersIn * 0.12` is unexplained.** The code seeds 12% of upcoming slot orders as already processed. This is technically the pre-processing rate (sellers who pick ahead of the slot). That is realistic -- experienced sellers pre-pack anticipated orders -- but the label gives no signal of this. It appears as if 12% of upcoming orders have been shipped, which is confusing.

These are P1 findings (finding F-3).

---

## 4. Buyer-Cancellation Rate Per Slot: Signal Validity

### Is this a real signal?

Yes, per-slot buyer cancellation rate is a genuine and actionable leading indicator, and this is the strongest ops insight in the feature. The causal chain is: phantom inventory (ATP claimed but not actually in stock) -> order placed -> seller cannot fulfil -> order cancelled before handover, which the platform records as buyer-initiated (because the buyer cancels when told "out of stock" or when delivery date slips). The signal is meaningful because cancellation is not uniform across the day -- it concentrates in slots where inventory promises are stale.

### Is 9% for the 12:00-14:00 slot realistic?

9% is elevated but credible for a slot with phantom-stock exposure. Indian marketplace buyer-cancellation benchmarks are hard to pin from public data, but practitioner accounts suggest:
- Normal slots: 2-5% buyer-cancel rate
- Phantom-stock-exposed slots: 7-12%
- Flash-sale or event slots: can exceed 15% (wrong-price listings, demand surge exceeding committed ATP)

The 9% for sl3 is within the realistic elevated range. The comment in CutoffWall.tsx ("phantom stock") as the cause attribution is correct as the primary driver. Secondary causes worth naming in the UI: (a) payment gateway declines that time out and get re-classified as buyer-cancel, (b) address validation failures in Tier-3 pincodes, (c) COD buyers who place-and-abandon at high rates (COD is still 50-60% of Indian marketplace GMV in non-metro).

**The `elevated` flag at >= 7% threshold** (cr >= 0.07 in cutoffSlots.ts) is a reasonable operational trigger. Real seller portal SLA breach alerts on Flipkart/Meesho fire at the 5-8% range before triggering account health flags.

---

## 5. The 14:20 Snapshot

The `WALL_NOW = 14.33` (comment says 14:20; note: 14 + 20/60 = 14.33, so this is correct) puts the live window at 14:00-16:00, with sl1 (08-10) and sl2 (10-12) done, sl3 (12-14) done -- three complete slots, one live, two upcoming. This is a sensible mid-afternoon snapshot. A seller at 14:20 has:
- Completed morning SDD and NDD slots (useful for daily review)
- 1h 40m left on the live Standard slot (meaningful pressure)
- Two more Standard slots ahead

The urgency is real. The snapshot is well-chosen.

Minor note: WALL_NOW = 14.33 is correct arithmetic for 14:20 (14 + 20/60 = 14.333...). The comment "14:20 IST" matches. No bug here, but the magic number should be a named constant with the comment explaining the decimal encoding.

---

## 6. Missing Dispatch-Ops Detail

This is finding F-4. A credible first-mile dispatch wall for Indian marketplace operations is missing the following:

**Critical missing (P1):**
- **Per-slot breach countdown.** The feature shows countdown to the slot cutoff (correctly: `board.liveSlot.countdown`), but only for the single live slot. A seller with pending orders in the *next* upcoming slot also needs a countdown -- the 16:00 slot countdown is actionable at 14:20 because the seller can pre-pack now.
- **Carrier/pickup status.** The wall shows seller-side processing (picked, packed, pending) but has no signal of whether the carrier has actually arrived or is scheduled to arrive. In Indian marketplace ops, the carrier no-show at slot cutoff is a common failure mode (Delhivery, Ekart, Shadowfax all have pickup scheduling windows). A slot can be 100% seller-ready and still breach because the carrier is late. This is the "last-mile-of-first-mile" risk the wall cannot currently surface.

**Important missing (P1):**
- **Manifest status.** Has the manifest been generated and locked for the closing slot? Manifest generation is the last seller-side action before handover. The wall should show: manifest generated / not generated for each closing slot.
- **Pickup window.** The scheduled carrier pickup time for each slot. This is distinct from the slot cutoff: a 16:00 cutoff slot typically has a carrier pickup window of 15:00-16:30. If the pickup window has not been confirmed, the seller is flying blind.

**Nice-to-have (P2):**
- Per-slot SLA breach history (yesterday, 7-day avg) -- gives context for whether today's elevated slot is anomalous or structural.
- Weight-discrepancy flag per slot -- ties into the HUB_SCAN / ROBD integrity layer already built in V2-B.

---

## 7. Code-Level Observations

- `WALL_NOW = 14.33` is a magic number encoding decimal hours; should be `const WALL_NOW_DECIMAL = 14 + 20/60` or a named constant `SLOT_SNAPSHOT_HOUR` with an inline comment.
- The `upcoming` slot's `processed = Math.round(ordersIn * 0.12)` pre-processing assumption is undocumented. If this is intentional (sellers pre-pick), add a comment; if not, it creates a subtle misread (12% of an upcoming slot appearing shipped).
- The stacked bar renders cancelled at the bottom, pending in the middle, processed on top. Conventional Gantt/throughput bars put completed work at bottom (stable base) and unfinished/risk at top (where attention goes). Current order puts the red cancellation segment at the bottom where it is least visible. Invert to: processed bottom, pending middle, cancelled top -- this surfaces the risk signal at the top of each bar, which is where an operator's eye goes.
- The bar segment order inversion is a P2 visual fix, not a logic bug.

---

## 8. Verdict and P0/P1 Contributions

### Supply Chain verdict: CONDITIONAL PASS

The slot windows are operationally plausible. The buyer-cancel-rate-per-slot signal is real, the 9% elevated slot is credible, and the 14:20 snapshot is well-chosen. The feature makes a genuine contribution to the promise-integrity thesis. Two structural issues prevent a clean PASS:

1. **Bucketing is arrival-window, not dispatch-due-window** -- this is the single most important operational fix. A seller racing a cutoff needs to know which orders are due in this slot's window, not which orders arrived in this time band.
2. **Missing carrier handover visibility** -- the wall is entirely seller-side. Without pickup window and manifest status, the wall cannot close the loop on whether the slot will actually be fulfilled.

---

## P0/P1 Contributions

### P0 Findings

None. No logic produces incorrect numbers that would mislead a seller into a harmful action. The wall is a visibility surface, not a write-back trigger. A bucketing misread is consequential but recoverable.

### P1 Findings

**P1-1 -- Bucketing must be dispatch-due-window, not arrival-window.**
`ordersIn` as currently seeded represents orders received in the time band. For an action-oriented dispatch wall, the bucket should be orders whose dispatch SLA is due before this slot's cutoff. Relabel the axis or rework the data model to reflect dispatch-due bucketing. This is the single most important operational change. Without it, the "pending" count in the live slot does not map to the actual set of orders the seller must act on before the countdown hits zero.

**P1-2 -- Add next-slot countdown, not just live-slot countdown.**
The upcoming 16:00 slot is actionable at 14:20. A seller can pre-pack now to get ahead. Show a secondary countdown for the next slot. This is one line of logic and high ops value.

**P1-3 -- Manifest status per closing slot.**
Add a boolean or state indicator (not generated / generated / locked) for each slot that has reached or is approaching its cutoff. Manifest locking is the last seller-controlled action before handover and its absence is a common breach cause.

**P1-4 -- Carrier pickup window visibility.**
Show the confirmed or estimated pickup window per slot. Even a single line of text ("Pickup: 15:00-16:30") gives the seller the critical input they are missing. If carrier data is not available, show "pickup unconfirmed" as a yellow flag.

**P1-5 -- "processed" should distinguish packed-sealed vs. handed-to-carrier.**
The current model collapses all post-cancellation processing into a single state. Split into at least: processing (picked/packed) and dispatched (carrier handover confirmed). "Dispatched" is the only state that counts for SLA compliance.

**P1-6 -- Document the 12% upcoming pre-process assumption.**
Add a comment in `cutoffSlots.ts` explaining why upcoming slots show 12% processed. If this represents pre-pick behaviour, name it. If it is an artifact, set it to 0.

**P1-7 -- Invert the stacked bar segment order.**
Current order (cancelled bottom, pending middle, processed top) buries the risk. Invert to processed bottom, pending middle, cancelled top so the cancellation signal is at the visual apex of each bar.

---

## Research References

- Meesho NDD Program dispatch practice: [Seller Analytics Hub -- Meesho NDD Program Guide](https://selleranalyticshub.com/blog/meesho-ndd-program-guide)
- Meesho NDD registration and cutoff discipline: [Shipworks.in -- Meesho NDD kya hota hai](https://shipworks.in/blog/meesho-ndd-kya-hota-hai)
- Flipkart SDD and seller dispatch mechanics (carrier pickup, manifest, dispatch date logic): [Flipkart Seller Hub -- How do I dispatch and track my orders](https://seller.flipkart.com/sell-online/how-do-i-dispatch-and-track-my-orders), [Flipkart Order Management API Overview](https://seller.flipkart.com/api-docs/order-api-docs/OMAPIOverview.html)
- SDD city coverage and cutoff window (orders before 11 AM): [Quora -- How does Flipkart handle its logistics](https://www.quora.com/How-does-Flipkart-handle-its-logistics-What-is-the-secret-behind-its-great-service-How-do-the-same-day-delivery-and-in-a-day-delivery-concepts-work)
