# Helm — Product Requirements Document

> **Helm: the AI-Native Commerce Operations Platform.** One application for the Indian e-commerce
> market that runs a seller's / merchant's / brand's business through a single governed loop —
> **Sense → Evaluate → Decide → Execute → Learn** — auto-handling the routine, writing approved
> decisions back into the marketplace and the user's own systems, and bringing a human only the calls
> that need judgment.
>
> **Three pillars, one engine:** **Helm** (the seller/merchant operations layer) · **SCALE** (the Smart
> Courier Allocation Engine) · **AdAnalytics** (Brand Performance Intelligence).
>
> **Nature:** a hypothetical portfolio piece — a full runnable application; all surfaces demonstrable
> on seeded data; nothing deferred or dead-stubbed. **Status:** built and verified (see `CLAUDE.md`).

**Companion docs:** spec `docs/SPEC-HELM.md` · SCALE `docs/SPEC-SCALE.md` + `docs/reviews/REVIEW-SCALE.md`
· AdAnalytics `docs/SPEC-ADANALYTICS.md` + `docs/reviews/REVIEW-ADANALYTICS.md` · doctrine `docs/DOCTRINE.md`.

---

## 1. Vision & the wedge

Today a marketplace seller reads twelve dashboards and reacts. Helm reframes the system of record into
an **execution layer**: the operational modules become the *tools the agents operate* and the *evidence
shown in review drawers*, and an AI decision layer turns reading-twelve-dashboards into
approving-the-few-calls-that-matter. The product **states facts and does the work; it never narrates its
own category** (no in-product self-touting).

**Why it wins:** it closes the two-sided loop — **seller execution (supply)** + **brand intelligence
(demand)** + **retail media (monetization)** — from first-mile ops to CMO budget allocation. The retail-
media revenue engine (AdAnalytics + Ads) makes a **0%-commission / value-added-monetization** tenant
model viable.

**Operating scope:** serve **1P** (inventory-owned), **3P** (marketplace), and **D2C-merchant**
(enablement-layer) sellers, and run as **Marketplace-as-a-Service (MaaS)** — a white-label tenant
operated by another marketplace. Agent crew, policies, confidence gates, and SCALE routing rules are
**tenant- and scope-aware**.

**Indian context throughout:** ₹ with lakh/crore grouping; GST/HSN/GSTIN; pincode serviceability; real
Indian courier names (Delhivery, Ecom Express, Shadowfax, Bluedart, XpressBees — illustrative); IST
timestamps; seller tiers Bronze/Silver/Gold/Platinum; Tier-1/2/3 towns; masked buyer PII ("Rahul S.").

---

## 2. Personas, roles & scope

**Two distinct switching concepts (both implemented):**
1. **Persona view** ("View as", top-right) — switches the *whole product view* and the seeded
   seller/brand entity, across seller types and MaaS tenants.
2. **Seller-org RBAC roles** (the Users module) — permission scopes *within* a seller account.

| Persona | Who | Primary surfaces |
|---|---|---|
| **Operator** (Meera) | day-to-day ops/cataloguer | Today, Decisions, Studio, Simulate, Ask |
| **Owner** (Arjun) | principal / decision-maker | Growth & P&L, Wins, Cash, Simulate, Policy Engine, Seller P&L |
| **Platform-Admin / KAM** | marketplace side | Console (sellers/tenants, agent & **courier-partner** health, Signal), Policy library, Architecture |
| **Brand / Advertiser** | brand manager / CMO (or KAM on their behalf) | AdAnalytics, Campaign Manager, Audiences, Brandstore, Wallet/Billing |

**RBAC roles:** Admin/Owner (everything) · Operations Manager (listings/orders/returns, not pricing/stock)
· Catalog Manager (listings/content) · Ads Manager (campaigns). Enforced across every surface.

**Seller types & tenants (seeded):** s1 Kanha Lifestyle (3P, Gold, healthy) · s2 Surat Silk (3P,
at-risk) · s3 Volt Electronics (3P, payout-on-hold + open claim) · s4 Adarsh Home (1P, under the MaaS
tenant QuickBazaar, 0% commission) · s5 Bloom Direct (**D2C merchant**, shows **MHI**). Plus the
AdAnalytics brand world: 12 on-platform Baby-Care brands across ASP tiers + 1 external advertiser.

**User stories**
- *As any user, I want to switch persona and entity from one control, so that I can see the product as
  the operator, owner, KAM, or a brand without re-login.* **AC:** View-as changes the whole view and
  navigates to the persona's home; the seeded entity's health/tier/claim/routing state changes with it.
- *As a seller admin, I want role-scoped permissions, so that my Ads Manager cannot change stock or
  price.* **AC:** the RBAC role switch visibly gates actions on every surface.

---

## 3. Doctrine (holds on every surface — non-negotiable)

1. **Review-first, never resolve-first.** A decision shows a summary; the primary CTA is **Review** → a
   right-hand **evidence drawer** where Approve / Deny / Override happen. Nothing acts until a human
   acts. Auto-executed items become **View record**.
2. **Landed-margin on every call.** No recommendation ships without its total ₹ cost impact (fees,
   shipping, returns risk, ads, working-capital cost). Inputs tagged **measured** vs **projected** —
   never fake precision. A courier choice is priced on **expected landed cost incl. RTO/SLA-breach
   risk**, not just freight.
3. **Promise integrity.** Agents read **Reliable ATP, never raw stock**, and price a
   cancellation/oversell/RTO at its **LTV-loaded true cost** — so a kept promise weighs above a
   booked-then-cancelled order, and the cheapest courier loses if it risks a broken promise.
4. **Deterministic numbers, never ranges; confidence as %.** Thresholds are single boundaries.
5. **Confidence-gated routing & execution.** auto-execute ≥ 97% · 1-tap ≥ 90% · review ≥ 75% ·
   escalate < 75%. Person-impacting / cross-authority / policy-violating / above-cap money moves never
   auto-act.
6. **Reversible vs one-way doors.** Every action/policy is tagged by reversibility; **one-way doors
   always route to human review regardless of confidence**.
7. **The ledger.** Every decision records predicted-vs-actual at a stated precision (target ≥ 85%).
8. **Configurable, not hard-coded.** Policies, routing rules, and custom workflows as configuration;
   **promote-to-shadow** (run silently, watch predicted-vs-actual, then turn live).
9. **No in-product self-touting.**

Enforced in **one shared router/policy layer**, not re-implemented per agent or module.

---

## 4. The decision loop & the agent crew

**Sense** (an event feed ingests platform + seller-system + **courier scan/SLA** signals) →
**Evaluate** (the owning agent scores options against the landed-margin, inventory-truth, and
courier-intelligence engines and the seller's policies, with a confidence %) → **Decide** (a single
router auto-executes / offers 1-tap / queues for review / escalates) → **Execute** (approved calls are
written back) → **Learn** (the ledger captures predicted-vs-actual; fulfilment-source **and courier
reliability self-correct** — below a confidence threshold over a rolling window an item is auto-
downgraded, and auto-restored when it recovers).

**The crew (11 agents):** Listing · Pricing · Inventory/Replenishment · Fulfilment · **Logistics/Courier
(SCALE)** · Returns & Claims · Reconciliation/Finance · Growth/Ads · Account-Health · Compliance ·
Voice-of-Customer. Each owns a decision domain, an auto-execute envelope, a route-to-review boundary, and
a write-back target (full table in `docs/SPEC-HELM.md` §2).

**The Decision object (the contract every decision carries):** confidence %, ranked options each with a
landed-margin and provenance, a routing tier, a **reversibility** tag, a write-back target/status, and
(once resolved) a ledger entry of predicted-vs-actual. Live-created decisions (a surface proposes one)
are governed identically to seeded ones.

**User stories**
- *As an operator, I want the overnight run triaged, so that I act on the few calls that matter.*
  **AC:** Today shows "312 decisions overnight — 287 auto-executed, 19 clustered into 4 patterns, 6 need
  you"; the 6 open the drawer.
- *As any agent's consumer, I want every decision governed the same way, so that nothing acts outside
  doctrine.* **AC:** a routing decision, a pricing decision, and a brand-campaign decision all carry the
  same contract and flow through the same drawer + gates.

---

## 5. Shared intelligence (services every agent calls)

- **Landed-Margin / Total-Cost engine** (`src/lib/landedMargin.ts`) — the spine. Net ₹ from first
  principles: price − commission(category) − collection − fixed − shipping(dim-wt × zone) − GST on fees −
  TCS/TDS − returns-risk − ads − storage − **working-capital cost**. A cancellation/RTO is priced at its
  **LTV-loaded true cost** (`cancellationTrueCost` + `ltv.ts`). Integer paise; breakdowns tie to the
  paisa. Rate inputs are configurable illustrative defaults.
- **Inventory-Truth engine — Reliable ATP** (`reliableAtp.ts` + `sourceRegistry.ts`):
  `Reliable_ATP = Raw − QC_hold − Damaged − Reserved − Raw·feed_age_risk − Raw·(1−fulfilment_rate) −
  Scarcity_reserve`. Surfaces **phantom = raw − reliable** and tracks drift before the next sale.
- **Courier-Intelligence engine — SCALE** (`courierRegistry.ts` + `courierEngine.ts` + `slaRisk.ts` +
  `courierLearn.ts`): ranked, scored couriers per **lane × payment × SKU-sensitivity × zone** + predicted
  SLA-breach + predicted RTO. `Expected_landed_cost(courier) = freight(volumetric) + P(RTO)·true_RTO_cost
  + P(SLA_breach)·breach + P(damage)·damage`. (§9.)
- **Vision services** — dimensions/weight from a photo (feeds shipping/cost **and SCALE's SKU-sensitivity
  tag**); image beautification + spec-compliance; **packing-video** analysis (mismatch → flag; clean →
  claim evidence).
- **Forecasting & elasticity** — demand, price elasticity, return propensity, RTO/SLA-breach risk,
  Buy-Box win probability.
- **The Ledger** (`ledger.ts`) — append-only predicted-vs-actual; home of SCALE's SLA-violation log and
  courier outcomes.
- **Memory** — per-seller decision history + preferences (incl. courier whitelists/bans, routing
  sliders, SKU routing prefs).
- **Policy Engine + Workflow Composer** — thresholds, guardrails, routing rules, and custom workflows as
  configuration, with promote-to-shadow validated by a **preventability flag**.

---

## 6. Metrics — one North-Star, a tree beneath it

**Helm has exactly ONE North-Star.** Marketplace seller portals worldwide center on a Perfect-Order /
Account-Health metric (Amazon Order Defect Rate + Account Health Rating, eBay Seller Standards, Flipkart's
seller scorecard); Helm's is **IPOR**, made *leading* by predict-and-prevent (breach prediction ~48h out).
Everything else is a sub-system primary or a diagnostic. The NSM is the only metric on every persona's home
and the Decision Terminal rail. (Defined in `src/lib/metrics.ts`.)

- **L0 · North-Star — IPOR (Inventory Perfect-Order Rate)** = fulfilled-as-promised ÷ accepted. Leading for
  seller survival: a falling IPOR predicts suspension, badge/Buy-Box loss, payout holds, buyer churn.
- **L1 · Primary metrics (one per sub-system — "is this part working?"):**
  - Seller success / retention → **SHI ≡ MHI** (`healthIndex.ts`; 0–100, two labels by seller type; watch
    its distribution, not the average).
  - Logistics / SCALE → **CHI (Courier Health Index)** — a *separate* index (not folded into SHI, so SHI
    stays seller-attributable); the UI bridges them ("CHI is dragging SHI by ~Z points").
  - The AI engine itself → **Trusted Automation Rate** — share of decisions resolved without unplanned
    escalation (auto + 1-tap), at ≥85% ledger precision.
  - AdAnalytics → funnel-gap closure / realized campaign ROI. Finance → reconciliation accuracy.
- **L2 · Diagnostics:** phantom %, cutoff-breach, RTO%, SLA-breach, ledger precision (≥85% target),
  approval latency, auto-execute share.
- **Business (board-level, *not* the product NSM):** GMV and ledger-verified ₹ recovered/protected.

---

## 7. The operational surface — 31 modules

Built as real, navigable, seeded surfaces grouped by the operating agent. Module numbers preserved for
traceability; where a module overlaps an AI surface, built once and linked. Key features + user stories
per group below (full catalogue in `docs/SPEC-HELM.md` §5).

### Onboarding & Platform — M1, M20
**Features:** resumable, progress-gated onboarding per **1P/3P/D2C** type (OTP, GSTIN/PAN, KYC name-match,
penny-drop, e-sign, pickup/warehouse pincode-serviceability, fulfilment-model incl. **E2E 3PL offload**,
Go-live gate); Auth/2FA/SSO, sessions, device management, an **audit log** (price/stock/dispatch/claim/
**routing-rule/courier-override** changes); **MaaS tenant management**; external-integration surfaces with
realistic fake data (KYC verified/mismatch, settlement UTRs, courier **AWB with scan events**, GST
**e-invoice IRN+QR**, e-way bills, a notification delivery log).
**Stories:** *As a new D2C merchant, I want a resumable checklist with a Go-live gate, so that I can't go
live half-configured.* **AC:** completion % gates "Go live"; KYC returns verified/mismatch; penny-drop
simulated. *As an admin, I want every agent action (approved/overridden) in an audit log.*

### Listing domain (Listing Agent) — M3, M4, M19
**Features:** 6-step add-listing flow with media-guideline enforcement + QC gate + lifecycle (draft → QC →
active/inactive/blocked/suppressed/archived) + quality score & fix checklist; single + variant + **bulk
SKU upload** (row validation, error report, partial success); AI **Studio** (snap-to-live, copy in
English + Indian languages, attribute auto-fill with per-field confidence, beautification, quality
auto-fix). **AI elevation:** L×B×H + weight from a photo (feeds shipping/cost **and SCALE sensitivity**),
**blocked-listing self-heal**.
**Stories:** *As a cataloguer, I want a photo to become a review-first draft listing with dimensions
inferred, so that I list in one step.* **AC:** Studio shows per-field Vision confidence; the draft routes
to review; quality auto-fix auto-executes within the gate.

### Inventory domain (Replenishment Agent) — M5, M21
**Features:** stock per SKU per location (available vs reserved), bulk updates, low-stock/reorder alerts,
aging/health, multi-warehouse; **phantom** (raw vs reliable) on M5; FBF allocation, inbound ASN,
barcoding, receiving-discrepancy, storage/LTSF fees, removal/disposal, lost/damaged-in-FC claims. **AI:**
forecast-driven reorder (auto-restock fast-movers within a cap; large reorders → review), cross-FC
rebalancing, dead-stock liquidation.
**Stories:** *As an owner, I want phantom stock flagged before the next sale, so that I don't oversell.*
**AC:** M5 + the Terminal show phantom %; a reorder over the cap routes to review.

### Fulfilment & Logistics (Fulfilment + Logistics/Courier agents — SCALE-powered) — M6, M7, M8, M23
**Features:** guarded order lifecycle (illegal transitions never offered) with side effects (confirm
reserves; pack → invoice + label + **serialized flyer**; dispatch → **SCALE-assigned courier**; ship →
decrement + manifest; deliver → payout-eligible; ROBD-clean return → restock + payout reversal);
invoice/label (GST/HSN, bulk); **manifest + handover**; AWB tracking with **serial scan events**;
**dispatch-cutoff** countdowns + priority pick queue (SDD/NDD tags) + **unified cross-channel pickup
tasklist** + **L/B/H verification at pick**; SDD/NDD opt-in with the **sale/surge readiness gate** that
reads **SCALE courier scores**; weight-discrepancy / NDR / RTO with **SCALE RTO-prediction**. **AI:**
promise-reliability allocation; auto-confirm/label/manifest clean orders; SLA-breach pre-emption +
alternate-courier re-routing; NDR auto-reattempt. **Cutoff Wall** (M7): slot-wise live dispatch wall +
buyer-cancel rate per slot.
**Stories:** *As an operator, I want the cheapest-freight source/courier to lose when it risks a broken
promise, so that I protect IPOR.* **AC:** the M6 allocation panel blocks a phantom-risky source; the M6
courier panel reroutes a COD order via the promise-safe courier (the COD-RTO hero, §9). *As an operator,
I want a one-glance slot-wise dispatch wall, so that I clear cutoffs before breach.*

### Returns & Claims (Returns & Claims Agent) — M9, M10
**Features:** returns dashboard with stages + QC branches (resalable/damaged/wrong-item/empty-box) + restock;
**ROBD** (open-box inspection, recorded result + media); SPF claims with mandatory evidence (photos,
label, **packing video**), enforced claim windows, Claim ID + status + appeal. **AI:** a fused **integrity
verdict** (serial scans + packing-video + ROBD + L/B/H) → auto-assembled SPF under a ₹ cap; high-₹/thin
claims → review; defect-signal → catalog-fix loop.
**Stories:** *As a finance/ops user, I want a clean low-₹ damaged return auto-filed with complete evidence,
so that I recover it inside the window.* **AC:** under-cap auto-files a real Claim ID into the feed;
over-cap routes to review; an empty-box ROBD routes to fraud.

### Pricing, Promotions & Ads (Pricing + Promotion + Growth agents) — M13, M14, M15, M25
**Features:** MRP/selling-price (single + bulk) + competitive/Buy-Box indicator + smart-pricing
floor/ceiling; rules-based repricing within a band + Buy-Box win/loss diagnostics; seller-funded
deals/coupons/flash sales + **marketplace-event participation** gated by health/tier + the readiness gate;
ad campaigns (sponsored/PLA/brand/display) + bid/budget/keywords + ROAS/ACoS + ad wallet + a managed **Ads
Optimization program** (listing-vs-campaign diagnosis taxonomy, a campaign-health scale, social proof).
**AI:** elasticity- and Buy-Box-aware repricing; full sale-event simulation → opt-in; the sale-event war
room (pricing + inventory pre-positioning + ad budget + cutoff overrides + **courier capacity/SLA
pre-check** + payout forecast).
**Stories:** *As an owner, I want to opt only the SKUs that hold ≥ 12% landed margin into a sale, so that
I don't discount into a loss.* **AC:** Simulate excludes sub-floor SKUs automatically; opt-in routes to
review with the projected GMV lift.

### Finance (Reconciliation / Finance Agent) — M11, M22, M28
**Features:** settlement dashboard (cycles, status, net payout) + tier-based timing + prepaid/COD accounts
+ **per-order payout breakdown that reconciles exactly** (price − fees − tax = net, to the paisa) +
reconciliation view + holds + UTRs; GSTR-1/3B + TCS recon + TDS certs + e-invoicing (IRN/QR) + e-way bills
+ APOB/PPOB + HSN settings; lending/working-capital offers + a unified **wallet** + security deposit.
**AI:** auto-reconciliation; short-pay & weight-discrepancy auto-dispute; cash-flow forecast;
**cash-flow-aware operations** (incl. COD cash-blockage from RTO).
**Stories:** *As an owner, I want every payout to reconcile to the paisa from the same engine that prices
decisions, so that the P&L holds.* **AC:** the per-order breakdown sums gross − fees = net exactly via
`marketplaceLines`.

### Health & Compliance (Account-Health + Compliance agents) — M12, M30
**Features:** a scorecard vs thresholds (cancellation/return/RTO/late-dispatch/defect/ratings/response)
with tier + badge eligibility + clear consequences; a **Customer-Promise-Fallout** lens — each
cancellation/return/RTO **attributed to a mechanism** (phantom / QC-blocked / source-OOS / oversell /
stale-feed / promise-miss / **courier-led RTO / SLA-breach / address-quality**) ranked by financial +
trust impact, with first-time-buyer churn exposure and a **preventability flag** enabling shadow-mode
validation; **IPOR + SHI/MHI** headlines; reinstatement/appeal; category compliance docs (BIS/FSSAI/EPR/
hazmat) + violations + appeals + agreement versioning. **AI:** **breach prediction ~48h out** → corrective
execution across fulfilment + inventory + **courier routing** before the metric drops.
**Stories:** *As an owner, I want a projected breach pre-empted ~48h out, so that I never lose the badge.*
**AC:** the M12 hero proposes a corrective plan (promote-to-shadow) routed to review.

### Customer (Voice-of-Customer Agent) — M24
**Features:** per-SKU reviews + ratings trend + respond + policy-compliant solicitation + fake-review flag
+ Q&A. **AI:** templated Q&A auto-answers; critical reviews → review; defect-signal → catalog/returns.

### Brand, Intelligence, Channels & Developer — M26, M27, M29, M31
**Features:** Brand-registry + IP/counterfeit takedown + storefront builder + A+ content + brand analytics
(deepen into **AdAnalytics**, §10); BI (demand forecasting, competitor benchmarking, search-term reports,
funnel analytics — supplies AdAnalytics' SOV/benchmark primitives); developer **API keys + webhooks**
(order/return/payout/**courier-scan/SLA**) + a connector marketplace (ERPs + **courier APIs = the SCALE
integration middleware**); multi-channel syndication (value/quick-commerce/international) feeding Reliable
ATP.

### Settings, Users & Support — M16, M17, M18
**Features:** holiday/vacation marking (extends the dispatch promise rather than hiding listings) +
operating-day override + working hours; **houses the SCALE merchant routing config** (cost/SLA/RTO sliders,
courier whitelist/ban per zone, SKU routing prefs, RTO-insurance — one-way doors gated to review);
RBAC users; KAM contact card + ticketing (general/claims/**logistics-SLA**) + escalation matrix.

### Home Dashboard — M2
GMV/units/AOV (today + trailing 7/14/30) + alerts + action centre + nudges. **Built once, folded into
Today (Operator) and Growth & P&L (Owner).**

---

## 8. AI surfaces

- **Today** — overnight triage (the 312 headline), Operator KPIs incl. IPOR + SHI/MHI, one-tap cluster
  resolve.
- **Decisions** — the ranked queue + the review-first evidence drawer (recommendation, measured/projected
  context, ranked options, landed-margin, routing rationale incl. courier scores, Approve/Deny/Override;
  auto-executed → View record).
- **Ask** — a site-wide copilot pill: NL question → grounded answer, or a simulation, or a proposed
  decision routed into the drawer.
- **Studio** — AI listing creation (§7 Listing).
- **Simulate** — pricing / sale-event / replenishment / channel-expansion **and routing** what-ifs +
  the **routing A-B sandbox** (ML vs static, via the CourierModel seam).
- **Growth & P&L / Wins / Cash** (Owner) — landed margin + recovered/protected ₹ (incl. **RTO/SLA losses
  avoided by SCALE**) + projected-vs-landed reconciled to the ledger + cash-flow/working-capital + IPOR +
  SHI/MHI + the **Seller P&L** roll-up.
- **Policy Engine & Workflow Composer** — thresholds, routing rules, courier whitelists/bans, custom
  workflows, promote-to-shadow.
- **Console** (Admin) — sellers/tenants (MaaS branding + per-tenant policy), confidence thresholds, agent
  + integration health, **courier-partner performance & health**, Signal (AI build-next with verdicts),
  IPOR + SHI/MHI + **CHI** per seller, seller segmentation, re-engagement.
- **Decision Terminal / Ops Wall** (rail, every persona) — live auto-executed → platform/ERP/courier
  feed, KPIs, "needs a human now", recently-verified ledger outcomes, the phantom gap, and the live
  **SLA-risk** queue.
- **Architecture** (Admin) — the agent swarm, the loop, the shared engines (incl. SCALE), and governance.

---

## 9. SCALE — the Smart Courier Allocation Engine

Replaces static/default courier selection with **dynamic, data-driven** selection that minimizes RTO
(especially COD), handles sensitive SKUs to cut damage, and pre-empts SLA breaches — continuously learning
from every delivery outcome. **Docks into Helm** as a shared engine, as governed Decisions, as surfaces,
and as one health metric (CHI). Reviewed by the Product Staff (`docs/reviews/REVIEW-SCALE.md`, 6/6
CONDITIONAL PASS); the build contract resolutions are implemented.

**The feature train (built):**
1. **Courier Scoring Engine** — per lane × payment × SKU-sensitivity × zone; score = a blend of last-mile
   reliability (fused RTO+NDR, not triple-counted), low-damage, and zone-performance; **skuFit and COD-
   success are gates, not score ingredients**; named cold-start/decay constants; recalibrated by the Learn
   loop.
2. **Courier Capability Management** — the roster (SLAs, zones, **volumetric pricing slabs**, fragile/
   high-value tags, COD remittance-lag), a deprecated route, a freshly-penalised courier.
3. **Payment-Mode-Aware Routing** — an **18-cell COD-RTO threshold matrix** (category-risk × zone ×
   buyer-type), expected-RTO-loss surfacing, RTO-insurance opt-in (a one-way door).
4. **SLA Violation Prediction & Monitoring** — a deterministic lookup → **severity tag + smart tag** (raw
   probability never shown — fake-precision doctrine), a live risk queue.
5. **Dynamic SLA-Breach Prevention & Alternate Routing** — auto-reroute within band (the auto-executed
   View-record); the **COD-RTO reroute** (the hero) routes to review.
6. **SKU-Sensitive Routing** — fragile/high-value → only damage-compliant couriers (**excluded, not
   low-scored**) with the damage-cost saving shown.
7. **Real-Time Feedback Loop** — deviation → reweight → **auto-downgrade** (threshold T_DOWN) and
   **auto-restore** (T_UP, hysteresis); the seeded deviation that reweighted Delcon today.
8. **SLA Commitment Smart Contracts** — templates per courier×zone, a violation ledger, a scorecard
   penalty.
9. **Exception Order Handling & Auto-Intervention** — stuck-order detection → auto-intervene → a recovery
   panel; escalate to a human after 3 self-resolves.

**Surfaces:** one **Logistics / SCALE** home (tiered courier scorecards, the SLA-risk monitor, the
exception/recovery panel, the routing decision-log with override capture, the Learn-loop deviation alert,
SLA smart-contracts, payment-aware + SKU-sensitive views); M16 routing config; the M6 reroute; M8/M23
integrations; Simulate A-B sandbox; the Terminal SLA-risk strip; Console courier-partner health.

**Autonomy → gates:** auto-execute (assign best courier on a clean order; NDR re-attempt with corrected
address; single-order in-band reroute; auto-penalise/restore; auto-intervention ticket) · review (a
3PL/courier switch; sub-threshold whitelisting; RTO-insurance; a routing-rule change affecting many
orders) · never-auto (a hard courier ban for a zone; a seller payout-penalty from an SLA contract).

**Hero story:** *As an operator, I want a COD order on a high-RTO lane routed via the promise-safe courier
even though it isn't the cheapest freight, so that I avoid the RTO loss.* **AC:** the M6 panel surfaces the
order; the drawer compares courier scores, shows the ₹ RTO-loss avoided + the COD cash-blockage row +
the COD-blocked courier, and on approve sets the courier + a ledger entry.

**Unification:** SCALE's L1 metrics roll up into **CHI**, shown beside SHI≡MHI on the Console.

---

## 10. AdAnalytics — Brand Performance Intelligence

A **report card a brand uses to calibrate its performance across the whole marketplace, not just its
ads** — Awareness → Consideration → Purchase, organic **and** paid, benchmarked vs competitors and
leaders. User: the **Brand/Advertiser** persona (a brand may sell through many sellers). The deep version
of M26 Brand Suite; reuses Campaign Manager (M13), Wallet (M28), Brandstore (M26), and the SOV/search-term
primitives (M27). Reviewed by the Product Staff (`docs/reviews/REVIEW-ADANALYTICS.md`).

**The funnel spine** — three **unique-user** counts (Awareness = viewed on home/search/browse;
Consideration = viewed the product page; Purchase = purchased), each split **organic vs ads** (organic +
ads = total), with the hard monotonic invariant **Purchase ≤ Consideration ≤ Awareness**. Volume
counters: Views, PPV, Gross units + the **Branded Search Index** (renamed from "Brand Recall" — an
absolute count of brand search queries + filter applies).

**Competitive benchmarking** — within the category, group brands into 3 ASP tiers ordered by GMV;
**Leaders** = top-3 by GMV; **Competitors** = up to 6 above + 3 below the brand; benchmark = the cohort
mean. A time-series ("2nd fold") view.

**The metric taxonomy (reports, on a shared template with a working CSV Download Center):** Discovery SOV;
Search SOV (organic/ads with **independent denominators**); SOV-in-PPV; Engaged-PPV SOV + an actionable;
the **Search Term Report** (Generic/Own/Competitor, with Org/Ads SOV, CTR, CPC, top organic/PLA);
Alternate Purchase Report; Conversion Funnel (PPV→ATC); Sales; Complementary Purchase; Top Seller.

**Honest visibility (P0-5):** on-platform brands get the full funnel; **external advertisers** get
Awareness + Consideration measured but **Purchase modelled** (rendered hatched "~ modelled", a "connect
your D2C data" empty state, an amber completeness chip) — never a fake complete funnel.

**AI elevation — the Gap-to-Campaign loop (the hero):** detect the funnel stage + dimension where the
brand most trails its cohort, quantify the gap, translate it into a concrete next step (an awareness
campaign / a product-page fix / a keyword) with a **projected** lift; the recommendation **rides Helm's
decision loop** — review-first, confidence-gated; on approve it launches via Campaign Manager and the
ledger records predicted-vs-actual. External advertisers get awareness/consideration recos only.

**Hero story:** *As a brand manager, I want the funnel stage where I trail leaders surfaced as a one-click
campaign, so that I spend where it moves the needle.* **AC:** *"Consideration SOV trails leaders by 9 pts
— the gap is paid, not organic"* → Launch → the drawer shows the keyword, the projected ₹2.1L, and the
landed-margin tie-out → on approve writes back to Campaign Manager + the ledger.

---

## 11. Growth & seller-success layer

Performance/excitement needs once the basics are frictionless; the target cohort is the large under-served
**medium/low-revenue, moderate/low-engagement** sellers; underwrites the **0%-commission** tenant model.
- **A. Selection & Assortment** — whitespace verticals (search volume vs live listings) + a **Selection
  Agent** that, on approval, creates listings in low-saturation whitespace.
- **B. Seller Playground** — pick a goal, mix recommendations (price/selection/speed/quality/returns/ads/
  **routing**) and see the **combined, inter-linked** impact (recommendations compound) with goal-seek.
- **C. Re-engagement** — cross-workflow drop-off capture + resume-from-the-exact-point (cross-device);
  drop-off hotspots feed a curated high-intent monetization list.
- **D. Trust & Quality Provenance** — an append-only quality/provenance record per order (no literal
  blockchain) + warranty automation + an "Absolute Quality" metric + an RFID option (production-direction).
- **E. Ads-optimizer refinements** — listing-vs-campaign diagnosis taxonomy + a campaign-health scale +
  social proof.
- **F. Segmentation, SHI≡MHI & Seller P&L** — seller cohorting; SHI/MHI with its distribution; a monthly
  Seller P&L rolling up from the landed-margin engine.

**Story:** *As an owner, I want to mix several recommendations and see the compounded impact, not read it
off individual cards, so that I plan the quarter.* **AC:** the Playground shows a combined projection with
a compounding-synergy bonus when ≥ 3 are mixed.

---

## 12. Guardrails — what auto-executes, routes, or never acts

- **Auto-execute (≥ 97%, small · reversible · low-₹):** Buy-Box-holding price tweak in band; restock a
  fast-mover within a cap; fill an attribute; beautify to spec; templated Q&A; **assign the best courier on
  a clean order; NDR re-attempt with a corrected address; single-order reroute within band; auto-penalise/
  restore a courier score; an auto-intervention ticket**; pause a wasteful keyword; file an SPF claim under
  the cap with complete evidence; auto-process a clean ROBD return.
- **Route to review (75–97%):** price beyond band / floor changes; opting a category into a sale; large
  reorders / FBF inbound; high-₹ or thin claims; reactivating a blocked listing; ad budget shifts; **a
  3PL/courier switch; sub-threshold whitelisting; RTO-insurance; a routing-rule change affecting many
  orders**; responding to a critical review; any split decision; a brand campaign launch (spend = above-cap).
- **Never auto-act (one-way doors → human):** anything person-impacting; cross-authority (GST/bank/legal);
  accepting a dispute/settlement; **excluding stock from ATP**; a seller payout-penalty policy (incl. an
  SLA-contract penalty); taking the store offline / marking holiday; bulk SKU deactivation; **a hard
  courier ban for a zone**; anything breaching a floor or policy.

---

## 13. Non-functional & production direction

- **Determinism & honesty:** the intelligence is **seeded as deterministic functions** rendered as real
  flows; measured-first, projected-tagged, never fake precision, never self-touting. All money is integer
  paise; breakdowns tie to the paisa.
- **Stack (builder's choice):** Vite + React + TypeScript (strict) + Tailwind + Zustand; runs on port
  5180; `npm run dev` · `npm test` (vitest) · `npm run typecheck`; a smoke script visits every route.
- **Production direction (noted, not built):** an orchestrated agent swarm (LangGraph-style) over real
  marketplace + ERP/bank/courier adapters with an event pipeline; for SCALE, an ML routing engine (online
  learning) over a streaming pipeline + a columnar warehouse; for AdAnalytics, columnar event aggregation
  (Spark-style rollups into a ClickHouse-style store). RFID hardware + a literal immutable chain are
  production concerns.
- **Quality bar:** every data view has empty/loading/error states; forms validate; actions confirm; every
  module, AI surface, SCALE feature, and AdAnalytics report is reachable and works on first run.

---

## 14. Seeding & demo (alive on first run)

5 sellers across tiers/health/types (1P/3P/D2C + a MaaS tenant) · dozens of SKUs (QC/blocked/variants,
some **fragile/high-value**, visible **phantom** from each mechanism) · ~150+ orders across every
lifecycle state and both payment modes over ~60 days · returns/claims at stages · reconciling settlements +
UTRs · ad campaigns + an Ads Optimization program · a marked holiday + operating-day override · tickets
(incl. an escalated one) · users + an audit trail · KYC + e-invoices (IRN) · FBF inbound + an FC
reimbursement · GST returns · a weight-discrepancy dispute + an NDR/RTO case · reviews + Q&A · repricing
rules with Buy-Box win/loss · a brand-registry + storefront · a wallet + a loan · API keys + a webhook log ·
a compliance violation + appeal · a serialized flyer with scan history · a flagged packing video · an L/B/H
mismatch at pick · an ROBD fraud catch · a merged two-channel pickup run · a readiness-gate block · a
source auto-downgraded over a rolling window.
**SCALE world:** a courier roster + capabilities/zones/slabs + a deprecated route · scorecards across
lanes × payment × SKU × zone with one freshly-penalised courier · a populated SLA-risk queue (high/med/low
+ smart tags) · an order auto-rerouted to prevent a breach · a COD lane where the cheaper courier is
avoided (₹ saving shown) · a fragile SKU restricted to compliant couriers · a feedback-loop deviation · an
SLA contract with a logged violation + scorecard penalty · a stuck order auto-recovered + one escalated · a
risky-pincode flag + a fraud-address blacklist · routing-decision logs + an override · an A-B routing
experiment in Simulate · a merchant routing-config set.
**AdAnalytics world:** 12 on-platform Baby-Care brands across ASP tiers + GMV ranks + 1 external advertiser ·
the full funnel over a time series · every report populated with cuts + working CSV exports · campaigns,
an audience, a Brandstore, a ₹6L wallet · the AI layer (prioritized n=1 opportunities + a recommendation
flowing through the drawer and launching a campaign).
**The intelligence, as real flows:** the Decisions queue spanning auto/1-tap/review/escalate (incl.
routing + brand-recommendation decisions) · a populated Today triage · ledger entries with
predicted-vs-actual (incl. courier/SLA) · saved simulations (incl. a routing A-B + a Playground cohort) ·
a policy in promote-to-shadow with a preventability flag · Signal build-next items with verdicts · IPOR +
SHI/MHI + CHI on Today and the Console · a Promise-Fallout view with courier-led RTO attribution.

**The sacred invariant:** s1 Today = **312 = 287 auto / 19 one-tap / 6 need-you**, enforced by
`validateSeedConsistency` at startup; the SCALE and AdAnalytics worlds are seeded standalone so they never
perturb it.

---

## 15. Traceability (PRD → code, selected)

| Area | Key modules |
|---|---|
| Decision contract + gates + drawer | `lib/buildDecision.ts`, `lib/routeDecision.ts`, `components/EvidenceDrawer.tsx` |
| Landed-margin spine | `lib/landedMargin.ts`, `lib/rateCard.ts`, `lib/ltv.ts` |
| Reliable ATP | `lib/reliableAtp.ts`, `lib/sourceRegistry.ts`, `lib/allocation.ts` |
| SCALE | `lib/courierRegistry.ts`, `lib/courierEngine.ts`, `lib/slaRisk.ts`, `lib/courierLearn.ts`, `lib/courierSeed.ts`, `lib/zoneClass.ts`, `surfaces/logistics/Scale.tsx`, `surfaces/fulfilment/CourierPanel.tsx` |
| AdAnalytics | `lib/cohorts.ts`, `lib/adFunnel.ts`, `lib/brandSeed.ts`, `components/FunnelBar.tsx`, `surfaces/brand/AdAnalytics.tsx`, `AdReports.tsx`, `AdTrends.tsx` |
| Health indices | `lib/healthIndex.ts` (SHI≡MHI + CHI), `lib/selectors.ts` (IPOR, Promise-Fallout) |
| Seed + invariants | `seed/generate.ts`, `seed/validate.ts`, `lib/brandSeed.ts` (`validateBrandWorld`) |
| Shell + personas + rail | `components/shell/AppShell.tsx`, `components/DecisionTerminalRail.tsx`, `store/useStore.ts` |

---

*This PRD describes the product as built. For the narrative talk-track and design doctrine see
`docs/DOCTRINE.md`; for the per-pillar specs and Product-Staff reviews see `docs/SPEC-*.md` and
`docs/reviews/`.*
