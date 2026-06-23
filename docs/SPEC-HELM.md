# Helm — AI-Native Seller Portal · Build Spec (v2, complete)

> **Provenance:** Owner-provided complete build spec (Akash Raj), 2026-06-23. This is the single, complete spec; it supersedes the earlier v1 partial spec.
> **Status:** v1 build COMPLETE (31 modules + 10 AI surfaces + 7 hero flows). v2 delta in `docs/SPEC-V2-DELTA.md`; under Product Staff review (Gate-2) before the v2 build.
> **Nature:** Hypothetical portfolio piece. Full runnable app, all surfaces demonstrable on seeded data. Stack: builder's choice (built on Vite + React + TS + Tailwind + Zustand, port 5180).

---

## 1. What to build

Build **one application**: an **AI-native seller portal for a large Indian e-commerce marketplace** (in the mould of Flipkart Seller Hub / Amazon Seller Central), reframed from a system of record into an **execution layer**. Today a seller portal makes the seller the integration layer — they read a dozen dashboards, hold the unit economics in their head, decide, and click. Helm inverts that: it runs the seller's business through one loop — **Sense → Evaluate → Decide → Execute → Learn** — auto-handling the routine, **writing approved decisions back into the marketplace and the seller's own systems**, and bringing a human only the calls that need judgment. The seller becomes the **approver and strategist**; the existing surfaces become **tools the agents operate and evidence shown in review drawers**.

The spine is **not one model** — it is a **governed swarm of specialized agents**, all sharing one economics engine, one inventory-truth engine, one policy engine, and one ledger that proves the impact.

**Operating scope:** the platform serves both **1P** (first-party / inventory-owned) and **3P** (third-party marketplace) sellers, and can be run as **Marketplace-as-a-Service (MaaS)** — operated by another marketplace as a white-label tenant. Reflect the seller **type** and **tenant** throughout; the agent crew, policies, and confidence gates are **tenant- and scope-aware** (a 1P seller, a 3P seller, and a MaaS tenant can run different policy sets off the same engine).

**Hard requirements:**
- **Functional specification only.** Every technical decision is the builder's. Don't ask about the stack; choose sensible defaults and proceed.
- **Build the entire surface and make all of it demonstrable with dummy/seeded data. Nothing is deferred or left as a dead stub** — every module, every piece of plumbing, and every agent capability is reachable and works as a real flow on first run.
- **The intelligence is seeded for this demo, rendered as real flows** (agent recommendations, confidences, simulations, dimension/image inference, packing-video analysis, and write-backs — a published listing, a filed claim with an ID, a settlement with a UTR, an order manifested -> "platform/ERP"). The production direction is an orchestrated agent swarm (LangGraph-style) over real adapters with an event pipeline.
- **Indian marketplace context throughout:** Rs with lakh/crore grouping; GST/HSN/GSTIN; pincode serviceability; Indian names/addresses; IST timestamps; seller tiers (Bronze/Silver/Gold/Platinum). Mask buyer PII.

Work in chunks; after each, run it, verify the relevant flows end-to-end, and give a short status. Follow the Build order (section 10).

---

## 2. Doctrine (holds on every surface)

- **Review-first, never resolve-first.** Primary CTA is Review -> a right-hand evidence drawer where Approve / Deny / Override happen. Nothing acts until a human acts. Auto-executed items become View record.
- **Landed-margin on every call.** Total cost impact in Rs, netting after fees, shipping, returns risk, ads, working-capital cost. Inputs tagged measured vs projected.
- **Promise integrity.** Agents read **Reliable ATP, never raw stock** (section 3), and price a **cancellation/oversell at its LTV-loaded true cost** — so the system weights a kept promise above a booked-then-cancelled order.
- **Deterministic numbers, never ranges; confidence as %.** Thresholds are single boundaries.
- **Confidence-gated routing & execution.** auto >= 97% · 1-tap >= 90% · review >= 75% · escalate < 75%. Person-impacting, cross-authority, policy-violating, or above-cap money moves never auto-act.
- **Reversible vs one-way doors.** Every action/policy is tagged by reversibility. **One-way doors always route to human review regardless of confidence** (excluding stock from ATP, a seller payout-penalty policy, taking the store offline, bulk SKU deactivation). Reversible levers (confidence buffers, "ships in X days", pilot scope) tune freely and auto-execute within the gates.
- **The ledger.** Every decision records predicted-vs-actual at a stated precision (target >= 85%).
- **Configurable, not hard-coded.** Policies and custom workflows as configuration; promote-to-shadow.
- **No in-product self-touting.**

---

## 3. Shared intelligence (services every agent calls)

- **Landed-Margin / Total-Cost engine** — the spine. Computes net Rs from first principles (selling price - commission - collection - fixed - shipping(dim-wt x zone) - GST on fees - TCS/TDS - returns-risk - ads - storage - working-capital cost). A **cancellation/oversell is priced at its LTV-loaded true cost** (lost contribution + CS handling + apology + repeat-rate/LTV erosion), not just lost margin. Rate inputs configurable with illustrative Indian-marketplace defaults. Ties out to the paisa.
- **Inventory Truth engine — Reliable ATP.** A read-layer over every stock source that converts raw stock into **Reliable ATP** before anything is promised, listed, allocated, or auto-actioned. Available-to-promise != physically sellable; phantom stock comes from returns added back before QC, damaged units still counted, stale multi-channel/3PL/FBF feeds, and unreserved campaign stock. Oversell -> cancellation -> account-health damage -> tier/badge loss, SPF exposure, suspension risk.
  > `Reliable_ATP(source, SKU) = Raw_ATP - QC_hold - Damaged_blocked - Reserved - Raw_ATP x feed_age_risk(source) - Raw_ATP x (1 - fulfilment_rate(source)) - Scarcity_reserve`
  Surface the gap (**raw - reliable = phantom**) on inventory and the Decision Terminal, and track its **drift** (phantom grows when returns inflow outruns QC throughput) so it is flagged before the next sale.
- **Vision services** — (a) **dims & weight from photos** -> L*B*H + weight class feeding the cost engine; (b) **beautification + spec-compliance**; (c) **packing-video analysis** at pack/dispatch, linked to the order/serial, verifying the right item/quantity/condition (mismatch -> flag; clean -> auto-attach as claim evidence).
- **Forecasting & elasticity** — demand, price elasticity, return propensity, RTO risk, Buy-Box win probability.
- **The Ledger** — append-only predicted-vs-actual.
- **Memory** — per-seller decision history and preferences.
- **Policy Engine + Workflow Composer** — thresholds, guardrails, custom workflows, promote-to-shadow validated by a **preventability flag** ("would this policy have blocked that failure?").

---

## 4. The decision loop & the agent crew

**Sense -> Evaluate -> Decide -> Execute -> Learn**, where Learn captures predicted-vs-actual AND **fulfilment-source reliability self-corrects** (a source below a confidence threshold over a rolling window is auto-downgraded, auto-restored when it recovers). A single router + policy layer enforces the gates uniformly.

| Agent | Owns | Auto-executes | Routes to review | Writes back to |
|---|---|---|---|---|
| **Listing** | catalog quality, content, dimensions | fill attribute; standardize image; fix title | new listing; reactivate blocked | Catalog |
| **Pricing** | price, Buy-Box, parity | +/-X% within band, above floor | beyond band; floor changes | Pricing |
| **Inventory** | stock, reorder, multi-FC, dead stock, **Reliable-ATP feed** | restock fast-mover within cap | large reorder/FBF inbound; liquidation | Inventory |
| **Fulfilment** | cutoff/SLA, dispatch, **promise-reliability allocation, unified pickup tasklist** | auto-confirm+label+manifest clean order; sequence merged pick run | exception orders; cutoff-at-risk batches; **split decisions** | Orders |
| **Returns & Claims** | return triage, **shipment integrity (serialized flyer + packing video + ROBD + L/B/H)**, SPF | file SPF under cap; **auto-process clean ROBD** | high-Rs/thin claims; fraud | Returns/Claims |
| **Finance** | payouts, fee/weight discrepancies, tax, cash-flow | auto-match settlement; flag short-pay | weight dispute; GST/TCS mismatch | Payouts |
| **Logistics** | failed delivery, RTO risk, **3PL selection** | reattempt NDR w/ corrected address | RTO-prone; **3PL switch** | NDR/RTO, 3PL |
| **Growth** | bids, budgets, keywords, creative, **ads-optimization program** | pause wasteful keyword; small bid nudge | budget shifts; new campaigns | Ads |
| **Account Health** | metric breaches, RCA, **promise-fallout, IPOR** | none (advises) | every corrective plan | (drives others) |
| **Compliance** | category compliance, renewals | queue renewal reminder | violation; restricted-category gate | Policy |
| **Voice-of-Customer** | reviews & Q&A | answer templated Q&A | critical review; defect signal | Reviews -> Catalog |

---

## 5. Personas, the "View as" switcher, and AI surfaces

Two switchers: (1) **Persona view** across Operator / Owner / Platform-Admin, the seeded sellers, and **MaaS tenants**; (2) **RBAC roles** within a seller account.

AI surfaces (build all): **Today** (+ IPOR), **Decisions** (review-first drawer), **Ask** (copilot pill), **Studio**, **Simulate**, **Growth & P&L / Wins / Cash** (+ IPOR), **Policy Engine & Workflow Composer**, **Console** (sellers/tenants incl. MaaS branding & per-tenant policy, agent/integration health, Signal, IPOR per tenant), **Decision Terminal** rail (+ phantom raw-vs-reliable gap), **Architecture**.

---

## 6. The operational surface — all 31 modules

(Built in v1. v2 adds, by module:)
- **M1** 1P vs 3P seller type; **E2E 3PL offload** fulfilment model.
- **M20** **MaaS tenant management** (tenants, branding, per-tenant policies/thresholds, cross-tenant health).
- **M5** feeds the Inventory Truth engine; surfaces **phantom** (raw vs reliable).
- **M6** **serialized/barcoded flyer** in the pack step binding order<->package<->pickup<->return; serial scan events along First Mile.
- **M7** **SDD/NDD priority tags**; a **unified cross-channel/entity pickup tasklist** (one run, one handover); **L/B/H + weight verification at picking** (vs catalog -> mismatch flags a listing defect + pre-empts a weight dispute).
- **M8** the **sale/surge readiness gate** verifies and locks sellable stock before an SDD/NDD promise.
- **M9** **Return Open Box Delivery (ROBD)** — open-box inspection at return with recorded result + media.
- **M10** the agent fuses serial scans + packing-video + ROBD + L/B/H into one **integrity verdict** per shipment/return -> auto-assembled SPF, fraud triage, appeal drafting, defect-signal->catalog loop.
- **M13** managed **Ads Optimization program** (audited spend, ROAS targets, recommended actions through the drawer).
- **M14** the **sale/surge readiness gate** (verify + lock sellable stock; block stale-feed sources from flash ATP; optionally pin a counted campaign pool).
- **M12** a **Customer-Promise-Fallout** lens — each cancellation/return attributed to a mechanism (phantom-stock / QC-blocked / source-OOS / oversell / stale-feed / promise-date-miss), ranked by financial + trust impact, with first-time-buyer churn exposure and a **preventability flag**; NSM **IPOR** (Inventory Perfect-Order Rate) = fulfilled-as-promised / accepted.
- **M31** channel feeds flow into Reliable ATP.

---

## 7. Global behaviours & rules

- Seller status governs the portal. Order lifecycle is a guarded state machine; pack also produces a **serialized flyer**; a resalable **ROBD-clean** return restocks + reverses payout.
- **Reliable ATP everywhere** — every promise, listing, allocation, auto-action reads Reliable ATP, never raw; phantom drift tracked + flagged before the next sale.
- Account health gates real things; **IPOR** is the headline promise-integrity metric.
- Cutoffs/SLAs are time-driven. Payouts reconcile from the landed-margin engine.
- Every decision carries a confidence %, a landed-margin number with provenance, a routing outcome, a **reversibility tag**, and a ledger entry.

---

## 8. Guardrails

- **Auto-execute (>=97%, small/reversible/low-Rs):** Buy-Box tweak; restock within cap; fill attribute; beautify; answer Q&A; NDR reattempt; pause wasteful keyword; SPF under cap; **auto-process clean ROBD**.
- **Route to review (75-97%):** moves beyond band; opt category into sale; large reorders; high-Rs claims; reactivate blocked listing; ad budget shifts; **3PL switch**; critical review; **any split decision**.
- **Never auto-act (one-way doors):** person-impacting; cross-authority; accept dispute resolution; **excluding stock from ATP**; **seller payout-penalty policy**; store offline / holiday; bulk SKU deactivation; floor/policy breach.

---

## 9. Quality bar & seeding

Seed richly incl. 1P + 3P sellers + a MaaS tenant; an E2E-3PL seller; a serialized flyer w/ scan history; a flagged packing video; an L/B/H mismatch at pick; an ROBD fraud catch; a merged two-channel pickup run; a readiness-gate block; phantom from each mechanism; a source auto-downgraded over a rolling window; an IPOR figure; a Promise-Fallout view; a promote-to-shadow policy with a preventability flag. Include README + one-page doctrine summary.

---

## 10. Build order

1. Shell + spine (landed-margin AND Inventory-Truth engines; Decision w/ reversibility). 2. Listing+Studio. 3. Orders/Fulfilment/Picking/SDD-NDD/Disputes (+ promise-reliability allocation, unified pickup, L/B/H at pick, serialized flyers). 4. Pricing/Promotions/Ads (+ readiness gate, Ads Optimization program). 5. Returns/Claims (+ ROBD, packing-video analytics, integrity verdict) + Finance. 6. Inventory/FBF, Health/Compliance (+ breach prediction + Promise-Fallout/preventability + IPOR), Reviews. 7. Onboarding/Platform (1P/3P + MaaS + E2E-3PL), Settings/Users/Support, Brand/BI/Channels/API, Policy, Console+Signal, Architecture. 8. **Growth & seller-success layer (section 12).**

---

## 11. Scope note

Build the entire surface + the inventory-truth/promise-integrity engine + First-Mile integrity + 1P/3P/MaaS scope; nothing dead-stubbed. The doctrine is enforced in one shared router/policy layer; every agent reads Reliable ATP and the landed-margin engine.

---

## 12. Growth & seller-success layer (sustenance first, then growth)

Target: the under-served medium/low-revenue, new/established, moderate/low-engagement sellers who want to grow but lack time/awareness. Supports a **0%-commission / value-added-monetization** tenant model (commission can be zero, monetized via paid tools, ads, account management — config-driven).

- **A. Selection & Assortment Opportunity** (extends M27 BI + Listing): what to **add** — market size/trendline; **selection-saturation** (search volume vs live listings); demand/preferences (top products/keywords/brands/audience/ASP/share); attribute-level trends; adjacent-market/whitespace; external-trend signals; GPT-style summarization; **one-click listing creation**; a **Selection Agent** that recommends + creates listings in low-saturation whitespace.
- **B. Seller Playground** (extends Simulate): pick a goal (profit/revenue), build a listing cohort, **mix multiple recommendations** (price/selection/speed/quality/returns/ads), see combined inter-linked impact over time; goal-seek; dip-alerts; growth-forecaster -> full RoI sim -> virtual-business sandbox. Governed by the landed-margin engine.
- **C. Seller Re-engagement** (new): capture drop-offs across every workflow; **resume from the exact point** (cross-device); off-platform nudges; agent completes/pre-stages stalled tasks; drop-off hotspots -> a curated high-intent list for monetization.
- **D. Trust & Quality Provenance ("Marketplace Guarantee")** (extends serialized-flyer/integrity): RFID option (bulk scan-and-dispatch, customer-facing trust marker); an **immutable provenance record** per order (append-only ledger, no literal blockchain for the demo); **warranty automation** (auto-trigger redelivery/refund on a warranty-period defect); extended returns window w/ abuse protection; an **"Absolute Quality" seller metric**. (Heaviest/most speculative; flag blockchain + RFID hardware as production concerns.)
- **E. Ads-optimizer refinements** (extends M13): a **listing-level vs campaign-level diagnosis taxonomy**; a **campaign-health scale** ("you are here -> reach here") with predictive health; trust-building **social proof**.
- **F. Segmentation + SHI + Seller P&L:** seller **segmentation/cohorting** (Console); the **Seller Happiness Index (SHI)** — a 0-100 weighted blend of Order-Fulfilment Rate, Return Rate, sNPS, Platform-Engagement, Seller-Retention, Revenue-Growth across Cost/Experience/Growth, tracked by distribution not just average; a **Seller P&L / unit-economics view** (Owner) rolling up from the landed-margin engine (revenue, variable cost, contribution margin, fixed cost, EBIT, PAT, per-order unit economics).

*Optional future (build only if asked): live commerce, gamified selling, community group buying, AR storefronts, fuller vernacular UI.*
