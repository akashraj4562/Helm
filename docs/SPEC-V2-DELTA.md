# Helm v2 — Gap Analysis (what's covered vs what's new)

> Diff of the v2 complete spec (`docs/SPEC-HELM.md`) against the shipped v1 build (31 modules + 10 AI surfaces + 7 hero flows, all green). Legend: **COVERED** (built) · **PARTIAL** (built, needs extension) · **NEW** (not built).

## Already COVERED by v1 (no work)

Execution-layer framing · the loop · the 11-agent crew · the **landed-margin engine** (paise, single source) · router + guardrails + confidence gates · the ledger · order state machine · seed + `validateSeedConsistency` · Decision Terminal rail · persona "View as" + RBAC switchers · EvidenceDrawer + GroupedList · all 31 module surfaces · 10 AI surfaces · the 7 hero flows · Studio (dims-from-photo, beautification) · Simulate (sale-event war room) · Cash (working-capital) · Policy Engine (promote-to-shadow) · Console (KAM/Platform + Signal) · Architecture · README + DOCTRINE.

## The v2 DELTA (what to review + build)

| # | New concept | Status | Where it lives | Threads through |
|---|---|---|---|---|
| 1 | **Inventory Truth engine — Reliable ATP** (formula, phantom = raw-reliable, drift) | NEW | a 2nd shared engine `src/lib/reliableAtp.ts` | M5, Decision Terminal, every promise/allocation |
| 2 | **Promise integrity doctrine**: read ATP not raw; **cancellation priced at LTV-loaded true cost** | NEW | extend landed-margin engine | doctrine, allocation, M12 |
| 3 | **Reversible vs one-way doors**: reversibility tag on every Decision; one-way doors always -> human | NEW | `Decision.reversibility`, routeDecision | drawer, guardrails |
| 4 | **Self-correcting source reliability** (auto-downgrade/restore over rolling window) | NEW | reliableAtp + Learn | M5/M21, allocation |
| 5 | **IPOR** (Inventory Perfect-Order Rate) NSM + **Customer-Promise-Fallout lens** (mechanism attribution, churn exposure, preventability flag) | NEW | M12 | Today, Growth, Console |
| 6 | **First-Mile integrity**: serialized/barcoded flyer (M6 pack) + scan events; **L/B/H verification at pick** (M7); **packing-video analysis verdict** (Vision) | NEW | M6, M7, M10 | order lifecycle |
| 7 | **ROBD** (Return Open Box Delivery) + the fused **integrity verdict** (serial + video + ROBD + L/B/H) -> auto-process clean ROBD | NEW | M9, M10 | Returns/Claims |
| 8 | **Promise-reliability allocation** (Expected_cost = shipping + P(cancel) x true_cancel_cost + split; scarcity race; source-confirm timeout; split-only-if-promise-holds) | NEW | Fulfilment agent, M6/M8 | allocation engine |
| 9 | **Unified cross-channel/entity pickup tasklist** (one run, one handover) + SDD/NDD priority tags | NEW | M7 | Fulfilment |
| 10 | **Sale/surge readiness gate** (verify + lock sellable stock before SDD/NDD/sale) | NEW | M8, M14 | promise integrity |
| 11 | **3PL selection / E2E 3PL offload** | NEW | M1 fulfilment model, Logistics agent, M23 | onboarding, logistics |
| 12 | **1P / 3P seller type** + **MaaS tenants** (tenant mgmt, branding, per-tenant policy, tenant-aware gates, IPOR per tenant) + **0%-commission monetization model** | NEW | M1, M20, Console, persona switcher, seed | scope-wide |
| 13 | **Ads Optimization program** + diagnosis taxonomy (listing-vs-campaign) + campaign-health scale + social proof | PARTIAL | M13 | growth |
| 14 | **Preventability flag** on promote-to-shadow | NEW | Policy Engine | M12, shadow |
| — | **§12 Growth & Seller-Success layer** (entire new wave) | NEW | new surfaces | see below |

### §12 layer (the "growth on top of sustenance" wave)

| § | New surface/agent | Status |
|---|---|---|
| A | **Selection & Assortment Opportunity** + Selection Agent (whitespace -> one-click create) | NEW |
| B | **Seller Playground** (recommendation-mixing sim, goal-seek, combined impact) | NEW |
| C | **Seller Re-engagement** (cross-workflow drop-off + cross-device resume; agent completes stalled tasks) | NEW |
| D | **Trust & Quality Provenance** (provenance record, warranty automation, Absolute-Quality metric; RFID/blockchain flagged as prod) | NEW |
| E | Ads-optimizer refinements | NEW (sharpen) |
| F | **Segmentation + Seller Happiness Index (SHI) + Seller P&L** | NEW |

## Proposed v2 build chunks (after review)

- **V2-A — Promise-Integrity Core:** Reliable ATP engine + phantom/drift; reversibility tag + one-way-door routing; cancellation true-cost in landed-margin; self-correcting source reliability; IPOR + Promise-Fallout (M12); phantom on M5 + Terminal.
- **V2-B — First-Mile Integrity & Fulfilment intelligence:** serialized flyer (M6) + scans; L/B/H at pick + unified pickup tasklist (M7); packing-video verdict + ROBD (M9) + integrity verdict (M10) + auto-clean-ROBD; promise-reliability allocation; readiness gate (M8/M14); 3PL/E2E-offload.
- **V2-C — 1P/3P/MaaS scope:** seller type + tenants + tenant-aware policy/gates + Console tenant mgmt + 0%-commission config; persona switch across tenants.
- **V2-D — Ads program refinements** (M13).
- **V2-E — Growth & Seller-Success layer** (§12 A-F).

These are what go to Product Staff review (Gate-2), then build in this order.
