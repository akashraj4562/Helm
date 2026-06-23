# Helm - Doctrine, Loop, Crew & Rules (one page)

## Doctrine (holds on every surface; enforced in one shared router/policy layer)

1. **Review-first, never resolve-first.** The primary CTA is Review -> a right-hand evidence drawer where Approve / Deny / Override happen. Nothing acts until a human acts. Auto-executed items become a read-only View record.
2. **Landed-margin on every call.** Every recommendation carries its total cost impact in Rs after fees, shipping, returns risk, ads and working-capital cost. Each input tagged measured / projected / derived - never fake precision.
3. **Deterministic numbers, never ranges; confidence as %.** Thresholds are single boundaries shown as percentages.
4. **Confidence-gated routing.** auto-execute >= 97% - 1-tap >= 90% - review >= 75% - escalate < 75%. Person-impacting, cross-authority, policy-violating, or above-cap moves never auto-act.
5. **The ledger.** Every decision records predicted-vs-actual (target precision >= 85%), so a number on the owner's P&L holds.
6. **Configurable, not hard-coded.** Policies and custom workflows are configuration; promote-to-shadow runs a new policy silently before it goes live.
7. **No in-product self-touting.** The UI states facts and does the work.

## The loop

**Sense** (events) -> **Evaluate** (the owning agent scores options against the landed-margin engine and the seller's policies, with a confidence %) -> **Decide** (one router auto-executes / offers 1-tap / queues for review / escalates) -> **Execute** (approved calls write back) -> **Learn** (the ledger captures predicted-vs-actual and feeds thresholds).

## The agent crew (11)

Listing - Pricing - Inventory/Replenishment - Fulfilment - Returns & Claims - Reconciliation/Finance - Logistics/NDR-RTO - Growth/Ads - Account Health - Compliance - Voice-of-Customer. Each owns a decision domain and a write-back target; all are governed identically by the one router + policy layer.

## Shared intelligence (services every agent calls)

Landed-Margin / Total-Cost engine (the spine, paise-precise) - Vision (dims-from-photo + beautification) - Forecasting & elasticity - the Ledger - Memory (overrides teach) - Policy Engine + Workflow Composer (promote-to-shadow).

## Business rules (implemented as mechanisms)

- **Order lifecycle** is a guarded state machine; illegal transitions are never offered. Side effects: confirm reserves stock; pack produces invoice + label and prompts the VMS packing video; hand-over hard-decrements stock and records the courier-scan weight and AWB; delivery makes the order payout-eligible; a resalable return restocks and reverses the payout.
- **Payouts reconcile** to the paisa: the per-order breakdown is gross - marketplace fees (commission, collection, fixed, shipping, GST on fees, TCS, TDS) = net, from the same engine as the drawer and the P&L.
- **Account health gates real things** - event eligibility, payout holds and visibility key off the health status, and the breach is predicted ~48h out.
- **Cutoffs and SLAs are time-driven** - cutoffs, holiday / operating-day overrides and delivery-speed opt-ins all change the dispatch-by deadline and the buyer promise.

## Build discipline (depth-tiering)

All 31 modules are navigable and richly seeded (nothing is a dead stub). Seven hero flows run the full agent loop end to end; the rest are full evidence surfaces with real flows at a lighter depth. The intelligence is seeded-as-real for this build; the doctrine is enforced once in the shared router/policy layer, not re-implemented per module.
