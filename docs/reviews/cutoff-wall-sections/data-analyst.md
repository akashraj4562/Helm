# Data Analyst Review - Cutoff Wall

**Reviewer:** Senior Data Analyst
**Feature:** Cutoff Wall - M7 slot-wise live dispatch wall (V2-A)
**Files reviewed:** `src/lib/cutoffSlots.ts` - `src/surfaces/fulfilment/CutoffWall.tsx`
**Review date:** 2026-06-23

---

## 1. Arithmetic reconciliation - per-slot identity check

**Claim:** For every slot, processed + pending + cancelled = ordersIn.

**Result: PASSES.** Verified computationally for seller s1 (scale=1.0, seed=10341) across all six slots.

The identity holds by construction:

- Done slots: `processed = ordersIn - cancelled`, so `pending = 0` and sum = ordersIn exactly.
- Live slot: `processed = round((ordersIn - cancelled) * prog * 0.85)`. Since prog < 1 and the 0.85 factor ensures processed + cancelled < ordersIn, pending = `max(0, ordersIn - processed - cancelled)` is always positive. The `Math.max(0, ...)` guard is defensive but never triggered in practice - the bounds prevent it.
- Upcoming slots: `processed = round(ordersIn * 0.12)`. Max possible (processed + cancelled) = (0.12 + max_cr) * ordersIn = (0.12 + 0.09) * ordersIn = 0.21 * ordersIn, which is always less than ordersIn. Guard also never triggered.

s1 verified totals: ordersIn=346, processed=197, pending=132, cancelled=17. Sum 197+132+17=346. Identity holds end-to-end.

**No rounding escape.** Each slot independently satisfies the identity because pending is derived as the remainder, not independently generated. This is the correct pattern.

---

## 2. Cancel rate definition and labelling

### 2a. Arithmetic correctness

`cancelRatePct = Math.round((cancelled / ordersIn) * 1000) / 10`

This is `(cancelled / ordersIn) * 100` rounded to one decimal place. **Definition is arithmetically correct.** The today total uses the same formula on the aggregated counts, giving the volume-weighted average of per-slot rates. Verified: totalCancelled(17) / totalIn(346) = 4.91%, rounds to 4.9%. This reconciles with the per-slot data.

The simple (unweighted) average of per-slot rates for s1 is 4.63%, which differs from the displayed 4.9% - this is correct behaviour. The displayed figure is volume-weighted, which is the right denominator.

### 2b. Labelling gap - buyer vs seller split (P1)

The metric is labelled **"Buyer-cancel rate"** in both the header stat (`CutoffWall.tsx` line 29) and the legend footer (`CutoffWall.tsx` line 43). The code comment in `cutoffSlots.ts` line 4 similarly reads "buyer-cancellation rate (a leading promise-integrity signal)."

The data contains no buyer/seller split. The `cancelled` count is generated from a fixed per-slot cancel-rate (`cr`) with no mechanism to distinguish originator. In an Indian marketplace context:

| Cancel type | Who initiates | Promise-integrity relevance |
|-------------|---------------|----------------------------|
| Buyer cancel | Buyer, pre-shipment | Demand signal; typically lower urgency for ops |
| Seller cancel | Seller, usually OOS or capacity | **The primary promise-integrity failure** - directly triggers phantom stock and bad IPOR |

The V2 spec is built around phantom stock detection and IPOR. The metric that matters for promise integrity is **seller-initiated cancellation rate**, not buyer-initiated. Labelling a composite rate as "buyer-cancel" is therefore both factually imprecise (the data contains no buyer/seller split) and directionally wrong for the stated purpose (promise integrity is about seller-side failures).

A seller reading the wall at 4.9% "buyer-cancel rate" has no signal about how much of that is their own fulfilment failure. The sl3 spike to 8.6% is flagged as "phantom stock" in the footer text, which implies seller-side failure - but the metric is named buyer-cancel. This is a label-to-intent mismatch.

**Minimum fix:** rename to "cancel rate" and add a tooltip note that the production version will split buyer vs seller. Do not assert buyer-only attribution that the data cannot support.

---

## 3. Upcoming slot pre-processing anomaly (P1)

```
status = 'upcoming';
processed = Math.round(ordersIn * 0.12);
```

For the two upcoming slots at 14:20 IST:

- sl5 (16:00-18:00): ordersIn=51, processed=6, pending=43, cancelled=2
- sl6 (18:00-20:00): ordersIn=36, processed=4, pending=30, cancelled=2

This shows 6 and 4 orders respectively as **already processed in slots that have not yet opened**. The sl5 window opens at 16:00, the sl6 window at 18:00. At 14:20, no orders in these slots can have been dispatched.

The 12% figure has no documented semantic basis. It appears to be a display-smoothing choice to avoid upcoming slots rendering as flat (all pending), but it introduces a factually incorrect reading: a seller sees orders processed before their slot has even opened.

There are two defensible approaches. Either set `processed = 0` for all upcoming slots (clean, correct, renders as full pending bar - shows the actual workload ahead), or interpret the 12% as "pre-cleared" orders (items held on the dock ready to dispatch as soon as the cutoff window opens) - but this requires an explicit comment and UI label ("pre-cleared" not "processed"). The current silent 12% is neither.

**Impact on the today totals:** the today total `processed` count for s1 includes 10 phantom processed orders from upcoming slots (6+4). This inflates the displayed "Processed" header stat by ~5% and correspondingly deflates "Pending."

---

## 4. Synthetic data isolation from seeded orders (structural concern)

The Cutoff Wall data is generated independently in `cutoffSlots.ts` using mulberry32 seeded from sellerId. It has **no connection** to the seeded order corpus generated in `orderMachine.ts` or the M6 order dashboard.

For s1, the Cutoff Wall shows ordersIn=346 (today across all slots). The M6 order list for s1 is seeded separately and will show a different count. A seller toggling between M6 and M7 will see inconsistent totals - two different "today" numbers from the same portal.

This is a demo/portfolio context, so perfect cross-surface reconciliation is not a hard requirement - but the inconsistency creates a specific risk: in a demo walkthrough, a sharp reviewer who checks M6 and M7 totals will find the discrepancy and it will undermine credibility.

The correct long-term architecture derives the Cutoff Wall from the same seeded order pool, grouping orders by their slot window. The current design is technically honest (it is clearly a standalone synthetic generator) but architecturally isolated in a way that will need to be addressed if this surface is taken further.

**This is not a P0 for a demo/portfolio piece**, but it is the single most important data-integrity item if the feature is ever extended to use real order data.

---

## 5. Distribution vs average design - principle 4 alignment

**This feature gets principle 4 right.** The header stat shows 4.9% (the compressed average) but the per-slot breakdown immediately below shows the distribution - sl3 at 8.6% is visually taller and highlighted with `text-escalate` colour. The `elevated` flag (`cr >= 0.07`) correctly identifies sl3 as the outlier. The footer text explicitly names the phantom-stock cause.

The design does not hide behind the average. A seller who reads only the 4.9% header number has a compressed view, but the slot timeline forces the distribution into view. This is proportionate disclosure.

One minor observation: the header "Buyer-cancel rate" showing 4.9% could mislead a seller into thinking the situation is in control (4.9% is within a normal range for Indian marketplaces) when the per-slot peak of 8.6% in sl3 is the operationally urgent number. A peak-rate indicator alongside the average in the header - e.g., "4.9% avg | 8.6% peak" - would make the distribution visible at the summary level without requiring the seller to read the slot timeline.

---

## 6. Mid-day snapshot logic soundness

WALL_NOW = 14.33 decimal hours. This equals 14h 19.8min, displayed as "14:20 IST" - a negligible rounding, the displayed string is correct.

Slot status assignment at 14.33:

| Slot | end/start | Status assigned | Correct? |
|------|-----------|-----------------|----------|
| sl1 08-10 | end=10 <= 14.33 | done | YES |
| sl2 10-12 | end=12 <= 14.33 | done | YES |
| sl3 12-14 | end=14 <= 14.33 | done | YES |
| sl4 14-16 | start=14 <= 14.33 < end=16 | live | YES |
| sl5 16-18 | start=16 > 14.33 | upcoming | YES |
| sl6 18-20 | start=18 > 14.33 | upcoming | YES |

Logic is correct. Exactly one live slot at any point in time is guaranteed because the windows are non-overlapping and WALL_NOW falls in exactly one window.

Live slot progress: (14.33 - 14) / (16 - 14) = 16.5% through the window. Processed = round(69 * 0.165 * 0.85) = 10. The 0.85 efficiency factor represents sub-linear dispatch pacing (not all orders are cleared at a uniform rate through the window). This is a reasonable modelling choice but is undocumented. The countdown "1h 40m" is arithmetically correct: 16.00 - 14.33 = 1.67h, fmtCountdown returns "1h 40m".

---

## 7. Bar pixel rounding

`seg(n) = Math.round((n / s.ordersIn) * h)` applied independently to each of three segments. Because three independent round() calls do not guarantee their sum equals h, a 1-pixel gap can appear between the top of the bar and the container. Verified: live slot sl4 has seg(cancelled)+seg(pending)+seg(processed) = 103 vs h=103, which happens to match, but this is not guaranteed across all sellers and slots. The gap is visually invisible at this scale (1px in a 116px container) and is cosmetic only. No data implication.

---

## Metric definition notes

| Metric displayed | Numerator | Denominator | Time window | Verdict |
|------------------|-----------|-------------|-------------|---------|
| ordersIn (per slot) | Seeded count for slot | - | Slot window | SYNTHETIC - no link to M6 |
| processed (done) | ordersIn - cancelled | - | Full slot | CORRECT semantically |
| processed (live) | (ordersIn-cancelled) * progress * 0.85 | - | Partial slot | REASONABLE, 0.85 undocumented |
| processed (upcoming) | ordersIn * 0.12 | - | Future slot | INCORRECT - pre-processing is semantically invalid |
| pending (all) | ordersIn - processed - cancelled | - | Point-in-time | CORRECT - derived remainder |
| cancelRatePct (slot) | cancelled | ordersIn | Slot window | ARITHMETICALLY CORRECT - label wrong (buyer vs all) |
| cancelRatePct (today) | sum(cancelled) | sum(ordersIn) | All slots today | CORRECT as volume-weighted avg |
| elevated flag | cr >= 0.07 | - | Static threshold | REASONABLE - identifies sl3 (phantom stock) correctly |

---

### Data Analyst verdict: CONDITIONAL PASS

The arithmetic is sound. The identity `processed + pending + cancelled = ordersIn` holds for all slots and the today totals reconcile correctly. The distribution design (per-slot rates visible, elevated flag, footer annotation) is correctly structured per principle 4. The issues are labelling, one semantic error in upcoming-slot pre-processing, and the structural isolation from M6 order data.

---

## P0/P1 contributions

**No P0 findings from data lens.** The arithmetic reconciles, the identity holds, and no number is fabricated in a way that would actively mislead a review-board demo.

**P1 findings (resolve before next review pass):**

| ID | Finding | Location |
|----|---------|----------|
| DA-P1-1 | Cancel rate labelled "buyer-cancel" but data contains no buyer/seller split. In promise-integrity context, seller-cancel is the relevant signal. Rename to "cancel rate" or add disclaimer tooltip. | `CutoffWall.tsx` line 29, 43; `cutoffSlots.ts` line 4 |
| DA-P1-2 | Upcoming slots show `processed = round(ordersIn * 0.12)` - semantically incorrect. Future-slot orders cannot be dispatched before the window opens. Fix: set `processed = 0` for upcoming, or document this as "pre-cleared" with a label change. Inflates today's processed total by ~10 orders for s1. | `cutoffSlots.ts` line 58 |
| DA-P1-3 | Synthetic slot data is disconnected from M6 seeded orders. Cross-surface total mismatch (M6 vs M7 "today orders") will surface under sharp demo scrutiny. Long-term: derive Cutoff Wall from the same seeded order pool. | `cutoffSlots.ts` architecture |

**Observation (not a defect, a design note):**

The header stat shows only the average cancel rate (4.9%). Adding a peak-rate annotation - "4.9% avg | 8.6% peak sl3" - would surface the distribution concern at the summary level without requiring the seller to read the timeline. Consistent with principle 4 (distributions not averages).
