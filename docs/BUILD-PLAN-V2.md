# Helm v2 - Build Plan (P0 resolutions + sequence)

> Resolves every P0 in `docs/reviews/REVIEW-HELM-002.md`. Read with `docs/SPEC-HELM.md` (v2) + `docs/SPEC-V2-DELTA.md`. Builds on the green v1. Money in paise; ATP in integer units; ASCII hyphens; IST. Keep `npm test` + typecheck green throughout; never perturb s1's `312 = 287/19/6`.

## S1. v2 thesis + heroes + NSM coexistence
- **Thesis:** First-Mile Promise Integrity - make the Rs cost of a broken promise visible at order level, before the decision.
- **Two NSMs coexist:** landed-margin per Rs GMV (value) stays the owner north-star; **IPOR** (promise integrity) is the new headline on Today/Growth/Console. They are complementary - margin says "is it worth it", IPOR says "can we keep the promise".
- **v2 heroes:** v2-1 phantom-block at allocation (first); v2-2 integrity verdict -> auto-clean-ROBD / fraud-route; v2-3 IPOR+Promise-Fallout+preventability -> approve a policy tightening; v2-4 MaaS IPOR-per-tenant -> per-tenant policy.

## S2. Reliable ATP engine (P0-1) - the v2 spine, build + test FIRST
`src/lib/reliableAtp.ts`, pure, integer units, clamp-at-zero (like landedMargin was the v1 spine):
```ts
type SourceInput = { source: string; rawAtp: number; qcHold: number; damagedBlocked: number; reserved: number; scarcityReserve: number; feedAgeRisk: Provenance; fulfilmentRate: Provenance };
type AtpLine = { label: string; units: number; provenance: Provenance };
type ReliableAtp = { source: string; rawAtp: number; reliableAtp: number; phantom: number; lines: AtpLine[]; projectedInputs: Provenance[]; driftRisk: number };
computeReliableAtp(i: SourceInput): ReliableAtp
// reliable = max(0, raw - qcHold - damagedBlocked - reserved - round(raw*feedAgeRisk) - round(raw*(1-fulfilmentRate)) - scarcityReserve)
// phantom = raw - reliable
```
- `feed_age_risk(source)` and `fulfilment_rate(source)` are **named illustrative configurable defaults** in `src/lib/sourceRegistry.ts` (NOT ML): e.g. own-WH feedAgeRisk 0.00 / fulfilment 0.99; FBF 0.02 / 0.97; 3PL-A 0.08 / 0.92; stale-channel 0.18 / 0.85. Both `feedAgeRisk` and `fulfilmentRate` and the allocation `P(cancel)` read this **one source-reliability register** so penalties co-move (P1).
- `feedAgeRisk` and `fulfilmentRate` enter as `basis:'projected'` Provenance and flow to `deriveConfidence()` via `projectedInputs[]` (AI: never hard-code as measured). 
- **phantom = raw - reliable** is the v2 equivalent of the settlement tie-out; M5 + Terminal call the same function. Drift = phantom growth when returns inflow outruns QC throughput. Tests: tie-out, clamp-at-zero, downgraded source, fresh feed.

## S3. One-way-door routing fix (P0-2) - v1 bug, fix first with a test
- Add `Decision.reversibility: 'reversible' | 'one_way'`. One-way doors: excluding stock from ATP, payout-penalty policy, store offline / holiday, bulk SKU deactivation.
- In `routeTier()`, FIRST branch: `if (reversibility === 'one_way' || !opt.reversible) return opt.confidence >= GATES.REVIEW ? 'REVIEW' : 'ESCALATE';` (before the AUTO check). A one-way door never AUTO/ONE_TAP regardless of confidence. Add a test.

## S4. Cancellation true-cost (P0-3) - extend the one engine
- `computeLandedMargin(input, cancel?: CancelScenario)` where `CancelScenario` adds lines: lost contribution + CS handling + apology credit + **LTV erosion** (`P(churn|buyerType) x LTV(buyerType)`), all `projected`. Never re-derive elsewhere.
- Seed constants (`src/lib/ltv.ts`, illustrative): LTV_first_time Rs 1,800; LTV_repeat Rs 6,400; P(churn|first_time) 0.34; P(churn|repeat) 0.08; CS_handling Rs 60; apology Rs 100. A kept promise nets above a booked-then-cancelled order by this delta.

## S5. IPOR + Promise-Fallout (P0-4)
- **IPOR** = numerator (dispatched on-time + correct SKU/qty + no seller-initiated cancel + no wrong-item/empty-box return) / denominator (**accepted** = readiness-gate-passed + buyer-confirmed; excludes marketplace-initiated cancels). Window: rolling 28d on `confirmedAt`. Seed by **counting real seed events** (e.g. 235/247 = 95.1%), asserted by `validateSeedConsistency`. Counter-metric: **acceptance rate** (guards against under-accepting to game IPOR).
- `Order.reliableAtpAtConfirm: number` logged at confirm (cannot reconstruct retroactively) - feeds preventability + attribution.
- **Promise-Fallout lens (M12):** each cancellation/return attributed to a **mechanism** (`phantom_stock | qc_blocked | source_oos | oversell | stale_feed | promise_date_miss`), ranked by financial + trust impact, with first-time-buyer churn exposure and a **preventability flag** = "would Reliable ATP at confirm have blocked this?" (true when `reliableAtpAtConfirm < qty`). Drives shadow-mode validation.

## S6. First-Mile integrity chain (P0-5) - corrected
Order lifecycle gains `HUB_SCAN` between `HANDED_OVER` and `OUT_FOR_DELIVERY`. Chain:
`Pack+verify (M7 measure L/B/H+wt) -> Flyer printed with MEASURED dims (M6) -> Pickup-scan (M6) -> HUB_SCAN (hubWeight) -> Last-mile -> ROBD (M9) -> QC (M9) -> fused Integrity Verdict (M10)`.
- **Serialized flyer** binds order<->package<->pickup<->return; carries the **measured** L/B/H + weight from the pack station (NOT catalog) - the single most important field (pre-empts the weight dispute it exists to stop).
- Weight-dispute -> Finance triggers when `|hubWeight - flyerMeasuredWeight| > threshold`.
- **Integrity verdict** = a timestamped **event log** `{ at, stage, signal, result }[]` (serial scans + packing-video result + ROBD result + L/B/H check) + a derived `clean|flagged|fraud` - feeds SPF auto-assembly.

## S7. Promise-reliability allocation (hero v2-1)
Fulfilment agent ranks sources by **Expected_cost = shipping + P(cancel of source) x trueCancelCost + splitCost** (cheapest freight loses if it risks a broken promise). `P(cancel)` from the source-reliability register (S2). Rules: scarcity race = **allocate 1, reserve 1, never accept-then-cancel**; source-confirm timeout = cascade to next source after SLA (never park in limbo); **split only if the promise holds on every shipment**. The decision routes to review with the per-source ATP, expected-cost table, and the phantom that triggered it.

## S8. Readiness gate two-phase (P0-6)
M8/M14: **soft-reserve at opt-in** (subtract `scarcityReserve` from Reliable ATP across all channels; block stale-feed sources from flash ATP); **hard-lock at T-24h** (pin a counted campaign pool). Not at sale-start.

## S9. 1P/3P/MaaS scope (P0-9)
- `Seller.sellerType: '1P' | '3P'`; `Seller.tenantId`. Seed `s4` as a **1P** seller; one **MaaS tenant** ("QuickBazaar", white-label) with commission = Rs 0.
- Console gains tenant management + per-tenant policy + IPOR per tenant + **monetization rows** (ads revenue + tool/KAM fees + logistics margin, commission Rs 0) - 0%-commission demonstrated, not stated.
- Tenant-aware: policies/gates can differ per tenant off the one engine. Tenant-aware is config, not new engines.

## S10. UX primitives (P0-8)
- `<ReliabilityBar>` (shared, build first): horizontal stacked bar - `--auto` (reliable) + `--escalate` (phantom); drift = `--review` arrow only when growing; tap -> EvidenceDrawer "Phantom breakdown" (6 lines, [M]/[P]). Reused on M5, Terminal rail (2 new KPI rows: phantom %, IPOR), Playground, Selection saturation.
- Integrity verdict = drawer Section 2a (event-log timeline) + footer `mode:'integrity-fraud'` (`repeat(2,1fr)`: Deny / Escalate-to-fraud).
- Reversibility: a 16px lock marker (`--review`) on one-way-door decisions only (card face + drawer header); routing chip gains a `ONE-WAY DOOR` variant for high-confidence items held from auto-execute. Mark doubt, not everything.
- 1P/3P = inline badge in the View-as dropdown seller rows; tenant = a new section in the same dropdown (only for MaaS sessions). No new top-bar trigger.

## S11. §12 scope (P0-10) - depth-tiered
- **A Selection & Assortment (strong)** + a **Selection Agent**: market size/trendline, selection-saturation (reuse `<ReliabilityBar>`), demand/keywords/brands/ASP, whitespace, one-click create -> Studio. A whitespace recommendation routes a listing-create decision.
- **F (strong):** **Seller P&L** (Owner/Growth) rolling from the landed-margin engine (revenue, variable cost, contribution, fixed, EBIT, PAT, per-order unit econ, reconciles to the same orders); **SHI** + **Segmentation** -> **Console** (platform-operator metrics).
- **B Playground:** a sharpened Simulate extension - pick goal, build a cohort, mix recommendations, combined impact (three-panel desktop: Goal+Levers / Impact canvas / Goal tracker; mobile = 4-step wizard).
- **C Re-engagement (minimal):** Console drop-off-hotspot + one pre-staged stalled-task resume. Defer cross-device/off-platform/nudges.
- **D Provenance (stub):** in **M6 order detail** - an append-only provenance record + one warranty auto-trigger + an "Absolute Quality" score on a seller. RFID/blockchain = labelled "production direction", not defended as built.
- **E:** sharpen M13 only (diagnosis taxonomy listing-vs-campaign + campaign-health scale + social proof).
- **Gate:** V2-E does not scaffold until V2-A..D are green and hero v2-1 is verified end-to-end (sustenance before growth).

## S12. SHI definition (P1)
0-100, weighted blend normalized to [0,100] each: Order-Fulfilment 25% / Return-Rate(inverted) 20% / sNPS(rescaled) 20% / Platform-Engagement 10% / Seller-Retention 10% / Revenue-Growth(clamped) 15%. Console shows a 5-bucket histogram + P10/P50/P90 + cohort breakdown + at-risk count (SHI < 40) - distribution, not just the average.

## S13. Seed extensions + invariants (P0-7)
- Extend `seed/generate.ts`: `s4` (1P) + MaaS tenant; per-source inventory inputs (raw/QC/damaged/reserved/scarcity + register) so phantom is real on several SKUs (one per mechanism); a source auto-downgraded over a rolling window; serialized flyers + scan history incl. a HUB_SCAN weight delta; a flagged packing video; an L/B/H mismatch at pick; an ROBD fraud catch; a readiness-gate block; IPOR event counts; a Promise-Fallout set; a shadow policy with a preventability flag.
- Extend `validate.ts`: `phantom === raw - reliable` for every seeded source; `0 <= IPOR <= 1` and IPOR ties to counted events; **s1 Today stays 312 = 287/19/6** (v2 decisions are s4/tenant or outside the 24h window).

## S14. Build sequence (run + verify + status each)
1. **V2-A Promise-Integrity Core (spine):** reliableAtp.ts + sourceRegistry + tests; one-way-door fix + Decision.reversibility + test; cancel true-cost + ltv.ts; reliableAtpAtConfirm + IPOR + acceptance-rate + Promise-Fallout (M12) + tested invariant; `<ReliabilityBar>`; phantom on M5 + Terminal; seed s4 + invariants. Gate: phantom-block decision (hero v2-1 skeleton) flows end-to-end.
2. **V2-B First-Mile Integrity:** HUB_SCAN + serialized flyer (measured dims) + scans + weight-dispute trigger; L/B/H at pick + unified pickup tasklist (M7); packing-video verdict + ROBD (M9) + integrity-verdict event-log (M10) + auto-clean-ROBD (hero v2-2); promise-reliability allocation (hero v2-1 full); readiness gate two-phase (M8/M14); 3PL/E2E-offload.
3. **V2-C 1P/3P/MaaS:** sellerType + tenant; View-as tenant section; Console tenant mgmt + per-tenant policy + IPOR-per-tenant + monetization rows (hero v2-4); tenant-aware gates.
4. **V2-D Ads refinements (M13):** diagnosis taxonomy + campaign-health scale + social proof.
5. **V2-E Growth & Seller-Success (gated):** A Selection + Selection Agent; F Seller P&L (Growth) + SHI + Segmentation (Console); B Playground; C Re-engagement (minimal); D Provenance stub (M6). 
After each: run, verify, keep tests+typecheck green, smoke-test routes, commit, one-paragraph status.
