# Helm - Build Plan (P0 resolutions + build sequence)

> Resolves every P0 from `docs/reviews/REVIEW-HELM-001.md`. Read alongside `docs/SPEC-HELM.md`. This doc governs the build: the contracts here are locked before scaffolding; the sequence here is the order of work. Money is always in **paise (integers)**. Style: plain ASCII hyphens, deterministic numbers, IST, Indian-marketplace context.

---

## S1. North Star + thesis (resolves P0-5 part 1)

- **North-Star metric:** seller **landed margin per Rs of GMV, trending up**. Every seeded number converges on this; it is the headline of Owner Growth & P&L and the thing the ledger proves.
- **Thesis / true identity:** an **execution layer**, not a system of record. The wedge (Business review): **margin visibility at the moment of decision** - the portal shows what a decision costs in Rs, after every fee + return risk + working-capital cost, *before* you approve it, and routes it by whether it improves landed margin.
- **Doctrine** (from spec §1) is enforced in **one shared router/policy layer**, never re-implemented per module.

## S2. The Decision object + SenseEvent (resolves P0-1 a, e)

Canonical types (every agent emits a `Decision`; the router/drawer/ledger/Today/Terminal all render from it):

```ts
type ProvenanceBasis = 'measured' | 'projected' | 'derived';
type Provenance = { basis: ProvenanceBasis; confidence?: number; source: string; asOf: string }; // confidence 0..1

type Money = number; // ALWAYS integer paise

type MarginLine = { label: string; valuePaise: Money; provenance: Provenance };
type LandedMargin = { lines: MarginLine[]; netPaise: Money; revenuePaise: Money; marginPct: number };

type RoutingTier = 'AUTO' | 'ONE_TAP' | 'REVIEW' | 'ESCALATE';
type DecisionStatus = 'PENDING' | 'AUTO_EXECUTED' | 'APPROVED' | 'DENIED' | 'OVERRIDDEN' | 'ESCALATED';
type AgentId = 'listing'|'pricing'|'inventory'|'fulfilment'|'returns'|'finance'|'logistics'|'growth'|'health'|'compliance'|'voc';

type DecisionOption = {
  optionId: string; label: string;
  confidence: number;            // 0..1, from S4
  landedMargin: LandedMargin;    // from S3
  reversible: boolean; lowValue: boolean; // gate inputs
};

type Decision = {
  decisionId: string; sellerId: string; agentId: AgentId;
  title: string;                 // imperative one-liner
  triggeredBy: SenseEvent['id'];
  options: DecisionOption[]; recommendedOptionId: string;
  routingTier: RoutingTier; status: DecisionStatus;
  evidence: Evidence[];          // measured/projected facts shown in the drawer
  policyRefs: string[];          // which policies/guardrails applied
  ledgerEntryId?: string;
  createdAt: string; resolvedAt?: string; resolvedBy?: string; // IST
  writeBackTarget: string;       // 'Pricing' | 'Orders' | 'Claims' | ...
  writeBackStatus?: 'written' | 'pending' | 'na';
};

type SenseEvent = { id: string; sellerId: string; kind: string; payload: Record<string,unknown>; at: string };
type Evidence = { label: string; value: string; provenance: Provenance };
```

Rule: agents NEVER set `status`/`routingTier` directly - only `routeDecision()` (S4) does.

## S3. Landed-Margin engine + ProvenanceTag (resolves P0-1 b, c)

**One pure function**, `computeLandedMargin(input): LandedMargin`, in `src/lib/landedMargin.ts`. Every surface that touches money calls it - pricing, orders, payouts (M11), claims, simulations, Owner P&L. No inline fee math anywhere (Tech + Data: single-source-of-truth or numbers diverge).

**Canonical formula** (Data review), each line tagged measured/projected/derived:
```
net = sellingPrice
    - commission(category)                 // rate card S10, measured(config)
    - collectionFee (~2% of SP)            // measured(config)
    - fixedFee                             // measured(config)
    - shipping(dimWeight x zone)           // dimWeight projected(Vision) or measured; zone derived
    - gstOnFees (18% of fee-sum)           // derived
    - tcs (1% of SP)                       // measured(config), shown as its own row
    - tds                                  // measured(config), distinct row from TCS
    - returnRiskCost (returnPropensity x lossOnReturn)  // projected(Forecasting)
    - adSpend (attributed)                 // measured
    - storageCost (vol x days x rate)      // measured/derived
    - workingCapitalCost (receivable x daysToPayout x costOfCapital) // derived
```
All terms integer paise; result ties out to the paise. `marginPct = net / revenue`. The breakdown the drawer shows IS this `lines[]` array - provenance badges come straight from the tags.

## S4. Confidence + routing + guardrails (resolves P0-1 d, f)

- **Confidence is deterministic** (AI + Data), never an LLM self-score. Per option: `confidence = min(input provenance confidences) x agentSignalQuality`, where `agentSignalQuality` is a per-agent function of observable signals (e.g. Pricing: Buy-Box gap + floor clearance + elasticity-fit; Returns: evidence completeness + claim-window slack). Computed in each agent's scorer; calibratable against the ledger.
- **`routeDecision(decision, policy)`** is the only writer of `routingTier`/`status`:
  - `>= 0.97` and small + reversible + low-value -> `AUTO` -> `AUTO_EXECUTED` (write back immediately).
  - `>= 0.90` -> `ONE_TAP`.
  - `>= 0.75` -> `REVIEW`.
  - `< 0.75` -> `ESCALATE`.
- **`applyGuardrails()` overrides upward to ESCALATE/REVIEW regardless of confidence** when: person-impacting (penalties, buyer-facing commitments), cross-authority (GST/bank/legal entity), policy-violating, above money cap, store-offline/holiday, bulk SKU deactivation, breaches a floor. (spec §7.)

## S5. Depth-tiering, hero flows, golden path, persona resolutions (resolves P0-3, P0-5 part 2, plus P1-4/5/7)

**Depth-tiering rule** (honors "nothing dead-stubbed" without stalling):
- **Tier 1 (7 hero flows)** - full loop end-to-end: Sense -> agent recommendation -> drawer with real landed-margin -> approve -> write-back -> ledger entry.
  1. Repricing / Buy-Box (M15/M25, Pricing) - the clearest execution-layer proof.
  2. Order confirm + label + manifest + cutoff priority (M6/M7, Fulfilment).
  3. SPF claim auto-filing within window (M10, Returns) - most tangible write-back (Claim ID).
  4. Snap-to-live listing + dims-from-photo (M3/M19, Listing + Vision) - the visual AI moment.
  5. Inventory reorder within cap (M5, Replenishment) - auto vs review contrast.
  6. NDR reattempt with corrected address (M23, Logistics) - fastest auto/route contrast.
  7. Account-health 48h breach pre-emption (M12, Health) - leading-indicator, not a lagging dashboard.
- **Tier 2** - full drawer + decision, simpler/seeded write-back (e.g. ads, promotions, FBF inbound, compliance, reviews).
- **Tier 3** - navigable + richly seeded evidence surfaces (e.g. brand suite, BI, API/webhooks, tax reports). Real empty/loading/error states. Nothing is a dead stub; not everything is a full loop.
- **All 31 modules reach Tier-3-navigable BEFORE any is deepened** (anti-stall).

**Golden path (5 scenes, ~5 min, seed must support on first run):**
1. Operator / **Today**: "312 decisions overnight - 287 auto-executed, 19 in 4 clusters, 6 need you."
2. **Decisions** drawer: open a Buy-Box pricing call -> Rs impact + ranked options + confidence 91% -> Approve -> write-back lands.
3. Owner / **Growth & P&L**: "Recovered Rs 4.1L this week; predicted-vs-landed accuracy 88%."
4. **Simulate** (climax): "Opt all fashion into Festive Sale at 20% off -> landed margin 11%; opt only 8 of 34 SKUs with headroom -> +Rs 4.1L GMV at 17% margin."
5. **Decision Terminal** rail: live auto-executed feed - SPF claim filed, Claim ID, predicted reimbursement.

**Persona resolutions:** Split **Console** into a KAM sub-view (which sellers need intervention; churn leading-indicator) and a Platform-Admin sub-view (confidence calibration, integration/agent health, Signal). **Simulate** always shows its assumptions + caveats panel (no false-precision). **Cash** spec in S10.

## S6. Seed as a dependency graph + invariants (resolves P0-2)

Seed is generated as a **typed dependency graph**, not hand-set numbers: `sellers -> SKUs -> inventory -> orders -> shipments -> returns/claims -> settlements -> decisions -> ledger -> P&L`. A `validateSeedConsistency()` runs at app startup and throws on any broken cross-link. Enforced invariants:
- Every order's M11 payout breakdown = `computeLandedMargin()` for that order, to the paise.
- M11 settlement view balances to zero (sum of breakdown rows = net payout).
- Today's counts reconcile: `autoExecuted + clustered + needYou = total`.
- Owner GMV/units/AOV are aggregations of the SAME orders shown everywhere (one GMV, every screen).
- Reconciliation view: `orders -> settled -> pending -> in-dispute` partitions with no leakage.
- 3 sellers at distinct tiers/health: one healthy (Gold), one at-risk (Silver, late-dispatch climbing), one with a payout on hold + open claim (Bronze).

## S7. Design system + signature components + IA (resolves P0-4)

- **`src/styles/tokens.css`** locked before any component: palette with **semantic tokens** for routing tiers (AUTO/1-TAP/REVIEW/ESCALATE), measured-vs-projected, and a confidence gradient; an Rs-delta direction color; type scale (Inter UI + JetBrains Mono for numbers); **8-pt spacing**; "hairlines over shadows". Rule: components reference tokens, never raw hex - the only thing that prevents drift across 31 modules.
- **`<EvidenceDrawer>`** (signature interaction, built in spine): right-side ~480px, 4px left-border in routing color. Sections: (1) Recommendation - imperative line + Rs impact + confidence %; (2) Evidence - [M]/[P]-tagged grid; (3) Ranked options - max 3, top one badged RECO; (4) Landed-margin impact - per-line breakdown tying to the paise, projected rows marked; (5) Routing + history - agent, policy, View-ledger link. Footer action grid `repeat(3,1fr)`: Deny / Override / Approve. Variants: **View-record** (read-only banner for AUTO_EXECUTED) and **Ask-proposed** (header badge).
- **`<GroupedList>`** (progressive disclosure, built in spine): Tier-0 summary bar -> Tier-1 collapsible group summaries (key number + worst status) -> Tier-2 card face (decision + one number) -> Tier-3 drawer. Decisions queue, Orders, Catalog, Payouts all inherit it. No flat 500-row lists.
- **IA:** AI surfaces (Today, Decisions, Studio, Simulate, Ask, Growth&P&L/Wins/Cash, Policy, Console, Architecture) are the always-visible primary nav; the 31 modules sit under ~9 collapsed domain groups as the evidence/tools. **Decision Terminal** is a persistent rail on every persona. M2 dashboard is folded into Today + Growth&P&L (not its own nav item). `formatINR()` (lakh/crore) + `formatIST()` are shared primitives.

## S8. Ledger + precision + memory + shadow (resolves P0-1 g, P1-10/11)

- **Ledger**: append-only `{ ledgerEntryId, decisionId, predictedMetric, predictedValuePaise, actualValuePaise, precisionPct, closedAt }`.
- **Precision** = mean absolute percentage error of predicted-vs-actual over **closed** decisions, 30-day rolling, **per decision type**; shown honestly (target >= 85%, lands around 85-90, never a suspicious 100%).
- **Seed actuals** with a declared noise model so precision is believable: pricing ~12% std dev, return-risk ~20%, shipping ~8%.
- **Memory**: a seller's prior override visibly shapes a later similar decision (shown in the drawer's history).
- **Promote-to-shadow**: a new policy runs silently, accumulating predicted-vs-actual, before a human turns it live.

## S9. Order lifecycle (corrected) + fulfilment_type (resolves P0-6, P1-3/7/8)

**State machine** (guarded; illegal transitions are never offered):
```
PENDING -> CONFIRMED -> PACKED -> READY_TO_SHIP -> HANDED_OVER -> SHIPPED -> OUT_FOR_DELIVERY
  -> DELIVERY_ATTEMPTED -> {REATTEMPT_SCHEDULED -> OUT_FOR_DELIVERY | DELIVERED}
  -> DELIVERED
Exceptions: CANCELLED_PRE_SHIP | CANCELLED_POST_SHIP | LOST_IN_TRANSIT
  | RTO_INITIATED -> RTO_IN_TRANSIT -> RTO_RECEIVED
Returns: RETURN_REQUESTED -> RETURN_APPROVED -> RETURN_IN_TRANSIT -> RETURN_RECEIVED -> {REFUNDED | REPLACED}
```
**Side effects (corrected):**
- CONFIRMED -> **reserve** inventory (not decrement).
- PACKED -> generate invoice + shipping label; **VMS packing-video captured here** (gates SPF eligibility in M10).
- HANDED_OVER -> **hard-decrement stock**; record courier-scan weight (source for weight-discrepancy -> M11 dispute); seller liability anchor for NDR/RTO.
- DELIVERED -> order becomes payout-eligible.
- DELIVERY_ATTEMPTED -> populates the NDR queue (M23).
- RETURN_RECEIVED + resalable -> restock + payout reversal; QC branches: resalable / damaged / **wrong-item** / **empty-box (fraud)**.
- **`fulfilment_type: FBF | SELF_SHIP | HYBRID`** is first-class on the order; who prints label, where weight is anchored, who does return QC, and whether storage fees apply all branch on it.
- Cross-links wired: cutoff breach -> M12 late-dispatch-rate; operating-calendar -> M12 48h breach prediction; weight-discrepancy -> M11; defect signal (returns/reviews) -> catalog.

## S10. Illustrative rate card + Cash surface (resolves P0-7, P1-6)

**Rate card** (editable config in `src/lib/rateCard.ts`; illustrative, NOT any real marketplace's published rates):

| Category | Commission (illustrative) | Notes |
|---|---|---|
| Consumer Electronics | 2.5 - 3.5% | low margin, high ASP |
| Fashion (Apparel) | 12 - 18% | high return propensity |
| Beauty / Personal Care | 12 - 15% | |
| Home & Kitchen | 8 - 14% | |
Collection ~2% of SP - fixed fee (small, slab by price band) - shipping by weight slab x zone (local/regional/national) - GST 18% on fees - TCS 1% - TDS (distinct row).

**Cash surface (Owner, the wedge):** 30-day rolling cash-flow projection with labelled payout settlement dates, FBF inbound outlays, and pending return reversals; **"capital available to deploy now"** as a single number; a sale-event what-if ("if I join this event, capital position in 14 days = Rs X"). This is the headline of the Owner persona, not a generic finance summary.

## S11. Stack + file layout (Tech Lead call)

**Stack:** Vite + React 18 + TypeScript (strict) + Tailwind + Zustand. No backend, no Next.js (SSR buys nothing for a seeded SPA; matches the owner's recent demos at :5173). Money in paise; `strict: true`; barrel `src/types/index.ts`.

```
src/
  types/        decision.ts, order.ts, money.ts, index.ts
  lib/          landedMargin.ts, routeDecision.ts, guardrails.ts, confidence.ts, rateCard.ts, ledger.ts, format.ts
  agents/       listing.ts ... voc.ts (each: detect -> score -> propose Decision)
  seed/         generate.ts (dependency graph), validate.ts (validateSeedConsistency), data/
  store/        useStore.ts (Zustand; 31 domain slices)
  components/   EvidenceDrawer.tsx, GroupedList.tsx, DecisionTerminalRail.tsx, PersonaSwitcher.tsx, shell/
  surfaces/     today/ decisions/ studio/ simulate/ ask/ growth/ cash/ policy/ console/ architecture/
  modules/      m01_onboarding ... m31_channels  (navigable surfaces)
  styles/       tokens.css
```

## S12. Build sequence (chunks; run + verify + status after each)

1. **Spine (S1-S7,S8 core):** scaffold app; types; `computeLandedMargin` + 3 paise tests; `routeDecision` + `applyGuardrails`; Zustand store; seed graph + `validateSeedConsistency`; `tokens.css`; `EvidenceDrawer` + `GroupedList`; app shell - nav + persona "View as" + RBAC role switch + Decision Terminal rail + all 31 routes registered (Tier-3 navigable). **Gate: a few seeded decisions flow Sense -> drawer -> approve -> write-back -> ledger end-to-end.**
2. **Listing + Studio** (M3/4/19) + Vision (dims + beautification). Hero flows 4.
3. **Orders/Fulfilment + Picking + SDD/NDD + NDR/RTO** (M6/7/8/23). Hero flows 2, 6.
4. **Pricing/Promotions/Ads** (M13/14/15/25) + landed-margin wired into repricing + sale simulation. Hero flow 1; Simulate climax.
5. **Returns/Claims** (M9/10) + **Finance/Payments/Tax/Wallet** (M11/22/28) + reconciliation + auto-dispute + **Cash surface**. Hero flow 3.
6. **Inventory/FBF** (M5/21) + **Health/Compliance** (M12/30) + **Reviews/Q&A** (M24). Hero flows 5, 7.
7. **Onboarding/Platform** (M1/20), **Settings/Users/Support** (M16/17/18), **Brand/BI/Channels/API** (M26/27/29/31), **Policy Engine + Workflow Composer**, **Console + Signal (KAM/Admin split)**, **Architecture**. README + one-page doctrine/loop/rules summary.

After each chunk: run, verify the chunk's flows end-to-end (incl. agent decisions + write-backs as real seeded flows), commit, give a one-paragraph status.
