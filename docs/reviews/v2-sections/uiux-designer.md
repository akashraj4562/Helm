# UX Designer Review -- Helm v2 Delta

**Reviewer:** Senior UX Designer (Product Staff)
**Spec reviewed:** `docs/SPEC-V2-DELTA.md` (v2 delta against shipped v1)
**Review date:** 2026-06-23
**Scope:** v2 NEW concepts only -- phantom/Reliable-ATP viz; IPOR + Promise-Fallout; integrity verdict in the drawer; reversibility signal; 1P/3P/MaaS top-bar switching; §12 growth surfaces (Selection, Playground, Re-engagement, Provenance, SHI/Segmentation). Does not re-review v1.

---

## 0. Starting point

v1 shipped with: `tokens.css` (dark design system with routing-tier and measured/projected semantic tokens), `EvidenceDrawer` (review-first, fused evidence, confidence-gated footer), `GroupedList` (collapsible tier-summaries), and `AppShell` (left nav of AI surfaces + 31 collapsed module groups; top-bar View-as persona/seller + RBAC; right Decision Terminal rail).

The v2 delta lands on top of a complete, dense, shipped product. The failure mode for v2 is **accretion without integration** -- adding new badges, new columns, new tab panels, and new switchers that each make sense individually but collectively push the product past the cognitive-load threshold for an ops user resolving a Decisions queue under time pressure.

This review treats integration density as the primary lens.

---

## 1. The phantom / Reliable-ATP visualization -- the signature new data viz

This is the most important new pattern in v2. The formula is:

```
Reliable_ATP = Raw_ATP - QC_hold - Damaged_blocked - Reserved
             - Raw_ATP x feed_age_risk(source)
             - Raw_ATP x (1 - fulfilment_rate(source))
             - Scarcity_reserve
phantom = Raw_ATP - Reliable_ATP
```

The user needs to grasp at a glance: (a) how much of what they think they have is real, (b) where the gap is coming from, and (c) whether it is growing (drift). Two surfaces require this: **M5 Inventory** and the **Decision Terminal rail**.

### 1.1 The Inventory row pattern (M5)

The current M5 GroupedList card face shows SKU + stock count + reorder status. The new pattern replaces the single stock number with a raw-vs-reliable split, and adds a drift indicator.

Proposed anatomy for the M5 card face:

```
+----------------------------------------------------------------+
| [SKU icon]  Kurta Neck Design - Blue (SKU-2291)               |
|                                                                |
| Stock    [===========================------]  340 / 412        |
|          Reliable ATP (340)    Phantom (72)                    |
|          [drift: +12 in 24h arrow-up-warning]                 |
|                                                                |
| Reorder threshold: 80 units   [Review reorder >]              |
+----------------------------------------------------------------+
```

**The bar is the primary element.** A horizontal stacked bar (not a number pair) reads fastest at a glance because the ratio is spatial, not arithmetic. The bar uses two tokens from the existing system:

- Reliable ATP fill: `--auto` (#2bd07a) -- the reliable portion, green, "safe to sell"
- Phantom fill: `--escalate` (#f1556c) -- the phantom portion, red, "do not promise this"

This re-uses the routing-tier palette rather than inventing new colors, which is correct doctrine: same semantic meaning (auto = safe, escalate = problem) applied to a new surface.

**The drift indicator** sits below the bar: a small arrow icon + delta + time window.

- Phantom growing: `arrow-up` in `--review` (#f5a623) + "72 phantom (+12 in 24h)"
- Phantom stable: no indicator (do not badge the absence of a problem)
- Phantom shrinking: `arrow-down` in `--auto` -- QC throughput is catching up; show briefly

The drift indicator is Tier C (uncertain/consequential) treatment per the existing mark-doubt-not-AI doctrine: amber dot only when it matters, invisible when it does not.

**Tapping the bar** opens the EvidenceDrawer with a new "Phantom breakdown" section:

```
+-- Phantom Breakdown (72 units) -------------------------+
| [M] QC hold (returns awaiting inspection)   +31        |
| [M] Damaged / blocked units                 +18        |
| [M] Reserved (campaign pool)                +14        |
| [P] Feed age risk (stale 3PL feed, 6h old)   +9 *     |
| [P] Fulfilment-rate shortfall (FC-3, 82%)    +0 *     |
|                                                         |
| Drift: +12 units in last 24h (QC backlog growing)      |
| Source auto-downgrade threshold: 15% (current: 18%)    |
| [!] FC-3 feed is above auto-downgrade threshold        |
|     [Review source downgrade >]                        |
+---------------------------------------------------------+
```

The [M]/[P] labels match the existing evidence-drawer pattern exactly. Feed age risk and fulfilment-rate shortfall are projected (model outputs from the reliability formula); QC hold, damaged, reserved are measured facts. No new visual vocabulary is introduced.

### 1.2 Decision Terminal rail addition

The existing Terminal rail shows "auto-executing now / needs human / recently verified." The phantom signal belongs in the Terminal as a live stock-health indicator, not as a full module drill-down.

Proposed addition to the rail KPI strip (bottom of the Terminal):

```
| GMV (7d):       Rs 4.2L  (+8%)                         |
| Decisions:      287 auto  6 pending                     |
| Phantom stock:  14% of raw ATP  [drift: stable]         |
| IPOR:           91.2%  [target: 95%]                    |
```

- Phantom % > 20%: `--review` color + "Review inventory"
- Phantom % > 35%: `--escalate` color + "High phantom -- promise risk" + routes to M5
- IPOR < 95%: `--review` color (same threshold as the spec's Account Health gate)
- IPOR >= 95%: `--auto` color, no further indicator

This is two new rows on the Terminal, both reusing existing token + chip patterns. No new component required.

### 1.3 What NOT to do

Do not add a separate "Phantom dashboard" or a phantom chip on every SKU card across the product. The phantom signal belongs in exactly two places: the M5 inventory row (where action is taken) and the Terminal rail (ambient awareness). Adding it to the Decisions card face or the Listing module would be accretion.

---

## 2. IPOR + Customer-Promise-Fallout (M12)

IPOR (Inventory Perfect-Order Rate = fulfilled-as-promised / accepted) is the new headline promise-integrity metric. Customer-Promise-Fallout attributes each cancellation/return to a mechanism: phantom-stock / QC-blocked / source-OOS / oversell / stale-feed / promise-date-miss.

### 2.1 Where IPOR lives

IPOR is the NSM for promise integrity. It belongs in three places in the existing layout:

1. **Today surface** -- as a headline KPI strip entry alongside GMV and Decisions count
2. **M12 Account Health** -- as the top scorecard metric, replacing or joining the current health score
3. **Decision Terminal rail** -- already specified in section 1.2 above

The value renders as a percentage with a trend arrow and a 7-day sparkline (single-line, 60px wide, using the existing `--auto` / `--review` token palette):

```
IPOR    91.2%   [7d sparkline declining]   [target: 95%]
```

When IPOR is below target, the Decisions queue auto-generates a Promise Integrity review card (same format as existing Decisions cards), routed as REVIEW, with the Fallout breakdown pre-populated.

### 2.2 The Promise-Fallout lens -- GroupedList reuse

The Fallout lens is a new view within M12. It does NOT need a new component. It maps directly onto the existing GroupedList pattern with one new grouping dimension: **attribution mechanism**.

```
+-- Customer Promise Fallout (last 7d) -----------------------+
| 23 failures   Rs 4.8L at risk   IPOR: 91.2%  [target 95%] |
+------------------------------------------------------------+

[v] Phantom stock (8 failures)    Rs 2.1L    [Preventable]
    +-- SKU-2291 Kurta Blue    3 cancellations   Rs 0.8L    --+
    | Mechanism: raw stock counted, QC hold not subtracted    |
    | Churn exposure: 2 first-time buyers (Rs 0.4L LTV risk) |
    | Preventability: YES -- Reliable ATP would have blocked  |
    | [Review ATP config >]                                   |
    +----------------------------------------------------------+
    [show 7 more]

[v] Stale feed (7 failures)       Rs 1.6L    [Preventable]
[>] Source OOS (4 failures)       Rs 0.7L    [Not preventable]
[>] Promise date miss (3 failures) Rs 0.3L   [Preventable]
[>] QC blocked (1 failure)         Rs 0.1L   [Preventable]
```

**The three new fields on each card:** mechanism attribution (plain-language label), first-time-buyer churn exposure (Rs LTV-loaded, projected, with dashed-underline treatment), and preventability flag.

**The preventability flag** is a badge on the group header: `[Preventable]` in `--review-bg` / `--review` for preventable failures; no badge for non-preventable (do not badge the absence of a bad signal). This follows the existing routing-chip pattern -- same visual grammar, new semantic content.

**Churn exposure** is a projected value (the LTV calculation is a model output). It renders in `--text-dim` / `--projected` with dashed underline and a "Why this number?" tooltip. The existing Tier-B treatment handles it without new components.

### 2.3 Cognitive load check

The Fallout view adds three data points per row (mechanism + churn exposure + preventability) on top of the existing card pattern. That is within Miller's Law (7 +/- 2) for a data-dense ops product IF the card face uses progressive disclosure: the mechanism label is the face; churn exposure and preventability are visible on expand (the existing GroupedList tier-2 card pattern). Do not surface all three on the collapsed group header -- show only the mechanism label and the Rs impact. Churn and preventability appear on card expand.

---

## 3. The integrity verdict in the EvidenceDrawer

The integrity verdict fuses: serialized flyer scan history (M6) + packing-video analysis result (Vision) + ROBD inspection result (M9) + L/B/H verification at pick (M7). This is the new §10 output for any shipment/return that goes through the full First-Mile integrity chain.

### 3.1 Where it lives

The integrity verdict is a new section in the existing EvidenceDrawer, not a standalone component. It appears in Returns/Claims decisions and in any M6/M7/M10 routing decision. The drawer already has sections for Recommendation, Evidence, Options, Landed Margin, Routing History. The integrity verdict is a new **Section 2a** inserted between the Recommendation and the general Evidence grid:

```
+-- SECTION 2a -- INTEGRITY VERDICT (48px header) -------------+
|                                                              |
|  [CLEAN / MISMATCH / FRAUD RISK]  verdict chip              |
|                                                              |
|  Serial flyer        [MATCHED]   Scan #FS-44821             |
|  Packing video       [MATCHED]   Item, qty, condition OK    |
|  ROBD inspection     [CLEAN]     Resalable; no damage noted |
|  L/B/H verification  [MATCHED]   Catalog: 32x22x8cm        |
|                                                              |
|  Combined confidence: 94%                                    |
|  Auto-process eligible: YES  (all 4 signals clean)          |
|                                                              |
|  [view serial scan log]  [view packing video clip]           |
+--------------------------------------------------------------+
```

**Three verdict chip states:**
- `CLEAN` -- all four signals agree, `--auto-bg` / `--auto` green -- auto-process eligible
- `MISMATCH` -- one or more signals disagree, `--review-bg` / `--review` amber -- route to review
- `FRAUD RISK` -- packing video shows empty box or wrong item + serial/ROBD both flag, `--escalate-bg` / `--escalate` red -- escalate

The four signal rows use a simple checkmark/cross icon + one-line label. They do not expand further -- the drawer is not the place for the full packing video; the "view packing video clip" link routes to M10 Claims or M9 Returns where the media is embedded.

**Auto-process eligible** is shown only when verdict is CLEAN and confidence >= 97%. This is the trigger for the "auto-process clean ROBD" guardrail in the spec. The drawer makes the auto-process reason transparent before it fires.

### 3.2 Component reuse

The integrity verdict section is a new content block, not a new component type. It is composed from existing atoms: verdict chip (reuses routing chip pattern with new labels), signal row (reuses [M]/[P] row from evidence grid), confidence % (same `--type-mono-sm` treatment). No new visual vocabulary.

### 3.3 The FRAUD RISK escalation path

When verdict is FRAUD RISK, the drawer footer changes from the standard `Approve / Deny / Override` grid to:

```
[Deny claim 1fr]   [Escalate to fraud 1fr]
```

Two-button grid (`repeat(2, 1fr)`) instead of three, because Override is not semantically meaningful for a fraud escalation. This is the only drawer footer variant added in v2. The existing `mode` prop on `EvidenceDrawer` gains a new value: `mode: 'integrity-fraud'` that renders this footer variant.

---

## 4. Reversibility signal on decisions

The spec mandates a reversibility tag on every Decision object, with one-way doors always routing to human review regardless of confidence.

### 4.1 The signal anatomy

The reversibility signal must communicate one bit of information: is this action reversible or not. It must do this without badging everything, because the majority of decisions (auto-repricing, restock within cap, fill attribute) are reversible and should not carry a warning marker.

**Principle: mark the one-way door, not the open door.**

Implementation:

- **Reversible decisions:** no visual marker on the card face or drawer header. Reversibility is the default, unmarked state.
- **One-way-door decisions:** a single icon + label in the drawer header, adjacent to the routing chip:

```
+-- DRAWER HEADER (48px, sticky) -----------------------------+
| [Domain icon]  Exclude SKU-2291 from ATP              [X]  |
| [REVIEW chip -- amber]   [conf: 82%]   [ONE-WAY DOOR icon] |
+------------------------------------------------------------+
```

The one-way-door icon is a simple lock icon (existing in most icon libraries, no new icon needed). It is 16px, `--review` color (amber), immediately adjacent to the routing chip. On hover/tap: tooltip "This action cannot be undone automatically. Review carefully before approving."

On the Decisions queue card face: the one-way-door lock icon appears at the trailing edge of the card face, 16px, `--review` color. One icon. No additional text on the card face.

**What qualifies (per the spec's guardrails):**
- Excluding stock from ATP
- Seller payout-penalty policy
- Store offline / holiday mode
- Bulk SKU deactivation
- Floor/policy breach decisions
- Accept dispute resolution

**What does NOT get the icon (reversible):**
- Repricing within band
- Restock within cap
- Attribute fill
- Q&A answer
- NDR reattempt
- SPF filing under cap

This is a small set of one-way-door decisions per session. The lock icon will appear rarely, which preserves its signal value. If it appeared on most decisions, it would become wallpaper -- the same failure mode as badging AI on every value.

### 4.2 The "never auto-act" enforcement in the routing layer

One-way doors that would have reached >= 97% confidence (and would otherwise auto-execute) must be visually distinguished from other REVIEW-routed decisions on the Decisions queue. They get the lock icon AND the routing chip changes from `REVIEW` (amber) to `ONE-WAY DOOR` (amber, but with lock icon inline in the chip):

```
[ONE-WAY DOOR icon  REVIEW]   82%
```

This tells the operator at a glance: this is not here because confidence is < 97%; it is here because it cannot be auto-executed regardless of confidence. That distinction prevents the operator from wondering why a high-confidence item is in the review queue.

---

## 5. Tenant / 1P-3P / MaaS switching in the top bar

v1 has two switchers in the top bar: persona (Operator/Owner/Platform-Admin) and seller (SellerA/SellerB/SellerC). v2 adds: seller type (1P vs 3P) and tenant (which MaaS tenant this session belongs to). That is four dimensions competing for the same header real estate.

### 5.1 The v1 top-bar review

The v1 switcher occupies top-right:

```
[View as: Operator -- Meera -- SellerA v]   [avatar]
```

Adding 1P/3P and tenant into the same control would produce:

```
[View as: Operator -- Meera -- SellerA (3P) -- TenantX v]   [avatar]
```

This is 50+ characters in a dropdown trigger. It fails: the label becomes unreadable on a laptop-width viewport, and it mixes four conceptually distinct dimensions into one control.

### 5.2 Recommended restructure

**Separate the top-bar into two logical controls, not one:**

Control A -- Tenant context (leftmost, wider trigger, only visible when MaaS is active):
```
[TenantX logo / name v]
```
This control only appears when the session is a MaaS tenant context. For a direct marketplace session (1P or 3P), it is hidden entirely. The MaaS tenant selector is a dropdown showing all tenants with their branding + a "marketplace direct" option at the top.

Control B -- Identity context (existing View-as location, restructured):
```
[Operator -- Meera -- SellerA  [3P badge]  v]
```

The seller type (1P/3P) becomes a small inline badge inside the existing View-as trigger. It is a 2-character label (`1P` or `3P`) in `--type-label` style (11px, letter-spaced) rendered in `--text-mute` -- visible but not loud. It is part of the seller identity, not a separate dimension.

**Restructured View-as dropdown:**

```
+--- Context ------------------------------------------+
| TENANT (MaaS only -- hidden for direct)              |
|  [TenantX]  active                                   |
|  [TenantY]  switch                                   |
|  [Marketplace direct]  switch                        |
|                                                      |
| PERSONA                                              |
|  [O] Operator (Meera -- day-to-day ops)     active  |
|  [O] Owner (Arjun -- principal)                      |
|  [O] Platform Admin / KAM                            |
|                                                      |
| SELLER (current persona)                             |
|  [.] SellerA -- 3P -- Gold -- Healthy      active   |
|  [.] SellerB -- 1P -- Silver -- At-risk              |
|  [.] SellerC -- 3P -- Bronze -- Payout hold          |
+------------------------------------------------------+
```

**What changes:**
- Seller type (1P/3P) is shown in the seller row, not as a separate dimension
- Tenant is a section within the same dropdown, shown only for MaaS sessions -- not a second trigger
- No new control is added to the top bar; the existing trigger is extended

**What stays the same:**
- The persistent bottom-left chip (v1 pattern) shows the full current context: "Operator / Meera / SellerA [3P] / TenantX" -- one ambient signal, never in the way
- The full-width top accent bar color changes on persona switch (same as v1)

### 5.3 Cognitive load check

The dropdown groups (Tenant / Persona / Seller) follow the existing Jakob's Law pattern: the sections are recognizable from v1; the only addition is the Tenant section which appears only when relevant. The dropdown does not grow in complexity for non-MaaS sessions.

**Per-tenant policy awareness:** When a MaaS tenant is active, the Policy Engine and confidence gates silently apply the tenant's configuration. The operator does not need a persistent indicator of which policy set is active -- this is ambient, not foregrounded. If a decision is routed differently than expected due to tenant policy, the routing section of the EvidenceDrawer shows "Policy: TenantX-RepricingV2" (existing routing section, one field change). No new UI.

---

## 6. The §12 growth surfaces

Six new surfaces. Cognitive load risk is high: the existing nav already has 31 modules + 10 AI surfaces. The growth layer must not add six top-level nav items.

### 6.1 Navigation placement

All six §12 surfaces hang under the existing **Growth & P&L** AI surface nav item. In v1, "Growth & P&L" was a persona-gated (Owner) surface. In v2, it becomes a section with sub-surfaces:

```
+-- AI SURFACES (always expanded) -----+
|  Today                               |
|  Decisions       [47]                |
|  Ask                         [pill]  |
|  Studio                              |
|  Simulate                            |
|  v  Growth (Owner)                   |  <- expands in-place
|       P&L                            |
|       Selection                      |
|       Playground                     |
|       Re-engagement                  |
|       Provenance                     |
|       Segmentation / SHI             |
|  Policy Engine   (Owner/Admin)       |
|  Console         (Admin only)        |
```

Growth becomes a collapsible group within the AI surfaces section (same expand behavior as the Operations domain groups). Six sub-items, all gated to Owner (and some to Admin for Segmentation/SHI). On first visit to Growth, the default landing is P&L -- the existing surface. The new sub-surfaces are discoverable but not forced.

### 6.2 Selection (§12A)

This is a market-intel surface: what to add, search-volume vs live listings (selection saturation), whitespace recommendations, one-click listing creation, Selection Agent.

**Pattern reuse: this is the Simulate surface applied to catalog decisions.** The layout follows the existing Simulate surface anatomy: an input panel (goal/category/market parameters) on the left 40%, a result panel on the right 60% with a GroupedList of opportunities ranked by impact. The Selection Agent result is a GroupedList where each group is a whitespace category, each card is a recommended SKU/category, and the card CTA is "Create listing" which routes to the Studio (M19) with the recommendation pre-populated.

The key new element is the **selection-saturation indicator**: a ratio of search volume to live listings. This renders as a compact bar (same stacked-bar pattern as the phantom viz, but using `--accent` for demand and `--auto-bg` for supply coverage). High demand + low coverage = whitespace = green opportunity signal. No new component: the phantom bar component from M5 is the same bar with different tokens.

One-click listing creation routes to the Studio M19 with fields pre-populated from the Selection Agent output. This is a navigation action with a state handoff -- the Studio already handles pre-populated fields from Vision. The handoff is a URL parameter or Zustand store write, not a new flow.

### 6.3 Re-engagement (§12C)

Drop-off capture + cross-device resume + agent completes stalled tasks.

**Pattern reuse: this is the existing "View record" auto-executed drawer variant applied to stalled tasks.** The Re-engagement surface is a GroupedList where groups are workflow drop-off points (Onboarding / Catalog / Promotions / etc.), and each card is a stalled task with a "Resume" CTA that deep-links to the exact step.

The "resume from exact point" UX is the Onboarding resumable checklist pattern (already built in M1) generalized to every workflow. The deep-link is a URL with step state -- existing React Router / Zustand capability.

The "agent completes/pre-stages stalled tasks" card routes to the EvidenceDrawer with mode `auto-executed` -- the agent has pre-filled fields; the seller reviews and approves, same as any auto-executed decision. No new pattern.

### 6.4 Provenance / Trust (§12D)

Immutable provenance record per order, warranty automation, "Absolute Quality" metric. RFID and blockchain flagged as production concerns.

This surface is a read-heavy, low-interaction audit trail. It belongs inside the existing M10 Claims / M9 Returns module as a new tab, not as a standalone Growth sub-surface. The provenance record is the append-only ledger displayed per order -- the same ledger pattern already specified in v1, surfaced per-order in a timeline view.

**Recommended IA change:** Move Provenance from the Growth nav into the order detail view (accessible via "View provenance record" link from the M6 order detail). The customer-facing "Marketplace Guarantee" badge is a listing-level attribute surfaced in Studio (M19). Neither needs a dedicated nav item in Growth.

If the owner wants a Provenance surface in Growth as a portfolio piece, it should be a "Provenance Explorer" that queries the ledger across orders with a filter by SKU/date/seller -- structurally identical to the M11 Payouts reconciliation view. Reuse the three-tier list.

### 6.5 SHI + Segmentation (§12F)

Seller Happiness Index (SHI) and segmentation/cohorting belong in Console (Platform Admin view), not in the Growth sub-nav under Owner. The SHI is a platform-operator metric (how are sellers doing as a population?) not a seller-facing metric (how am I doing?).

**Recommended placement:** SHI and segmentation move to Console, as new tabs alongside the existing KAM + Signal + IPOR-per-tenant views. The Seller P&L / unit-economics view (also §12F) stays in Growth under Owner -- it is seller-facing.

The SHI 0-100 score renders as a gauge + distribution histogram (showing the spread of scores, not just the average -- per the spec's doctrine "tracked by distribution not just average"). The gauge reuses the confidence % gradient from `tokens.css` (error at 0, review at 50, auto at 85+). The histogram is a 20-bar sparkline. Both are compact enough for a Console tab sub-panel.

### 6.6 Seller Playground -- the hardest new IA (§12B)

The Playground is the most complex new surface in v2: pick a goal (profit/revenue), build a listing cohort, mix multiple recommendations (price/selection/speed/quality/returns/ads), see combined inter-linked impact over time, goal-seek, dip-alerts.

This is a multi-variable interactive simulator layered on top of the existing Simulate surface. The v1 Simulate is a single-scenario war room (one event, one set of assumptions). The Playground is a multi-scenario, multi-lever sandbox.

#### 6.6.1 Layout

The Playground is a three-panel layout on desktop (the only v2 surface that needs desktop-first treatment -- a multi-variable sim is not usable on a 375px screen; it collapses to a step-by-step flow on mobile):

```
+------------------------------------------------------------+
| PLAYGROUND HEADER                                          |
| Goal: [Profit v]    Cohort: [My active listings v]        |
| Time horizon: [30 days v]   [Run simulation]              |
+------------------------------------------------------------+
|                   |                  |                    |
|  LEVERS PANEL     |  IMPACT CANVAS   |  GOAL TRACKER     |
|  (280px)          |  (flex, center)  |  (280px)          |
|                   |                  |                    |
|  -- Active levers |  Combined-impact |  Target: +Rs 2.4L |
|  [] Price         |  chart (GMV +    |  Current path:    |
|     -3% on 12 SKU |  units + margin  |  Rs +1.9L (-21%) |
|                   |  over 30d)       |                    |
|  [] Selection     |                  |  Dip alert:       |
|     +4 new SKUs   |  [M] / [P]       |  Day 7-10: margin |
|                   |  legend inline   |  dip expected     |
|  [] Ads           |                  |                    |
|     +Rs 4,200/wk  |  Assumption list |  [Goal-seek]      |
|     ACoS 18%      |  (collapsible)   |  [Save scenario]  |
|                   |                  |  [Route to        |
|  [+ Add lever]    |                  |   Decisions]      |
|                   |                  |                    |
+-------------------+------------------+--------------------+
```

**Levers panel (left, 280px):** A list of active levers, each as a toggle + compact summary. Adding a lever opens an inline config (not a modal) that expands within the levers panel. Maximum 5 levers active at once (Miller's Law -- beyond 5 inter-linked variables the user loses the ability to reason about causality). A "6th lever" triggers a warning: "Adding more levers reduces simulation accuracy. Consider running separate scenarios." This is Hick's Law applied to the simulation itself.

**Impact canvas (center, flexible):** The combined-impact chart shows projected GMV, units, and margin over the time horizon as a stacked area chart with measured baselines and projected additions color-coded using existing `--measured` and `--projected` tokens. Dip alerts are `--review` vertical bands on the chart at the affected days. Every data point in the chart is a projected value (dashed treatment on the chart line, per v1 doctrine).

The "Route to Decisions" CTA packages the recommended levers as a Decision card and sends it to the Decisions queue -- same structure as a Simulate-proposed decision in v1. Same drawer, same approval flow. The Playground output IS a Decision; it does not bypass the review-first doctrine.

**Goal tracker (right, 280px):** Shows the current-path gap to the stated goal in Rs. Goal-seek inverts the simulation: "I want +Rs 2.4L -- what lever combination gets me there?" The goal-seek result highlights the two or three lever changes with the highest leverage (reusing the causal-systems leverage ranking concept from the org's methodology). It does not output a probability cloud or a range -- it outputs a deterministic "if you do X+Y, you reach the goal" in line with the spec's "deterministic numbers, never ranges" doctrine.

#### 6.6.2 The Assumptions panel

Every Playground simulation output inherits the v1 Simulate surface's Assumptions panel: collapsible, pre-expanded on first view, each input tagged [M] or [P], with a confidence note: "Screening-grade. Key uncertainty: returns rate assumed 8% -- varies 4-14% in this category." This was specified as a v1 P1 and is mandatory for the Playground.

#### 6.6.3 Mobile behavior

On mobile (< 768px), the Playground becomes a sequential step-by-step flow:
Step 1: Set goal + cohort + horizon.
Step 2: Add levers (one at a time, each on its own card).
Step 3: View summary result (GMV / margin / goal gap in a compact stack).
Step 4: Route to Decisions or save.

The three-panel layout collapses to a linear wizard. This is a mobile degradation, not a redesign -- the full Playground is a desktop-class tool.

---

## 7. The single design decision to lock before building the v2 delta

**Lock the phantom stacked-bar as the canonical raw-vs-reliable visualization pattern before any v2 module is built.**

This is the one pattern that is genuinely new in v2 (v1 has no partial-fill bar). It will appear in M5, the Decision Terminal, and potentially in the Playground and Selection surfaces. If it is not canonicalized before the first use, each module will implement a different bar: some with two fills and a gap, some with a number pair, some with a single progress bar. By the time M5, the Terminal, and Playground are built, there will be three different interpretations of the same concept.

The lock requires:
1. A `<ReliabilityBar>` component in the shared component library (not a module-specific implementation) accepting `rawAtp: number`, `reliableAtp: number`, `drift?: number`, `driftDirection?: 'up' | 'down' | 'stable'`
2. The bar's two fills hardwired to `--auto` (reliable) and `--escalate` (phantom) -- same semantic as routing tiers
3. The drift indicator canonicalized as described in section 1.1 -- arrow icon + `--review` color only when phantom is growing
4. The "Why this number?" tooltip (tap/click on phantom fill) wired to the EvidenceDrawer with the Phantom Breakdown section spec'd in section 1.1

Everything else in v2 reuses existing patterns. The phantom bar is the only new visual primitive -- and it must be locked before the first module touches it.

---

## Issue log

**Issue 1 -- IPOR on Today: placement conflict with existing KPI strip**
Severity: Major
Heuristic: Cognitive load / information hierarchy
Observed: Today's v1 KPI strip already shows GMV, Decisions count, and at-risk alerts. IPOR + phantom % are both proposed additions.
Problem: Adding two more KPIs to Today's strip pushes it past 5 primary data points, the Miller's Law limit for ambient scanning.
Recommendation (P1): Today shows IPOR only when it is below target (95%). Above target, it is invisible on Today (it lives in M12 and the Terminal). Same rule for phantom %: surface on Today only when phantom > 20%. This is the mark-doubt-not-AI principle applied to KPIs -- show the number when it demands attention, hide it when it does not.

**Issue 2 -- Reversibility lock icon: new icon not in v1 system**
Severity: Minor
Heuristic: Consistency (Jakob's Law)
Observed: v1 tokens.css does not specify an icon library.
Problem: The lock icon for reversibility needs an icon. If the builder picks a lock from a different icon library than the existing domain icons, there will be a visual inconsistency.
Recommendation (P1): Specify the icon library (Lucide or Heroicons -- both are common in Vite/React/Tailwind stacks) as a project-wide constraint in CLAUDE.md before v2 build begins. Lock icon is `lock` in Lucide, `LockClosedIcon` in Heroicons. One choice, applied everywhere.

**Issue 3 -- Playground on mobile: the step-by-step flow is not specified**
Severity: Major
Heuristic: Mobile-first
Observed: The Playground three-panel layout is desktop-first. Mobile behavior is not specified in the spec.
Problem: The spec's general mobile-first requirement applies. A builder who sees a three-panel desktop layout will either (a) render it unmodified on mobile (broken), or (b) collapse everything into a single scroll (unusable for a multi-lever sim).
Recommendation (P1): The step-by-step mobile flow described in section 6.6.3 of this review must be in the Playground component spec before build. It is the mobile variant; the desktop is the enhancement.

**Issue 4 -- Provenance as a Growth sub-surface adds nav weight without user need**
Severity: Minor
Heuristic: IA / progressive disclosure
Observed: §12D puts Provenance in the Growth nav.
Problem: Provenance is a read-heavy audit trail. Sellers do not navigate to it as a growth action -- they access it when they have a dispute or want to verify an order. A Growth nav item implies a growth action; the mismatch will confuse sellers.
Recommendation (P1): Move the provenance record into the order detail view (M6) as a "Provenance" tab, and surface the "Absolute Quality" metric in the existing Account Health scorecard (M12). The "Marketplace Guarantee" badge belongs in Studio (M19) as a listing attribute. Remove Provenance from the Growth nav sub-items.

**Issue 5 -- SHI distribution histogram: no chart component in v1**
Severity: Major
Heuristic: Consistency / mark-doubt-not-AI
Observed: The spec says SHI is "tracked by distribution not just average." A histogram requires a chart component. v1 has no chart components -- all data is text + badges.
Problem: If the builder introduces a chart library only for SHI, it will look different from the rest of the product. If they skip the histogram and render only the average, the distribution insight is lost.
Recommendation (P1): Define the histogram as a micro-chart (20-bar sparkline, max 120px wide, using CSS grid + div fills in `--auto`/`--review`/`--escalate` colors) that does not require a chart library. Same technique as a confidence % bar. This is buildable with the existing stack and design tokens.

---

## UX Designer verdict: CONDITIONAL PASS

The v2 delta is design-coherent with v1. The new concepts -- phantom/Reliable-ATP, IPOR, integrity verdict, reversibility, 1P/3P/MaaS switching -- all have natural homes in the existing EvidenceDrawer, GroupedList, and Terminal rail patterns. No new foundational component is needed except `<ReliabilityBar>`. The §12 growth surfaces are the risk area: without IA discipline, they add six nav items and three new chart patterns to a product that is already at the cognitive-load ceiling for an ops tool.

The Playground is the hardest IA problem in the delta. Its three-panel layout is defensible on desktop; it needs a specified mobile degradation before build.

The tenant/1P-3P switcher is a top-bar accretion risk that can be contained by absorbing seller type into the existing View-as dropdown rows rather than adding a new trigger.

---

## P0/P1 contributions

**P0-1 [Lock `<ReliabilityBar>` before any v2 module is scaffolded]**
The phantom stacked-bar is the only genuinely new visual primitive in v2. Lock it as a shared component -- `rawAtp`, `reliableAtp`, `drift`, `driftDirection` props; `--auto` / `--escalate` fills; `--review` drift indicator -- before M5, the Terminal, Playground, or Selection touches it. One canonical implementation prevents three module-specific variants that diverge by module 3. This is the single design decision to lock before v2 build begins.

**P0-2 [EvidenceDrawer: add integrity verdict section + `mode: 'integrity-fraud'` footer variant]**
The integrity verdict (serial + video + ROBD + L/B/H) is a new Section 2a in the existing EvidenceDrawer component. The FRAUD RISK path adds a `repeat(2, 1fr)` footer variant (Deny / Escalate). Both changes are in one component file. Build before M9/M10 returns/claims work begins in v2-B.

**P0-3 [Top-bar switcher: absorb 1P/3P + tenant into existing View-as dropdown before V2-C]**
Do not add a new top-bar trigger for tenant or seller type. The View-as dropdown gains a Tenant section (visible only for MaaS sessions) and seller rows gain a 1P/3P inline badge. This must be designed and implemented before V2-C (1P/3P/MaaS scope chunk) is built, or each chunk will independently modify the top bar and produce a drift.

**P1-1 [Playground mobile step-by-step flow specified before build]**
The Playground's three-panel desktop layout must have a documented mobile degradation (four-step wizard, per section 6.6.3) before the component is implemented. Without it the mobile render will be either broken or missing.

**P1-2 [IPOR + phantom % on Today: conditional display only when below target]**
IPOR appears on Today only when < 95% target. Phantom % appears on Today only when > 20%. Above those thresholds, both live in M12 and the Terminal only. Prevents Today's KPI strip from exceeding the Miller's Law 5-item limit.

**P1-3 [Provenance: move from Growth nav to M6 order detail + M12 + Studio]**
Remove Provenance from the Growth sub-nav. Place the provenance record as a tab in M6 order detail. Place "Absolute Quality" metric in M12 Account Health scorecard. Place "Marketplace Guarantee" badge in Studio M19 listing attributes. This reduces the Growth nav from 6 sub-items to 5 and puts provenance where users will actually look for it.

**P1-4 [SHI + Segmentation: move from Growth to Console]**
SHI and seller segmentation/cohorting are platform-operator metrics. Move them to Console (new tabs alongside KAM + Signal). Seller P&L stays in Growth under Owner. This prevents the Owner persona from seeing platform-level cohort data that is not actionable at the seller level.

**P1-5 [Icon library: specify one before v2 build, lock in CLAUDE.md]**
The reversibility lock icon, the drift arrow, and the integrity verdict icons all require a named icon library. Specify Lucide or Heroicons in CLAUDE.md before v2 build begins. One library. No mixing.

**P1-6 [SHI histogram: micro-chart without external chart library]**
The SHI distribution histogram is a 20-bar CSS sparkline using div fills in existing routing tokens, max 120px wide. No chart library. Specify this before Console SHI tab is built.
