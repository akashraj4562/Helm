# Gate-2 Review - Helm v2 Delta

**Reviewers:** product-manager - ai-engineer - tech-lead - uiux-designer - data-analyst - business-consultant - supply-chain-specialist
**Review date:** 2026-06-23
**Scope:** the v2 DELTA only (`docs/SPEC-V2-DELTA.md`); v1 (built, green) not re-reviewed.
**Status going in:** v2 spec in review. **Coming out:** CONDITIONAL APPROVAL -> APPROVED TO BUILD once P0s are folded in (`docs/BUILD-PLAN-V2.md`). Per-reviewer sections in `docs/reviews/v2-sections/`.

## 1. Headline

The v2 thesis is **right and load-bearing**: "**First-Mile Promise Integrity**" - make the cost of a broken promise visible in Rs, at the order level, before the decision, so a seller never bets a customer order on stock the platform cannot reliably deliver. It maps directly to Akash's Flipkart First-Mile edge, and it is a genuine, validated gap (oversell -> cancellation -> account-health damage). The build is feasible on the existing architecture (Tech Lead: GREEN). The review found one real v1 bug, a set of contracts to lock, and that the §12 growth layer needs scope surgery.

## 2. Consolidated verdict

| Reviewer | Verdict | Top 2 |
|---|---|---|
| PM | CONDITIONAL PASS | IPOR denominator undefined; §12 over-reaches -> depth-tier + sustenance-before-growth gate |
| AI Engineer | CONDITIONAL PASS | one-way-door routing bug; cancel true-cost must extend the one engine |
| Tech Lead | GREEN | `reliableAtp.ts` is the v2 spine - build+test first; do not perturb the 312 invariant |
| UX | CONDITIONAL PASS | lock `<ReliabilityBar>` (the only new primitive); absorb tenant into View-as |
| Data | CONDITIONAL PASS | `feed_age_risk` undefined; log `reliable_atp_at_confirm`; pin IPOR + SHI weights |
| Business | CONDITIONAL PASS | demonstrate 0%-commission monetization rows; coefficients are illustrative not ML |
| Supply Chain | CONDITIONAL PASS | add the hub-scan; flyer must carry MEASURED dims, not catalog |

## 3. P0 findings (resolve before v2 scaffolding) - all resolved in `BUILD-PLAN-V2.md`

- **P0-1 Reliable ATP engine first.** Build `src/lib/reliableAtp.ts` as a pure, integer, clamp-at-zero engine with the phantom identity `phantom = raw - reliable`, tested (tie-out, clamp, downgraded source, fresh feed), before any surface reads stock. Define `feed_age_risk(source)` and `fulfilment_rate(source)` as named illustrative configurable defaults (not ML). (Tech, AI, Data, Business.) -> S2
- **P0-2 One-way-door routing fix (v1 bug).** `routeTier()` lets `reversible=false` fall through to ONE_TAP at >=0.90. One-way doors must route to REVIEW/ESCALATE regardless of confidence. Add the reversibility branch FIRST in `routeTier()`; add `Decision.reversibility`. (AI, Tech.) -> S3
- **P0-3 Cancellation true-cost in the one engine.** Extend `computeLandedMargin()` via a `CancelScenario` input (lost contribution + CS + apology + LTV erosion); never re-derive. Seed LTV constants. (AI, Data.) -> S4
- **P0-4 IPOR pinned + `reliable_atp_at_confirm`.** Define IPOR numerator/denominator + 28d window + acceptance-rate counter; seed by counting real events (not a round number); write as a tested invariant. Log `reliable_atp_at_confirm` on every confirmed order (cannot reconstruct retroactively). (PM, Data.) -> S5
- **P0-5 First-Mile chain corrected.** Add a `HUB_SCAN` event (between HANDED_OVER and OUT_FOR_DELIVERY) with `hubWeight`; weight-dispute triggers on `|hubWeight - flyer measured weight| > threshold`. The flyer carries the **measured** L/B/H + weight from the pack station, not catalog dims. Integrity verdict is a timestamped event-log, not a single flag. (Supply Chain.) -> S6
- **P0-6 Readiness gate two-phase.** Soft-reserve at opt-in (subtract Scarcity_reserve from Reliable ATP across channels); hard-lock at T-24h. Not at sale-start. (Supply Chain.) -> S8
- **P0-7 Seed invariants + isolation.** Add phantom (`raw - reliable`) and IPOR-in-range invariants to `validate.ts`. v2 decisions belong to a new seller (`s4`, 1P) or sit outside the 24h today window - never perturb s1's `312 = 287/19/6`. (Tech, Data.) -> S13
- **P0-8 UX primitives.** Lock `<ReliabilityBar>` (reliable green / phantom red stacked bar + drift arrow) before any v2 module; integrity verdict as a drawer section + fraud-route footer; absorb 1P/3P badge + tenant into the existing View-as dropdown (no new top-bar trigger); reversibility = a lock marker on one-way doors only. (UX.) -> S10
- **P0-9 0%-commission demonstrated.** The MaaS tenant Console seed must show explicit monetization rows (ads + tool/KAM fees + logistics margin) with commission = Rs 0. (Business.) -> S9
- **P0-10 §12 scope gate.** Confirm before V2-E: A (Selection) strong + F (P&L/SHI/Segmentation) strong + B (Playground as a sharpened Simulate) + C (Re-engagement) minimal + D (Provenance) stub + E (M13 sharpen). IA: Provenance -> M6; SHI + Segmentation -> Console; Seller P&L -> Growth. (PM, Business, UX.) -> S11

## 4. P1 findings (resolve before the relevant v2 chunk)

SHI component weights + distribution display (Data) · self-correcting reliability thresholds (Data) · `P(cancel)` in allocation and `fulfilment_rate` in ATP read the SAME source-reliability register (Supply Chain, AI) · Seller P&L period definition (Data) · phantom drift flag threshold (Data) · Playground mobile degradation spec (UX) · Selection saturation reuses `<ReliabilityBar>` (UX) · ROBD/integrity as event-log for SPF auto-assembly (Supply Chain) · 1P/3P as inline badge, MaaS = one seeded tenant + Console view only (PM, UX) · D = visual shell labelled "production direction", RFID/blockchain not defended as built (Business).

## 5. Recommended status

**CONDITIONAL APPROVAL -> APPROVED TO BUILD.** The 10 P0 clusters are resolved in `docs/BUILD-PLAN-V2.md`. Build in order V2-A (Promise-Integrity Core, the spine) -> V2-B (First-Mile Integrity) -> V2-C (1P/3P/MaaS) -> V2-D (Ads refinements) -> V2-E (Growth layer, gated on A-D green + hero v2-1 verified). The one v1 bug (one-way-door routing) is fixed first, in V2-A, with a test.

**v2 hero flows:** v2-1 phantom-stock block at allocation (mandatory, first); v2-2 integrity verdict -> auto-clean-ROBD / fraud-route; v2-3 IPOR + Promise-Fallout + preventability -> approve a policy tightening; v2-4 (MaaS) IPOR per tenant -> per-tenant policy.
