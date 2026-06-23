# PM Review - Cutoff Wall

**Feature:** Cutoff Wall - slot-wise live dispatch wall on M7 (Picking by Cutoff)
**Files reviewed:** `src/lib/cutoffSlots.ts`, `src/surfaces/fulfilment/CutoffWall.tsx`, `src/surfaces/fulfilment/Picking.tsx`
**Doctrine refs:** SPEC-HELM.md section 2 (doctrine), section 12 (Growth - v2 thesis); SPEC-V2-DELTA.md origin; BUILD-PLAN-V2.md V2-A
**Review date:** 2026-06-23

---

## Does it serve the operator job at a glance?

Yes -- mostly. The owner's stated ask was: "slot wise total orders that have come in and track user-cancellation rates in each slot ... how many have come and how many are processed ... at a glance." The wall delivers exactly that: six slot columns, each a stacked bar (processed / pending / cancelled), with ordersIn / processed / pending below the bar and cancel rate at the bottom. The top summary strip (orders in / processed / pending / cancel rate) provides the daily aggregate before the operator's eye reaches the slot detail.

The live slot gets accent-border highlighting and the countdown clock in the header chips into the right attention register -- the operator knows the current pressure point immediately. That is the correct design priority.

Where it falls short of the "at a glance" standard: a column with an elevated cancel rate (12:00-14:00 at 9%) gets a red number, but there is no action tethered to it from this surface. The operator sees the signal and then has to decide what to do with it without any guidance from the system. The wall is a status surface; it stops one step short of being an execution surface for the case that actually matters (an elevated-cancel slot).

---

## Is the slot model right?

The six time-of-day dispatch windows (08:00 through 20:00, 2-hour bands) are structurally correct for a Flipkart/Amazon-style seller portal. Dispatch cutoffs are time-driven (SPEC §7: "Cutoffs/SLAs are time-driven") and the slot windows match the pattern of same-day, next-day, and standard speed tiers that Indian marketplace SLAs operate on.

One issue worth flagging: `cutoffSlots.ts` (line 24-28) assigns `speed: 'Next-Day'` to both the 10:00 and the 18:00 slots, and `speed: 'Standard'` to three consecutive midday/afternoon slots. In practice, dispatch speed is a property of the buyer's order SLA, not of the slot window itself -- multiple SLA types land in the same slot. The current model bakes one speed label per slot, which is a simplification that holds for demo purposes but would mislead if a real seller read it as doctrine. A note in the data layer that this is illustrative would prevent a future misread.

The `WALL_NOW = 14.33` hardcode (line 21 of `cutoffSlots.ts`) makes this a fixed mid-day snapshot. That is the right demo choice for a portfolio piece -- it always shows a live slot in progress. No concern here.

---

## Does buyer-cancellation-rate-per-slot tie to the promise-integrity thesis?

This is the most important PM question for this feature and the answer is: yes, and it is under-leveraged.

SPEC-HELM.md section 2 (doctrine) states: "Agents read Reliable ATP, never raw stock, and price a cancellation/oversell at its LTV-loaded true cost -- so the system weights a kept promise above a booked-then-cancelled order." Section 12 (M12) names IPOR as the headline promise-integrity metric and defines the Promise-Fallout mechanism: each cancellation attributed to a mechanism (phantom-stock / QC-blocked / source-OOS / oversell / stale-feed / promise-date-miss).

Buyer-cancel-rate-per-slot is a genuine leading signal for that mechanism. If a slot has elevated cancellations, the most likely cause is phantom stock confirmed at pick time (the seller discovers they cannot fulfill). That is exactly what the wall's footer text calls out: "Per-slot cancel rate is a leading promise-integrity signal - the 12:00-14:00 slot is elevated (phantom stock)." The signal is correct.

The gap: the wall asserts the mechanism (phantom stock) but does not show the causal evidence. It says the 12:00-14:00 slot is elevated and attributes it to phantom stock, but the operator has no way to verify that attribution from this surface. The Reliable ATP / phantom gap is live on M5 and the Decision Terminal (per CLAUDE.md V2-A), and the Promise-Fallout lens is on M12 -- but the two surfaces are not connected to the wall. An operator who sees the elevated slot has to navigate away to M5 or M12 to confirm whether phantom stock is actually the driver. That break in the evidence chain is the single biggest PM gap in this feature.

---

## Placement: M7 only, or should this surface elsewhere?

**Current placement (M7, Picking) is correct as the primary home.** M7 is where the fulfilment operator works; this is the exact moment they need slot-level awareness. Picking sequence decisions are directly influenced by which slots are behind and which have elevated cancel rates. The wall sits above the priority pick queue in `Picking.tsx` -- that adjacency is right.

**Today surface:** The wall should not be duplicated on Today in full. Today's job is executive summary (IPOR, cash, key decisions). What belongs on Today is a one-row summary chip: slots-on-track / slot-at-risk count, with a "1 slot elevated - view" link that deep-links to M7. Today should tell the owner the business is running; M7 is where the operator manages the run.

**Decision Terminal:** A slot with an elevated cancel rate that crosses a threshold (e.g., > 7%) should generate a Fulfilment agent decision card -- "12:00 slot cancel rate 9%, likely phantom: review pick queue for this window" -- routed at the correct confidence tier (review, not auto-execute). That decision card would then appear on the Terminal and in the Decisions feed. Currently the wall is read-only; the agent does not surface a decision from the signal. That is the most important missing piece from a doctrine perspective: the wall violates the "Sense -> Evaluate -> Decide" loop by stopping at Sense.

**Standalone widget question:** No. The wall is dense enough to warrant M7 as its home. Fragmenting it into a widget on multiple surfaces adds maintenance cost and risks version drift. The right pattern is: a summary signal on Today and the Terminal triggers navigation to M7 where the full wall lives.

---

## What at-a-glance information is missing?

Three things matter:

**1. Breach risk per slot (P1).** The wall shows pending orders for each slot but does not answer: "of these pending orders, how many are at risk of missing their cutoff?" The priority pick queue below already computes `atRisk` (orders with < 2h to cutoff, `Picking.tsx` line 17). That count is surfaced in the "N at risk - review" button but it is not disaggregated by slot. An operator looking at the live slot column cannot tell whether the 32 pending orders are all comfortable or whether 8 of them are in breach territory. The slot column should show an at-risk count (e.g., a small amber badge on the live slot column showing "8 at risk") drawn from the same `hoursToCutoff` logic already in `Picking.tsx`.

**2. An action from a bad slot (P1).** When a slot's cancel rate is elevated and flagged, the operator needs one tap to do something about it: filter the pick queue to that slot's orders, or surface the phantom-stock diagnostic. Currently the elevated-rate column is purely informational. A minimum viable action: clicking the elevated slot column filters the pick queue below to show only that slot's orders sorted by urgency. The `CutoffWall` and `Picking` components are already co-located in `Picking.tsx` -- this is a low-effort connection.

**3. Processed vs. dispatched distinction (P2).** `processed` in the model means `ordersIn - cancelled` (done slots) or a progress estimate (live slot). It conflates "processed" with "dispatched to courier." In a real fulfilment context, an order can be picked and packed but not yet handed over to the logistics partner. The wall does not distinguish pick-complete from handover-complete. For the demo this is fine, but the label "Processed" on the summary strip is slightly misleading -- it reads as "done" when it means "picked/packed." The label "Picked/packed" would be more accurate and would avoid a future misread when the state machine is more granular.

---

## Where the feature over-reaches

The footer text in `CutoffWall.tsx` (line 43) reads: "Per-slot cancel rate is a leading promise-integrity signal - the 12:00-14:00 slot is elevated (phantom stock)." This is a mechanism assertion baked into static display copy. It asserts causation (phantom stock) without showing the underlying evidence (the phantom gap on that slot's SKUs). For a portfolio demo this is acceptable -- it correctly communicates the product's intent. But if this were a real production surface, this assertion would need to be generated by the system from the Reliable ATP data, not hardcoded. The copy over-reaches relative to what the data layer actually supports in the current demo build.

---

## Where the feature under-reaches

The `elevated` flag in `cutoffSlots.ts` (line 65) is hardcoded to `d.cr >= 0.07` -- a static threshold on the seeded cancel rate. There is no configurable threshold, no connection to the Policy Engine, and no seller-tier awareness. A Silver seller operating at 7% cancel rate in a particular category may be within normal range; a Platinum seller at 4% may be anomalous. The flag is correct for the demo but it is not connected to the Configurable, not hard-coded doctrine principle (SPEC §2). This is a v2 concern, not a P0, but it is worth noting for when the Policy Engine is wired to this surface.

---

## Summary assessment

The Cutoff Wall serves the operator's stated job correctly: slot-wise throughput + cancellation rate in one view, live slot highlighted, next-cutoff countdown. The promise-integrity thesis connection is genuine and conceptually correct. The gap is that the wall stops at Sense -- it does not complete the loop into Decide. An elevated cancel-rate slot should surface a Fulfilment agent decision; the pick queue below should be filterable by slot; the breach-risk count should be visible on the live column. These are gaps of incompleteness, not of wrongness. The feature direction is right.

---

### PM verdict: CONDITIONAL PASS

The Cutoff Wall is correctly positioned, correctly framed as a promise-integrity signal, and serves the operator job at a glance for throughput. Two gaps must close before this surface is considered complete: (1) the elevated-slot signal needs to generate a Fulfilment agent decision card (the wall currently stops at Sense, violating the doctrine loop); (2) the live-slot column needs a breach-risk count drawn from the `hoursToCutoff` data already computed in `Picking.tsx`. Both are low-effort given the existing machinery.

---

## P0/P1 contributions

**P0 -- none.** The wall is informational and does not trigger auto-execution; no action path can be taken wrongly. No promise-integrity violation.

**P1-1 -- Elevated slot must generate a Fulfilment agent Decision.**
The wall identifies a 9% cancel rate on the 12:00-14:00 slot and attributes it to phantom stock (footer text). This signal should route through the agent crew as a Decision card (Fulfilment agent, confidence band: review tier), not sit as static display copy. The doctrine loop is Sense -> Evaluate -> Decide; the wall currently only Senses. The Decision card on the Terminal is the mechanism that connects the wall to the operator's approval workflow. Without it, the slot-level signal exists but the system takes no position on it -- an operator has to self-diagnose and self-direct.

**P1-2 -- Live slot column: add breach-risk count from existing `atRisk` logic.**
`Picking.tsx` already computes `atRisk` (orders < 2h to cutoff, line 17) and surfaces it in the "N at risk - review" button (line 37). That count should also appear as an inline badge on the live `SlotColumn` in `CutoffWall.tsx` -- the operator needs to know at a glance whether the pending orders in the live slot are comfortable or critical. The data is already computed; this is a rendering connection, not a new calculation.

**P1-3 -- Slot column click should filter the pick queue.**
When an operator sees an elevated or behind-target slot column, the natural next action is "show me those orders." The `CutoffWall` and the priority pick queue are co-located in `Picking.tsx`. Clicking a slot column should apply a slot filter to the pick queue below. No new data layer needed -- the slot windows are already on each order via `cutoffSlots.ts`.

**P2-1 -- Elevated threshold should be wired to Policy Engine config.**
The `elevated` flag is currently a hardcoded `>= 7%` threshold in `cutoffSlots.ts`. This should be a configurable Policy Engine threshold, seller-tier-aware, so a Platinum seller and a Bronze seller are evaluated against different baselines. Not a P1 -- the demo holds without it -- but it violates the Configurable, not hard-coded doctrine and should be addressed before this surface is used to drive any real seller communication.
