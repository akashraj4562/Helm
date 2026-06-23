# Review - Cutoff Wall (retroactive)

**Reviewers:** product-manager - supply-chain-specialist - data-analyst - uiux-designer
**Date:** 2026-06-23
**Why:** the Cutoff Wall (M7) was built on owner request mid-build and skipped the Gate-2 panel. This is the retroactive focused review. Sections in `docs/reviews/cutoff-wall-sections/`.

## Verdict: CONDITIONAL PASS (all four) - no P0s

It is a read-only visibility surface, so no finding can trigger a wrong action. The wall delivers the asked-for at-a-glance slot throughput + buyer-cancel rate. Findings are improvements, three of which were applied immediately.

## Applied now

- **UX P1 (glanceability, top finding):** replaced the tri-color stacked bar (which hid the elevated slot in a tiny red sliver) with a **single-color load bar + a per-slot health dot** (green <=4% / amber 4-7% / red >7% buyer-cancel). The problem slot now pops preattentively; the prose footnote is removed.
- **Data P1-2:** upcoming slots no longer show pre-processed orders (`processed = 0`), so the today "Processed" total is honest (no ~5% inflation) and reconciles.
- **PM P1-1 (most important):** the wall now completes Sense -> Decide - an elevated slot routes a **Fulfilment decision** ("Investigate elevated buyer-cancellations ... phantom stock suspected") into the review drawer, instead of only a caption. Ties the per-slot cancel signal to the promise-integrity thesis.
- **Supply-Chain framing:** the wall is reframed as "orders due to dispatch by each cutoff" (dispatch-due, the actionable set), and the live chip shows "N to clear" before the countdown.

## Deferred (noted as production-direction; acceptable for a seeded portfolio demo)

- **Supply-Chain P1-1:** bucket by true dispatch-due SLA rather than synthetic per-slot counts (the wall is illustrative/seeded, not derived from the order corpus).
- **Supply-Chain P1-3/4/5:** carrier-side signals (manifest locked, pickup window, packed-vs-handed-to-carrier split).
- **Data P1-3:** derive slot counts from the seeded M6 orders so the two surfaces reconcile exactly.
- **PM P1-2/3:** per-slot breach-risk count on the live column; slot click filters the priority pick queue below.

These are real and correct, but they are production-grade depth on a self-contained demo widget; the applied fixes close the glanceability, honesty, and Sense->Decide gaps that mattered most.
