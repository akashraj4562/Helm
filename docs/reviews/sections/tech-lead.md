# Tech Lead Review -- Helm Seller Portal Spec

**Reviewer:** Tech Lead
**Review date:** 2026-06-22
**Spec:** `docs/SPEC-HELM.md`
**Spec status going in:** In Product Staff Review (Gate 2)

---

## 1. Buildability assessment

The core question: can "entire 31-module surface + full AI layer, nothing dead-stubbed, all flows functional" cohere in ONE app?

**Honest read: Yes -- with the right strategy. This is a large surface, not an impossible one.**

The spec's own instinct is correct: the risk is not complexity, it is *sequencing*. A 31-module portal where every module is a real, navigable flow is ~10x the surface area of a typical demo. The reason it is tractable is that the spec already prescribes the correct constraint: **seed-as-real, not wire-as-real**. There is no backend, no live API, no real marketplace integration. Every "write-back" is a state mutation in an in-memory or JSON data layer. Every "agent recommendation" is a seeded object with a confidence and a landed-margin number. That bound makes the surface entirely achievable with disciplined file/module architecture and a depth-tiering strategy.

What makes it non-trivial:
- The seeding problem: 31 modules with cross-linked data (order --> payout breakdown --> ledger entry --> P&L row) must be internally consistent or every module breaks.
- The shared spine: if the Decision object, router/policy layer, and Landed-Margin engine are not built and stabilized first, every domain module will re-implement fragments of them and diverge.
- Module depth discipline: the anti-stall risk is real. M6 (Order Management) alone could absorb a week if allowed to; it must be depth-tiered so the full lifecycle is visible on day one but each state's detail is filled in per domain pass.

**Verdict on buildability: tractable with the right architecture. The rest of this review specifies that architecture.**

---

## 2. Stack recommendation

### ADR-001: Frontend framework choice

```
ADR-001: Helm stack selection
Date: 2026-06-22
Status: Proposed

Context:
The owner's recent demos (Fleet Edge v2, SmartFleet, DeciOps) run Vite + React + TS + Tailwind at :5173.
The workspace root CLAUDE.md specifies Next.js (App Router, TypeScript, Tailwind).
Helm is a hypothetical portfolio piece: no SEO requirement, no server-side rendering need, no
API routes that require a Node server. The app is a SPA over a seeded in-memory data layer.

Decision:
Vite + React 18 + TypeScript + Tailwind CSS, running on :5173.
State: Zustand (single store, slices per domain). No backend. No database.
Data layer: a single src/data/ directory of typed TypeScript seed files exported as in-memory
objects. No network calls; all "API" calls are synchronous reads/writes against the in-memory
store hydrated from seed data at startup.

Rationale:
- The owner has built and shipped 3 demos on this stack in the past 30 days. Zero ramp-up cost.
- SPA-first is correct for a demo portal: every view is authenticated, SEO is irrelevant.
- Next.js adds complexity (App Router, Server Components, hydration, route segments) that buys
  nothing for a seeded in-memory demo and slows the scaffolding phase materially.
- Vite hot reload is meaningfully faster than Next.js during heavy component iteration.
- The workspace CLAUDE.md Next.js default is for a different project context; it should not
  override what is correct for this problem. The spec delegates the stack call here.
- Zustand over Redux/Context: low ceremony, typed slices, no boilerplate reducer ceremony.
  For 31 modules with shared state mutations (an order state change affects inventory, ledger,
  payout eligibility simultaneously) Zustand's cross-slice reads are cleaner than prop-drilling
  or Context pyramids.
- No backend. No sqlite, no Express, no tRPC. The "write-back" that the spec requires is a
  state mutation in the Zustand store + an append to the ledger slice. The production direction
  (LangGraph swarm over real adapters) is noted in docs; it does not need to exist now.

Runner-up considered: Next.js App Router.
Against: App Router + Server Components adds a client/server boundary decision on every component.
For a fully-client, fully-seeded demo, that boundary is pure overhead. The workspace default
exists to bootstrap production Next.js projects; Helm is not that.

Consequences:
  Positive: fastest path to a running shell; owner has existing muscle memory on this stack.
  Negative: if Helm is ever extended to a real multi-user hosted product, a migration to
  Next.js or a separate API layer will be required. That is acceptable for a portfolio piece.
  Risks: Zustand store grows large with 31 domain slices; mitigate with barrel-slices and
  a strict one-slice-per-domain rule (see file layout below).
```

**Recommendation: Vite + React 18 + TypeScript + Tailwind + Zustand. No backend.**

---

## 3. The spine -- what to build before any module

Mental model principle 9 applies directly: the features (31 modules) cannot exist before the platform capability. The spine is not one of the 31 modules; it is the foundation every module calls.

### 3.1 The Decision object

Every agent decision, every review-drawer entry, every ledger record is an instance of this type. Define it once; never deviate.

```typescript
// src/types/decision.ts

type ConfidenceTier = 'auto_execute' | 'one_tap' | 'review' | 'escalate';
type DecisionStatus = 'pending' | 'auto_executed' | 'approved' | 'denied' |
                      'overridden' | 'escalated' | 'expired';
type InputProvenance = 'measured' | 'projected';

interface LandedMarginBreakdown {
  selling_price:          number;  // INR, paise-precise
  commission:             number;
  collection_fee:         number;
  fixed_fee:              number;
  shipping_cost:          number;  // dim-weight x zone
  gst_on_fees:            number;
  tcs_tds:                number;
  returns_risk_adjusted:  number;
  ad_spend:               number;
  storage_cost:           number;
  working_capital_cost:   number;
  net_landed_margin:      number;
  provenance: {
    [key in keyof Omit<LandedMarginBreakdown,'provenance'>]?: InputProvenance;
  };
}

interface DecisionOption {
  id:                 string;
  label:              string;
  landed_margin:      LandedMarginBreakdown;
  predicted_delta:    number;      // net INR delta vs current state
  confidence:         number;      // 0-100
  is_recommended:     boolean;
}

interface LedgerEntry {
  decision_id:        string;
  predicted_delta:    number;
  actual_delta:       number | null;  // null until realized
  precision_pct:      number | null;
  resolved_at:        string | null;  // ISO timestamp
}

interface Decision {
  id:                 string;      // ulid preferred, string fine
  agent:              AgentId;
  domain:             DomainId;
  title:              string;
  summary:            string;
  confidence:         number;      // 0-100; determines tier
  tier:               ConfidenceTier;
  status:             DecisionStatus;
  options:            DecisionOption[];
  recommended_option: string;      // option id
  evidence:           Evidence[];  // supporting data for drawer
  guardrail_flags:    GuardrailFlag[];  // person-impacting / cross-authority etc.
  created_at:         string;
  acted_at:           string | null;
  acted_by:           string | null;  // user id or 'system'
  override_reason:    string | null;
  ledger_entry:       LedgerEntry | null;
  seller_id:          string;
  related_entity:     { type: string; id: string } | null;  // e.g. order_id, sku_id
}
```

This type is the contract between every agent, the router, the drawer, and the ledger. Get it wrong here and every module inherits the defect.

### 3.2 The router / policy layer

```typescript
// src/lib/router.ts

// The single function every agent calls. Never bypassed.
function routeDecision(
  decision: Omit<Decision, 'tier' | 'status'>,
  sellerPolicy: SellerPolicy
): Decision {
  const tier = computeTier(decision.confidence);
  const status = applyGuardrails(decision, sellerPolicy, tier);
  // guardrails can override tier to 'escalate' regardless of confidence
  return { ...decision, tier, status };
}

// Confidence -> tier mapping (spec §§1,7)
function computeTier(confidence: number): ConfidenceTier {
  if (confidence >= 97) return 'auto_execute';
  if (confidence >= 90) return 'one_tap';
  if (confidence >= 75) return 'review';
  return 'escalate';
}

// Guardrail check: can override any tier to 'escalate'
function applyGuardrails(
  decision: Omit<Decision,'tier'|'status'>,
  policy: SellerPolicy,
  tier: ConfidenceTier
): DecisionStatus {
  const isGuarded = isPersonImpacting(decision) ||
                    isCrossAuthority(decision) ||
                    isPolicyViolating(decision, policy) ||
                    isAboveCap(decision, policy);
  if (isGuarded) return 'escalated';
  if (tier === 'auto_execute') return 'auto_executed';
  return 'pending';
}
```

**Critical rule:** no domain module, no agent seeder, and no UI component may implement routing logic. The only call site is `routeDecision`. This is the single most important structural constraint in the build.

### 3.3 The Landed-Margin engine

```typescript
// src/lib/landedMargin.ts

interface RateConfig {
  commission_rate:    number;    // by category, e.g. 0.08
  collection_rate:    number;    // illustrative, e.g. 0.02
  fixed_fee:          number;    // INR, e.g. 35
  gst_on_fees_rate:   number;    // 0.18
  tcs_rate:           number;    // e.g. 0.01
  tds_rate:           number;    // e.g. 0.01
  returns_risk_rate:  number;    // e.g. 0.05 for the category
  working_capital_rate_annual: number;  // e.g. 0.12
  payment_cycle_days: number;    // e.g. 14
}

function computeLandedMargin(
  selling_price:      number,
  dim_weight_kg:      number,
  shipping_zone:      number,    // 1-6
  ad_spend:           number,
  storage_cost:       number,
  config:             RateConfig,
  provenance_overrides?: Partial<Record<string, InputProvenance>>
): LandedMarginBreakdown { ... }
```

The engine must be pure (no side effects, no store reads), deterministic, and tested with at least 3 representative SKU/zone combinations before any domain module uses it. The spec's requirement that "breakdowns tie out to the paisa" is a test assertion, not a guideline.

### 3.4 The Ledger

```typescript
// src/data/ledger.ts

// Append-only in practice; never delete entries.
// Actual delta is null until the relevant order/payout event resolves.
const ledger: LedgerEntry[] = [];

function appendLedgerEntry(entry: Omit<LedgerEntry, 'actual_delta' | 'precision_pct' | 'resolved_at'>): void
function resolveEntry(decision_id: string, actual_delta: number): void
function getLedgerForSeller(seller_id: string): LedgerEntry[]
```

Seed at least 30 resolved entries (predicted + actual within 5%) and 10 pending entries. The Owner's P&L view and the Wins surface read directly from the ledger.

### 3.5 The review-first evidence drawer

This is a shared UI component, not a per-module reimplementation.

```
src/components/drawer/
  EvidenceDrawer.tsx          -- the right-hand panel, takes a Decision prop
  EvidenceSection.tsx         -- renders evidence[] items
  OptionSelector.tsx          -- renders ranked options with landed-margin deltas
  ApproveBar.tsx              -- Approve / Deny / Override with optional override_reason
  LedgerCard.tsx              -- predicted-vs-actual for resolved decisions
  ConfidenceBadge.tsx         -- tier badge (auto / 1-tap / review / escalate)
```

The drawer receives a `Decision` object and calls the router's `executeDecision(decisionId, action, userId)` on CTA. It never knows which agent generated the decision. This is the "review-first" doctrine expressed as an architectural constraint: the drawer is the single execution point for every human action in the system.

### 3.6 Build order for the spine (must complete before §9 step 1 is "done")

```
Task S1: TypeScript types (Decision, LandedMarginBreakdown, SellerPolicy, etc.)
  Effort: M -- Dependency: none
  DoD: tsc --noEmit passes; all key types exported from src/types/index.ts

Task S2: Landed-Margin engine (pure function + unit tests)
  Effort: M -- Dependency: S1
  DoD: computeLandedMargin(1999, 0.5, 3, 200, 50, defaultConfig) === 
       { net_landed_margin: X, ... } with all fields summing correctly;
       3 test cases green

Task S3: routeDecision + applyGuardrails
  Effort: S -- Dependency: S1
  DoD: confidence=98 + no guardrails -> auto_executed;
       confidence=98 + isPersonImpacting -> escalated;
       confidence=80 -> pending (review); confidence=60 -> escalated

Task S4: Zustand store scaffold (slices: decisions, sellers, orders, ledger, ...31 domain slices)
  Effort: M -- Dependency: S1
  DoD: store hydrates from seed; any component can read any slice without prop drilling

Task S5: Seed file structure (see §5 below)
  Effort: L -- Dependency: S1, S2
  DoD: seed produces internally consistent data; cross-links reconcile (see reconciliation check)

Task S6: EvidenceDrawer + ApproveBar
  Effort: M -- Dependency: S1, S3, S4
  DoD: opening any seeded Decision renders options with landed-margin delta; 
       Approve mutates status in store + appends ledger entry

Task S7: App shell (nav, persona switcher, Decision Terminal rail, route skeleton)
  Effort: M -- Dependency: S4, S6
  DoD: all 31 module routes registered and reachable (may render placeholder content);
       persona switcher changes visible surface; Decision Terminal shows live queue count
```

**The spec's §9 step 1 is done when all 7 of these tasks are green, not when the shell renders.**

---

## 4. State machines

Mental model principle 17 is the load-bearing principle for this domain. Complexity stays in code, not in people's heads.

### 4.1 Order lifecycle state machine

```
States:
  new           -> confirmed                        (action: confirm; guard: stock >= qty)
  confirmed     -> packed                           (action: pack; side-effect: invoice + label generated)
  packed        -> ready_to_ship (RTS)              (action: manifest; side-effect: AWB assigned + stock decremented)
  ready_to_ship -> shipped                          (action: handover_to_courier)
  shipped       -> out_for_delivery (OFD)           (action: courier_update)
  out_for_delivery -> delivered                     (action: courier_update; side-effect: payout_eligible = true)
  
  -- cancellation paths (guarded)
  new | confirmed -> cancelled_by_seller            (guard: not yet manifested)
  new | confirmed | packed -> cancelled_by_buyer    (guard: not yet shipped)
  any -> cancelled_by_platform                      (guard: any state, platform only)
  
  -- post-delivery
  delivered -> return_requested                     (action: buyer_initiates; guard: within return window)
  return_requested -> return_in_transit             (action: courier_pickup)
  return_in_transit -> return_received              (action: warehouse_scan)
  return_received -> return_resalable               (guard: QC pass; side-effect: restock + payout reversal path)
  return_received -> return_damaged                 (guard: QC fail; side-effect: SPF claim eligible)
  
  -- RTO path
  shipped | out_for_delivery -> rto_initiated       (action: courier NDR exhausted)
  rto_initiated -> rto_in_transit                   
  rto_in_transit -> rto_received                    (side-effect: payout reversal + restocking decision)
```

**Implementation:** encode as a transition table, not a switch statement.

```typescript
// src/lib/orderStateMachine.ts

type OrderState = 'new' | 'confirmed' | 'packed' | 'ready_to_ship' | 'shipped' |
                  'out_for_delivery' | 'delivered' | 'cancelled_by_seller' |
                  'cancelled_by_buyer' | 'cancelled_by_platform' |
                  'return_requested' | 'return_in_transit' | 'return_received' |
                  'return_resalable' | 'return_damaged' |
                  'rto_initiated' | 'rto_in_transit' | 'rto_received';

type OrderAction = 'confirm' | 'pack' | 'manifest' | 'handover_to_courier' |
                   'courier_update_ofd' | 'courier_update_delivered' |
                   'cancel_seller' | 'cancel_buyer' | 'cancel_platform' |
                   'initiate_return' | 'courier_pickup_return' |
                   'warehouse_scan_return' | 'qc_pass' | 'qc_fail' |
                   'ndr_exhausted' | 'rto_courier_pickup' | 'rto_warehouse_scan';

interface Transition {
  from:       OrderState | OrderState[];
  action:     OrderAction;
  to:         OrderState;
  guard?:     (order: Order, store: StoreState) => boolean;
  sideEffect?: (order: Order, store: StoreState) => void;
}

const TRANSITIONS: Transition[] = [
  {
    from: 'new', action: 'confirm', to: 'confirmed',
    guard: (o, s) => s.inventory[o.sku_id].available >= o.qty,
    sideEffect: (o, s) => { s.inventory[o.sku_id].reserved += o.qty; }
  },
  {
    from: 'confirmed', action: 'pack', to: 'packed',
    sideEffect: (o, s) => { generateInvoice(o, s); generateLabel(o, s); }
  },
  // ... all transitions
];

// The only function that may change order state
function transition(
  order: Order,
  action: OrderAction,
  store: StoreState
): { success: boolean; error?: string; newOrder?: Order } {
  const t = TRANSITIONS.find(t =>
    (Array.isArray(t.from) ? t.from : [t.from]).includes(order.status) &&
    t.action === action
  );
  if (!t) return { success: false, error: `Action '${action}' not valid in state '${order.status}'` };
  if (t.guard && !t.guard(order, store)) return { success: false, error: 'Guard condition not met' };
  t.sideEffect?.(order, store);
  return { success: true, newOrder: { ...order, status: t.to } };
}
```

**UI enforcement:** the action buttons on an order detail card are derived from `getAvailableActions(order.status)` -- a pure function returning the actions valid in the current state. Illegal transitions are never rendered, not just disabled. This is how doctrine stays honest through the UI.

### 4.2 Seller status state machine

```
States:
  onboarding -> active                  (guard: onboarding checklist 100% + go-live gate)
  active -> at_risk                     (guard: any health metric breaches threshold)
  at_risk -> active                     (guard: metric recovered within remediation window)
  at_risk -> suspended                  (guard: metric breach sustained + platform action)
  suspended -> active                   (guard: reinstatement approved)
  active | at_risk -> holiday           (guard: ≥2 days advance notice + caps observed)
  holiday -> active                     (guard: holiday period ends)
  active | at_risk -> store_off         (guard: explicit seller action; stronger than holiday)
  store_off -> active                   (guard: seller re-enables)
```

Side effects on suspension: event eligibility = false, payout holds = true, listing visibility = false. These are not separate flags; they are derived from seller status and must be computed consistently across every surface.

### 4.3 Claim window enforcement

The spec requires claim windows to be enforced (block out-of-window). This is a guard, not a UI hint.

```typescript
// src/lib/claimEligibility.ts
const CLAIM_WINDOWS = {
  damaged_return:    7,   // days from return received
  short_delivery:   15,   // days from delivery
  lost_in_transit:  30,   // days from expected delivery
  weight_dispute:   45,   // days from shipment
} as const;

function isClaimEligible(claimType: ClaimType, referenceDate: string): boolean {
  const days = CLAIM_WINDOWS[claimType];
  return differenceInDays(new Date(), new Date(referenceDate)) <= days;
}
```

The claim form must call `isClaimEligible` before rendering the file button. Out-of-window: show the window, the reference date, and the "closed" state -- not a silent failure.

---

## 5. Seeding architecture

**This is the hardest data problem in the build.** The spec's cross-link requirement -- "an order ties to its payout breakdown ties to a ledger entry ties to the Owner P&L" -- means seed data cannot be generated module by module. A module-by-module approach produces payout records that don't reconcile to orders, P&L rows that don't match the ledger, and inventory counts that don't match order history.

### 5.1 Seed as a single typed dependency graph

```
src/data/
  seed/
    sellers.ts          -- 3 sellers with tier, health, status
    skus.ts             -- 50+ SKUs per seller, varied quality scores, some blocked
    orders.ts           -- 200+ orders; generated FROM skus + sellers; every lifecycle state
    inventory.ts        -- DERIVED from orders (reserved = confirmed+packed; available = total - reserved)
    payouts.ts          -- DERIVED from orders (one payout record per settled order)
    ledger.ts           -- DERIVED from decisions (30 resolved, 10 pending)
    decisions.ts        -- seeded Decision objects; confidence/tier assigned by routeDecision()
    claims.ts           -- derived from orders (return_damaged, rto_received orders)
    reconciliation.ts   -- derived from payouts + orders
    // ... etc.
  
  index.ts              -- exports the assembled store; the Zustand store hydrates from this
```

**The dependency order is the build order for seed data:**
1. Sellers (no dependencies)
2. SKUs (depends on: sellers, categories)
3. Orders (depends on: SKUs, sellers; generates: invoice IDs, AWB numbers, IST timestamps)
4. Inventory (derived from orders: available = total - reserved - shipped_not_returned)
5. Payouts (derived from orders: one settlement record per delivered/returned order)
6. Decisions (generated from SKUs + orders + inventory; passed through routeDecision())
7. Ledger (derived from decisions: predicted = option.predicted_delta; actual filled for resolved)
8. P&L (derived from ledger + payouts: net landed margin per seller)
9. Claims (derived from orders with return_damaged status)
10. Reconciliation view (derived from payouts + orders + disputes)

**Reconciliation check (run before committing seed):**

```typescript
// src/data/seed/validate.ts
function validateSeedConsistency() {
  for (const order of orders.filter(o => o.status === 'delivered')) {
    const payout = payouts.find(p => p.order_id === order.id);
    assert(payout, `No payout record for delivered order ${order.id}`);
    
    const computed = computeLandedMargin(
      order.selling_price, order.dim_weight_kg,
      order.shipping_zone, order.ad_spend,
      order.storage_cost, getRateConfig(order.seller_id, order.category)
    );
    assert(
      Math.abs(computed.net_landed_margin - payout.net_payout) < 1,
      `Payout mismatch for order ${order.id}: computed ${computed.net_landed_margin}, seeded ${payout.net_payout}`
    );
  }
  
  for (const seller of sellers) {
    const ledgerTotal = getLedgerForSeller(seller.id)
      .filter(e => e.actual_delta !== null)
      .reduce((sum, e) => sum + e.actual_delta!, 0);
    const plTotal = getOwnerPnL(seller.id).total_net_margin;
    assert(Math.abs(ledgerTotal - plTotal) < 10, `P&L does not reconcile for seller ${seller.id}`);
  }
}
```

Run `validateSeedConsistency()` at startup in dev mode. If it throws, the seed is broken and the app should not start -- not fail silently.

### 5.2 What to seed across the three sellers

| Seller | Tier | Status | Key states to cover |
|---|---|---|---|
| Seller A (Meera's store) | Gold | active | Healthy: 20+ clean orders, active campaigns, positive ledger, a holiday marked, a current FBF inbound |
| Seller B (Arjun's store) | Silver | at_risk | Account health breach: elevated RTO rate; a payout on hold; an open high-value claim; 2 suppressed listings; a weight-discrepancy dispute in progress |
| Seller C (demo/tour) | Bronze | onboarding | 60% onboarding checklist; simulates the new-seller flow; KYC pending verification; no orders yet |

This three-seller spread is the minimum to demonstrate the persona switcher meaningfully and to show that account health gates real things (Seller B cannot participate in the next marketplace event; payout holds visible in finance view).

### 5.3 Indian-context seed specifics

- Timestamps: all in IST (UTC+5:30); order timestamps spread across last 60 days with realistic patterns (weekday peaks, weekend dips)
- Amounts: INR with paise precision; use realistic Indian marketplace price points (Rs.199, Rs.599, Rs.1,299, Rs.2,999 etc.); lakh/crore formatting in display layer
- IDs: GSTIN format (e.g. 27AAACM0001A1Z5 for Maharashtra); PAN format; UTR format (e.g. UTIB22150123456); AWB format (e.g. EKART-123456789); IRN format (64-char hex string)
- Names: Indian names (Priya Mehta, Rajesh Gupta, Anita Sharma for buyers; Meera Krishnan, Arjun Patel for sellers); mask buyer surnames to initial ("Rahul S.")
- Pincodes: real-format 6-digit pincodes (Mumbai 400001, Bangalore 560001, Delhi 110001, Chennai 600001) for serviceability display

---

## 6. File/module layout and the anti-stall strategy

### 6.1 The depth-tiering principle

The spec's §9 anti-stall warning is correct and deserves a concrete enforcement mechanism. The risk is: M6 (Order Management) has 15 distinct states and a complex UI, and a builder can spend 3 days on it before M9 (Returns) is even scaffolded.

**Depth tiers:**

| Tier | What it means | When to stop |
|---|---|---|
| T1: Shell | Route registered, page renders, nav link works | End of step 1 (spine) |
| T2: Live seed | Real seeded data renders; primary table/list/dashboard view working | End of the relevant domain step |
| T3: Core flow | The one flow that proves the domain works: e.g. M6 = confirm+pack+ship one order end-to-end | End of the relevant domain step |
| T4: Full surface | All states visible; all secondary flows; edge cases handled | Only after T3 for all modules in the domain is done |

**Rule:** Advance to T4 on a module only after all modules in the domain step reach T3. This prevents the anti-stall.

### 6.2 Proposed file layout

```
helm/
  src/
    types/
      decision.ts         -- Decision, LedgerEntry, LandedMarginBreakdown
      order.ts            -- Order, OrderState, OrderAction
      seller.ts           -- Seller, SellerStatus, SellerTier
      sku.ts              -- SKU, ListingStatus
      payout.ts           -- PayoutRecord, SettlementCycle
      claim.ts            -- Claim, ClaimType, ClaimStatus
      policy.ts           -- SellerPolicy, PolicyRule, Workflow
      user.ts             -- User, Role, Permission
      index.ts            -- barrel

    lib/
      landedMargin.ts     -- computeLandedMargin() pure function
      orderStateMachine.ts -- transition(), getAvailableActions()
      router.ts           -- routeDecision(), computeTier(), applyGuardrails()
      claimEligibility.ts -- isClaimEligible()
      formatting.ts       -- INR with lakh/crore; IST timestamps; paise precision
      sellerStatus.ts     -- deriveSellerStatus(), getStatusConstraints()

    data/
      seed/
        sellers.ts
        skus.ts
        orders.ts
        inventory.ts
        payouts.ts
        decisions.ts
        ledger.ts
        claims.ts
        ads.ts
        policies.ts
        users.ts
        support.ts
        validate.ts       -- validateSeedConsistency()
      index.ts            -- assembles and exports the full seed world

    store/
      index.ts            -- Zustand root store
      slices/
        decisions.slice.ts
        orders.slice.ts
        sellers.slice.ts
        inventory.slice.ts
        payouts.slice.ts
        ledger.slice.ts
        claims.slice.ts
        ads.slice.ts
        policies.slice.ts
        ui.slice.ts        -- persona, activeDrawer, activeSeller

    components/
      shell/
        AppShell.tsx        -- persistent nav, persona switcher, Decision Terminal rail
        Navigation.tsx
        PersonaSwitcher.tsx
        DecisionTerminalRail.tsx
      drawer/
        EvidenceDrawer.tsx
        OptionSelector.tsx
        ApproveBar.tsx
        LedgerCard.tsx
        ConfidenceBadge.tsx
      shared/
        INRAmount.tsx       -- lakh/crore formatting
        StatusBadge.tsx
        Timeline.tsx
        EmptyState.tsx
        LoadingState.tsx
        ErrorState.tsx

    pages/   (or app/ if using React Router v6 createBrowserRouter)
      today/              -- M2 + Operator home (Today AI surface)
      decisions/          -- Decisions queue + drawer
      studio/             -- M19 AI Cataloging Studio
      simulate/           -- Simulate surface
      growth/             -- Owner: Growth & P&L, Wins, Cash
      policy-engine/      -- Policy Engine + Workflow Composer
      console/            -- Platform Admin Console + Signal
      architecture/       -- Architecture diagram surface
      ask/                -- Ask copilot (shared pill; modal or drawer)
      -- domain modules --
      onboarding/         -- M1
      auth/               -- M20
      catalog/            -- M3, M4
      inventory/          -- M5, M21
      orders/             -- M6
      picking/            -- M7
      delivery-speed/     -- M8
      shipping-disputes/  -- M23
      returns/            -- M9
      claims/             -- M10
      payments/           -- M11
      tax/                -- M22
      financing/          -- M28
      health/             -- M12
      compliance/         -- M30
      reviews/            -- M24
      brand/              -- M26
      intelligence/       -- M27
      channels/           -- M31
      developer/          -- M29
      settings/           -- M16
      users/              -- M17
      support/            -- M18
      pricing/            -- M15, M25
      promotions/         -- M14
      ads/                -- M13

    App.tsx
    main.tsx
```

**31 modules map to ~25 page directories** (some modules co-locate naturally: M3+M4 in catalog/, M15+M25 in pricing/).

---

## 7. Technical risk register

```
Risk 1: Seed cross-link drift
  Likelihood: High (without the dependency graph approach)
  Impact if it materialises: High -- every cross-module view breaks (P&L does not match
    ledger; payouts do not match orders; inventory counts are wrong)
  Mitigation: validateSeedConsistency() at startup; build seed in dependency order;
    run the validation check after every seed edit
  Residual risk: Low if validation is in place
  Owner: builder (enforced at startup)

Risk 2: LandedMargin engine inconsistency across modules
  Likelihood: High (without a single source of truth)
  Impact if it materialises: High -- a pricing recommendation shows different net than
    the payout breakdown for the same order; destroys demo credibility
  Mitigation: single computeLandedMargin() in src/lib/; all modules import from there;
    no module may compute net margin inline. Test with 3 cases before any module uses it.
  Residual risk: Low if enforced

Risk 3: Router bypass -- modules implementing their own routing
  Likelihood: Medium (tempting shortcut under time pressure)
  Impact if it materialises: Medium-High -- doctrine guarantee breaks; a module auto-executes
    something it shouldn't; the Decisions queue has gaps
  Mitigation: routeDecision() is the only write path to decision.status; add a comment
    at the top of every agent seeder: "do not set decision.status directly -- use routeDecision()"
  Residual risk: Low

Risk 4: Anti-stall failure -- sinking into one domain
  Likelihood: Medium (M6 Orders and M11 Finance are both deceptively deep)
  Impact if it materialises: Medium -- demo has one polished module and 20 stubs; misses
    the "entire surface demonstrable" requirement
  Mitigation: depth-tier discipline (T1 all modules before T3 any); the §9 build order
    must be followed literally; stop at T3 before advancing a domain to T4
  Residual risk: Low if discipline holds

Risk 5: TypeScript type divergence between seed and component props
  Likelihood: Medium (large surface, many contributors of types over time)
  Impact if it materialises: Medium -- runtime errors in demo; components receive unexpected
    null fields
  Mitigation: strict: true in tsconfig.json; all seed data typed (no implicit any);
    barrel export from src/types/index.ts so all types come from one place
  Residual risk: Low

Risk 6: Zustand store growth / selector performance
  Likelihood: Low (31 slices but all in-memory; no async)
  Impact if it materialises: Low -- slow re-renders in the Decisions queue with 200+ decisions
  Mitigation: memoised selectors; Decision Terminal rail subscribes only to its slice;
    virtualize the Decisions queue list if > 50 items visible
  Residual risk: Low

Risk 7: Indian locale formatting inconsistency
  Likelihood: Medium (easy to inline format in components)
  Impact if it materialises: Low-Medium -- Rs.10,00,000 appears as Rs.1,000,000 in some
    views; breaks the Indian-marketplace credibility requirement
  Mitigation: single INRAmount component and formatINR() utility; lint for raw .toLocaleString()
    calls on INR amounts
  Residual risk: Low if enforced
```

---

## 8. What is genuinely hard vs. mechanical

### Genuinely hard (requires design decisions, not just code)

| Problem | Why it is hard | Where the hard part lives |
|---|---|---|
| Seed cross-link consistency | 10 entity types with bidirectional dependencies; one wrong reference breaks multiple surfaces | src/data/seed/validate.ts |
| LandedMargin engine correctness | Paisa-precision arithmetic across 11 cost components; provenance tagging; commission varies by category | src/lib/landedMargin.ts + test cases |
| Order state machine + side effects | 16+ states; side effects are cross-domain (confirm -> inventory; ship -> manifest + stock; delivery -> payout-eligible) | src/lib/orderStateMachine.ts |
| Router guardrail completeness | The spec's guardrail list (person-impacting / cross-authority / policy-violating / above-cap) must be enumerated exhaustively; any gap means the doctrine breaks silently | src/lib/router.ts + applyGuardrails() |
| EvidenceDrawer as a universal component | Must render intelligently for 11 different agent types (Listing vs Finance vs NDR evidence look nothing alike) without becoming agent-specific | src/components/drawer/ |

### Mechanical (tedious but not architecturally risky)

| Problem | Why it is mechanical |
|---|---|
| 31 module page scaffolds | Each is a list/detail/action pattern; boilerplate after the first 3 are built |
| Indian locale seed data | Typing IST timestamps, GSTIN formats, INR amounts -- tedious, not hard |
| Onboarding flow (M1) | Multi-step form with progress tracking; well-understood pattern |
| Notification center | Read/unread state on a list; nothing novel |
| Most of M20 (Auth/Integrations) | Seeded flows that render static success/failure states |

### Realistic effort read

The honest answer is that this is a 3-4 week build for a disciplined single builder who knows the stack.

- Week 1: Spine (S1-S7) + domain steps 2+3 (Listing + Orders) to T3 -- the most critical AI surfaces are alive
- Week 2: Pricing/Finance (the landed-margin engine earns its keep) + Returns/Claims + Inventory
- Week 3: Health/Compliance + remaining operational modules (M24, M26-M31, M16-M18) to T2/T3
- Week 4: Seed richness pass; AI surfaces (Today, Decisions queue, Ask, Simulate, Console) to full depth; the Owner P&L/Wins/Cash surfaces

The constraint is discipline, not complexity. The builds that stall do so because M6 absorbs week 1 alone. The depth-tier rule exists to prevent that.

---

## 9. Future-proofing notes

The three most likely real extensions after the portfolio demo:

1. **Real agent calls (LangGraph swarm):** The Decision object is already the contract. Adding real agents means replacing seeded Decision objects with live-generated ones from an agent call. Nothing in the UI changes. The `src/data/decisions.ts` seeder is the adapter boundary.

2. **Real landed-margin rate inputs (actual marketplace API):** The `RateConfig` is already a configurable object. Swapping illustrative defaults for real rates from a marketplace API requires changing one function call (`getRateConfig()`), not 31 modules.

3. **Real order/payout data (marketplace webhook integration):** The Zustand store hydrates from `src/data/seed/index.ts`. Replacing that with a real API call requires changing the hydration layer, not the component layer.

The architectural decision that enables all three: **the seeder is an adapter, not the app.** Components never read directly from seed files; they read from the Zustand store. The store hydration source is replaceable.

---

## Technical feasibility verdict: GREEN

Buildable as specced with the architecture above. The surface is large but tractable. The three risks that would make this YELLOW are:
- Seed cross-links breaking (mitigated by validateSeedConsistency())
- LandedMargin engine diverging across modules (mitigated by single source of truth)
- Router bypass under time pressure (mitigated by architectural constraint)

With these three mechanisms in place from day one, the build is GREEN.

---

## P0/P1 contributions

### P0 -- Before scaffolding begins

**P0-1: Build the spine before any module (S1-S7 as a sequential block).**
The spec's §9 step 1 is incomplete as written. "Working decision-loop skeleton" requires the Decision type, router, landed-margin engine, ledger, and EvidenceDrawer to all be done and tested before any domain module is added. If a builder scaffolds M6 before the Decision type is stable, the order module will define its own fields and the types will diverge. The spine is a hard prerequisite, not a parallel track.

**P0-2: Seed must be built as a typed dependency graph with validateSeedConsistency() before the first domain module.**
If any module is seeded independently, cross-link reconciliation will fail. The validation function must throw at startup if payouts do not reconcile to orders or if the P&L does not reconcile to the ledger. This is not a "nice to have" -- it is what makes the demo credible when a reviewer drills from a Decisions queue item into its ledger entry into its payout breakdown.

**P0-3: routeDecision() is the only write path to decision.status -- enforce as an architectural rule before any agent seeder is written.**
Every agent seeder (the 11 agents in the spec) that generates Decision objects must call routeDecision() to assign tier and status. This must be documented in a comment at the top of src/lib/router.ts and verified during the spine build. A seeder that hardcodes `status: 'auto_executed'` without calling the router is a doctrine violation.

**P0-4: Vite + React + TS + Tailwind + Zustand is the stack -- confirm and scaffold before any product work.**
The stack decision must be locked at session start. Mixed signals between the workspace CLAUDE.md (Next.js) and the owner's recent demos (Vite) create scaffolding confusion. The recommendation is Vite; commit to it and run `npm create vite@latest helm -- --template react-ts` before the first component is written.

### P1 -- Before the relevant domain step

**P1-1 [before step 2 -- Listing domain]: M19 Studio's "dimensions from a photo" is the spec's most prominent AI demo point.** Seed at least 5 SKUs with L x B x H and weight_class populated from a "photo analysis" seeded Decision (confidence 89%, tier: one_tap). The dimension values must feed directly into computeLandedMargin() for those SKUs. If they are seeded as static fields without the Decision provenance, the AI claim is hollow.

**P1-2 [before step 3 -- Orders]: The order state machine transition table must be complete and tested before M6 is built.** M6's UI derives its available action buttons from getAvailableActions(). If the transition table is incomplete, illegal actions will render. Write the full TRANSITIONS array and a test that covers: confirm->pack->RTS->shipped->delivered; cancel at each pre-ship state; the return path; the RTO path.

**P1-3 [before step 4 -- Pricing]: The sale-event simulation in M14 is the spec's most complex financial flow.** It requires: a list of nominated SKUs, the event discount %, computeLandedMargin() called per SKU at the discounted price, a projected GMV lift (from the seeded elasticity model), and a net margin delta summed across SKUs. Build a thin simulation engine (src/lib/simulate.ts) with a seeded elasticity table before M14 is scaffolded. Without this, the "full sale-event simulation" is just a rendered number, not a computed one.

**P1-4 [before step 5 -- Finance]: The payout reconciliation view's credibility depends entirely on the seed validation in P0-2.** Before building M11, run validateSeedConsistency() for the full set of delivered orders and confirm every payout record reconciles. Build the reconciliation view only after this passes.

**P1-5 [general]: IST timestamps and INR formatting must come from src/lib/formatting.ts from day one.** Inline formatting in components (new Date().toLocaleString('en-IN')) will produce inconsistencies. The formatINR() and formatIST() utilities must be in place before any component renders a money amount or a timestamp.
