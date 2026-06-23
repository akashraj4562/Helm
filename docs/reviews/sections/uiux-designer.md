# UX Designer Review -- Helm Seller Portal Spec

**Reviewer:** Senior UX Designer (Product Staff)
**Spec reviewed:** `docs/SPEC-HELM.md`
**Review date:** 2026-06-22
**Scope:** Design system definition · Evidence drawer anatomy · Progressive disclosure · IA/navigation · Two switchers · Decision Terminal rail · Uniform action grids · Empty/loading/error · Mark-doubt-not-AI · ₹/number formatting as a shared primitive

---

## 0. The single biggest design risk in this spec

There is no host product to mirror. That is the structural difference between Helm and every other project in this org: CORTEX mirrors a Flask/Vanilla JS codebase; SmartFleet mirrored a Tailwind/shadcn system; DeciOps mirrored its own prior screens. Here, the builder picks the stack and the visual language from scratch. Without a locked design system defined before the first component is written, 31 modules built over multiple sessions will drift -- palette variants, inconsistent spacing, card faces that carry different information patterns, and a Decisions drawer that looks different from the Returns drawer. Akash will judge the rendered screen first. Drift is the failure mode.

This review therefore opens with the design system specification. Everything else in the review assumes the system defined in Section 1.

---

## 1. Design system -- lock before scaffolding (P0)

### 1.1 Doctrine statement

Helm is an AI-native operations product for Indian marketplace sellers. The design language must read as **dense-but-legible** (not sparse/consumer), **trustworthy-not-clever** (confidence numbers and rupee figures carry real decisions), and **fast-to-scan** (operators are resolving a Decisions queue under time pressure). The reference archetype is Linear's information density applied to a finance/ops context -- not a consumer marketplace or a SaaS marketing site.

Four non-negotiable tenets, in order:

1. **Hairlines over shadows.** Borders (1px, semantic gray) separate panels. No drop-shadows on cards or drawers -- they add visual noise and imply elevation where there is none. The evidence drawer slides in over the content; it uses a left-border accent (routing-color-coded), not a shadow. Exception: the floating Ask pill uses a 2px border + subtle background, never a shadow.
2. **8-pt grid, no exceptions.** Every spacing value is a multiple of 8 (8, 16, 24, 32, 40, 48). Component internal padding: 16px standard, 24px large. Row height for list items: 48px minimum (touch target compliance). Cards: 24px internal padding.
3. **Uniform action grids.** Any set of actions on a surface -- drawer footer (Approve / Deny / Override), card action bar, filter pill group -- is laid out as `display: grid; grid-template-columns: repeat(N, 1fr)`. Never wrapping pills of mixed widths. Never flexbox that lets buttons vary by label length.
4. **Mark doubt, not AI.** The product is almost entirely AI-generated values. Badging "AI" on every number makes it wallpaper. Instead: **measured** values render in a neutral style; **projected** values carry a distinct treatment (see token table); genuinely uncertain or below-threshold values carry the visual uncertainty marker. High-confidence auto-executed items render plain. The signal is uncertainty and consequence, not provenance.

### 1.2 Token table

All tokens below are specified as CSS custom properties. The builder locks these in `src/styles/tokens.css` or equivalent before writing a single component.

#### Color

| Token | Value | Semantic use |
|---|---|---|
| `--color-bg-base` | `#0F1117` | App background (dark-mode primary -- see note) |
| `--color-bg-surface` | `#1A1D27` | Card / panel surface |
| `--color-bg-elevated` | `#22263A` | Drawer surface, modals |
| `--color-bg-input` | `#2A2E40` | Input fields |
| `--color-border-subtle` | `#2E3245` | Panel dividers, card hairlines |
| `--color-border-default` | `#3D4260` | Input borders, table rows |
| `--color-border-strong` | `#5B6080` | Active input, focus ring |
| `--color-text-primary` | `#E8EAF0` | Body text, labels |
| `--color-text-secondary` | `#9AA0B8` | Metadata, timestamps, secondary labels |
| `--color-text-tertiary` | `#606680` | Disabled, placeholder |
| `--color-text-inverse` | `#0F1117` | Text on accent-colored fills |
| `--color-accent-primary` | `#4F6EF7` | Primary CTAs, active nav, focus accent |
| `--color-accent-secondary` | `#7C3AED` | Secondary actions |
| `--color-success` | `#22C55E` | Positive delta, growth, confirmed |
| `--color-success-subtle` | `#14532D` | Success chip background |
| `--color-warning` | `#F59E0B` | At-risk, SLA-approaching, caution |
| `--color-warning-subtle` | `#451A03` | Warning chip background |
| `--color-error` | `#EF4444` | Breached, failed, negative delta |
| `--color-error-subtle` | `#450A0A` | Error chip background |
| `--color-neutral` | `#6B7280` | Inactive, auto-executed (settled), info |

**Note on dark mode choice:** An ops tool used on desktop in a warehouse/office environment. Dark mode reduces fatigue on dense data screens, matches the "terminal" aesthetic the spec calls for in the Decision Terminal, and is the natural choice for a product whose design archetype is Linear / Vercel dashboard. Light mode is not the right call for 31 data-dense modules. Lock this at scaffold; do not offer a theme toggle in v1.

#### Semantic color -- the critical sub-set

These must never be improvised per-component. They are looked up from the token table, not invented.

| Semantic purpose | Token to use |
|---|---|
| **Measured** fact (real data) | `--color-text-primary` -- no extra treatment |
| **Projected** value (model output, forecast) | `--color-text-secondary` + `--color-border-default` dashed underline |
| **High-confidence auto-executed** | `--color-neutral` -- muted, settled |
| **Uncertainty marker** (confidence below threshold, needs human) | `--color-warning` dot + value in `--color-text-primary` |
| **Routing: auto-execute** | `--color-neutral` |
| **Routing: 1-tap assist** | `--color-accent-primary` |
| **Routing: review** | `--color-warning` |
| **Routing: escalate** | `--color-error` |
| **Approve action** | `--color-success` |
| **Deny action** | `--color-error` |
| **Override action** | `--color-warning` |
| **Positive ₹ delta** | `--color-success` |
| **Negative ₹ delta** | `--color-error` |
| **Confidence %** (displayed inline) | Gradient from `--color-error` (0%) to `--color-warning` (75%) to `--color-success` (97%+) via CSS `color-mix()` |

#### Typography

Helm's typographic spine is a single font family -- **Inter** (variable, covers all weights). No decorative font. Dense data tables need a monospaced variant for numbers: **JetBrains Mono** for ₹ amounts, confidence %, and timestamps only.

| Scale | Size / Weight / Line-height | Use |
|---|---|---|
| `--type-display` | 24px / 600 / 32px | Section headers (Today, Decisions) |
| `--type-heading-lg` | 18px / 600 / 28px | Card group headers, drawer title |
| `--type-heading-md` | 14px / 600 / 20px | Card face label, column headers |
| `--type-body-lg` | 14px / 400 / 22px | Body text, descriptions |
| `--type-body-sm` | 12px / 400 / 18px | Metadata, timestamps, secondary |
| `--type-mono-lg` | 14px / 500 / 20px (JetBrains Mono) | ₹ figures, percentages in data tables |
| `--type-mono-sm` | 12px / 400 / 18px (JetBrains Mono) | Inline ₹ in list rows, conf % |
| `--type-label` | 11px / 600 / 16px / letter-spacing: 0.06em | Status badges, routing chips |

#### Spacing (8-pt grid)

| Token | Value | Use |
|---|---|---|
| `--space-1` | 8px | Component internal tight spacing |
| `--space-2` | 16px | Standard internal padding |
| `--space-3` | 24px | Card padding, section gap |
| `--space-4` | 32px | Between distinct groups |
| `--space-5` | 40px | Section-level vertical rhythm |
| `--space-6` | 48px | Minimum row height, major section gap |

#### ₹ and number formatting -- a shared primitive

This is the most common source of inconsistency in Indian ops products. Define ONE formatter function and call it everywhere. Never format ₹ inline.

```
function formatINR(amount: number, precision?: 0 | 2): string
  -- < 1,000       →  "₹842"
  -- 1,000-99,999  →  "₹12,450"  (Indian comma grouping: 2-2-3)
  -- 1L-99L        →  "₹2.3L"    (1 decimal, drop ".0")
  -- 1Cr+          →  "₹4.1Cr"
  -- precision=2   →  always show paise (for payout reconciliation rows)
  -- negative      →  "-₹2.3L" (no brackets -- cleaner in tables)
  -- projected     →  append "*" or dashed-underline treatment (not both)
```

IST timestamps: `DD Mon YYYY, HH:MM IST`. "Today" and "Yesterday" replace the date when within 48h. Never show raw epoch or UTC.

Confidence %: always 0 decimal places. "93%" not "93.2%". Exception: the ledger predicted-vs-actual precision column (1 decimal).

### 1.3 The rule against drift

Lock a Storybook (or Ladle/Histoire) story for every base component before building the second module. Any component that does not have a story cannot be used in production -- the builder writes the story first. This is the single enforcement mechanism that prevents the palette/spacing drift that will otherwise appear by module 4 of 31.

---

## 2. The review-first evidence drawer -- the signature interaction

The drawer is the most important component in the product. It appears on Decisions (§4), on Returns (§4 returns agent), on any "View record" auto-executed item, on the Ask copilot result, and wherever the Simulate output routes a decision. Spec it once; implement it once; compose it everywhere.

### 2.1 Drawer anatomy

The drawer slides in from the right edge of the viewport at 480px wide on desktop. It does not push content -- it overlays with the left border accent at 4px (routing-color-coded). On mobile (< 768px), it is a full-screen bottom sheet.

```
+------------------------------------------+
| [4px routing accent border, left edge]   |
|                                          |
| DRAWER HEADER (48px, sticky)             |
| [Domain icon] [Decision title]   [X]    |
| [Routing chip: REVIEW]  [Conf: 84%]     |
|                                          |
| SECTION 1 -- RECOMMENDATION (16px pad)  |
| Short imperative sentence.               |
| Estimated impact: [+₹2.1L GMV/wk]       |
| Confidence: 84% (review threshold)       |
|                                          |
| SECTION 2 -- EVIDENCE (collapsible)     |
| Measured (M) vs Projected (P) grid:      |
| [M] Current price     ₹1,540            |
| [P] Buy-Box threshold ₹1,499 *          |
| [M] Units last 7d         342           |
| [P] Units at ₹1,499   +18% (411) *     |
| [M] Margin at ₹1,540   ₹142/unit       |
| [P] Margin at ₹1,499   ₹108/unit *     |
| [expand] Show all 11 inputs              |
|                                          |
| SECTION 3 -- RANKED OPTIONS             |
| Option 1: ₹1,499  [84% BB win] [RECO]  |
| Option 2: ₹1,519  [61% BB win]         |
| Option 3: Hold    [32% BB win]          |
|                                          |
| SECTION 4 -- LANDED MARGIN IMPACT       |
| At ₹1,499 vs current:                   |
| Selling price    -₹41/unit              |
| Commission        ₹0 change             |
| Shipping est.     ₹0 change             |
| Net margin       -₹34/unit              |
| +Units est.      +69 units/wk *         |
| Net GMV impact   +₹2.1L/wk *           |
| [M] = measured · [P*] = projected       |
|                                          |
| SECTION 5 -- ROUTING & HISTORY          |
| Routed: REVIEW (confidence 84%)          |
| Agent: Pricing  Policy: RepricingV2      |
| Last action: Auto-executed 3d ago       |
| View ledger entry >                      |
|                                          |
| DRAWER FOOTER (64px, sticky, 8-pt grid) |
| [Deny 1fr] [Override 1fr] [Approve 1fr] |
+------------------------------------------+
```

**Required content table:**

| Section | Required fields | Notes |
|---|---|---|
| Header | Decision title, domain icon, routing chip (color-coded), confidence % | Routing chip always visible -- tells user why this is in front of them |
| Recommendation | One-sentence imperative, total ₹ impact (projected), confidence % | No essay. Max 2 lines of text. |
| Evidence | Measured/projected labeled grid, ≥4 rows visible, expand for full set | Every projected value gets `*` dashed underline; measured renders plain |
| Ranked options | 2-3 options, each with ₹ value + key metric + RECO badge on top choice | Never more than 3 options (Hick's Law) |
| Landed margin impact | Per-unit breakdown: selling price, commission, shipping, net margin, unit-volume delta, net GMV delta | Must tie out to the paisa; projected items marked |
| Routing + history | Confidence %, routing reason, agent, policy name, last action, "View ledger entry" link | Source of auditability |
| Footer actions | Approve / Deny / Override as `repeat(3, 1fr)` grid | Always this order, left to right; never single-action |

### 2.2 View-record variant (auto-executed items)

When confidence >= 97% and the item was auto-executed, the same drawer opens but:
- The routing chip reads "AUTO-EXECUTED" in `--color-neutral`
- The footer is replaced by a single read-only banner: "Executed [timestamp] by Pricing Agent. [View ledger entry]"
- No Approve/Deny/Override
- All evidence sections are identical -- the user can see exactly what the agent saw and why

This is the governance surface. It must show everything the approval-path drawer shows; hiding evidence for auto-executed items would defeat the "visible + explainable" mandate of the Decision Terminal.

### 2.3 Ask-copilot-proposed-decision variant

When Ask surfaces a proposed decision (§4: "Which orders breach cutoff -- prioritize them"), it routes the result into the same drawer, pre-populated with the agent's recommendation. The header carries an additional badge: "Proposed via Ask". Footer actions are identical. The evidence sections show exactly what the recommendation is grounded in.

### 2.4 Implementation note

The drawer is one component: `<EvidenceDrawer>`. It accepts a `Decision` object (defined in the shared decision schema, §2 of SPEC) and a `mode: 'review' | 'auto-executed' | 'ask-proposed'`. It renders identically across all 11 agent domains. The only thing that changes is the routing accent color (mapped from the decision's `routing` field). Build it in Step 1 (the shell + spine pass) -- not when you reach the Pricing domain.

---

## 3. Progressive disclosure for scale -- the shared list pattern

The spec mandates seeding: "a couple hundred orders... returns and claims at various stages... reconciling completed + pending payout cycles... live ad campaigns." At 200+ items per list, a flat scroll is not a UI -- it is data dumped on a page. This section specifies the pattern that every high-volume list in the product inherits.

### 3.1 The three-tier list pattern

Every list surface (Decisions queue, Orders, Catalog, Returns, Claims, Payouts, NDR/RTO, Ads) follows this pattern:

**Tier 0 -- Surface summary bar (always visible, never hidden)**
A single sticky bar at the top of the list surface showing counts + the key number + worst status:

```
Decisions (47)   |  Needs you: 6   |  1-tap: 11   |  Auto-executed: 287   |  Impact: +₹18.4L/wk
```

For Orders:
```
Orders (214)   |  New: 23   |  At-cutoff-risk: 4   |  Dispatched: 87   |  RTO: 12
```

**Tier 1 -- Collapsible group summaries (collapsed by default except at-risk)**

Groups are defined by status or urgency. Each group header shows:
- Group name
- Item count
- The most important number for that group (₹ at risk, count breaching, time remaining)
- Worst status indicator (a colored dot)
- Expand/collapse chevron

At-risk/urgent groups open by default. Healthy/settled groups are collapsed by default.

```
[v] Needs review (6)    |  ₹4.2L at risk    [warning dot]    [Review all]
    [card] [card] [card]
    [card] [card] [card]
    -- only 6, no "show all" needed --

[>] 1-tap assist (11)   |  ₹1.8L opportunity  [accent dot]    [Approve all eligible]
[>] Auto-executed (287) |  +₹18.4L executed today  [neutral dot]
[>] Escalated (3)       |  Awaiting Operations Manager  [error dot]
```

**Tier 2 -- Card face (decision + one number)**

Each card face shows exactly two things: what the decision is, and its ₹ impact. Nothing else on the face. The second tap opens the evidence drawer (Tier 3).

```
+-------------------------------------------------------+
| [domain icon]  Reprice SKU-4421 to hold Buy-Box       |
| Pricing Agent   [REVIEW chip]   +₹2.1L/wk  [84%]    |
| [Review >]                                            |
+-------------------------------------------------------+
```

For Orders:
```
+-------------------------------------------------------+
| #ORD-78431  Rahul S.  [NEW]  Dispatching in: 1h 20m  |
| 3 items  ₹4,240   [Print label + manifest >]          |
+-------------------------------------------------------+
```

**Tier 3 -- Evidence drawer (one tap from any card)**

Spec'd in Section 2 above. This is always the third tap -- never surface everything on the card face.

### 3.2 Search + filter (1-tap access from surface summary bar)

Every list surface exposes:
- A search bar (full-width, opens on `Cmd+K` or tap-on-search icon; never visible by default -- saves vertical space)
- A filter row: maximum 4 filter chips visible by default (the 80% use cases); overflow in a "More filters" sheet
- A sort toggle (default: urgency/impact desc; alternatives: date, ₹, alphabetical)

Filter chips are `repeat(4, auto)` grid -- equal width across the 4 primary filters. Never wrapping.

### 3.3 Surface-specific notes

| Surface | Primary grouping | Key number on group header | Auto-open groups |
|---|---|---|---|
| Decisions | Routing tier (review / 1-tap / auto-exec / escalate) | ₹ impact or ₹ at risk | review, escalate |
| Orders | Status (new / at-risk / dispatched / delivered / RTO) | Count + time-to-cutoff for at-risk | new, at-risk |
| Catalog (M3/4) | Listing status (draft / QC pending / active / blocked) | Quality score for blocked group | blocked |
| Returns (M9) | Stage (requested / in-transit / received / settled) | ₹ in-transit, ₹ pending | requested, in-transit |
| Claims (M10) | Status (open / under review / accepted / rejected) | ₹ pending | open |
| Payouts (M11) | Cycle status (pending / processing / paid / disputed) | ₹ pending, ₹ in-dispute | disputed |
| NDR/RTO (M23) | Urgency (reattempt-due / in-transit / RTO-confirmed) | Count + RTO risk % | reattempt-due |
| Ads (M13) | Performance tier (high-ACoS / healthy / paused) | Total spend + ACoS | high-ACoS |

---

## 4. Navigation and information architecture -- 31 modules + 11 AI surfaces

The spec has 31 modules and ~11 AI surfaces. Naive enumeration of all 42 in a sidebar produces a list that is longer than the viewport on most laptops. The IA must reflect the product's actual identity: AI decision surfaces are primary; the 31 modules are the agents' tools and evidence.

### 4.1 Recommended IA -- AI-first, modules as domain sections

**Primary nav (left sidebar, persistent, ~220px):**

The sidebar is organized in two layers. Layer 1 is the AI-native surfaces -- the things the seller actually uses every session. Layer 2 is the operational modules, grouped by domain, collapsed by default.

```
+-- AI SURFACES (always expanded) -----+
|  Today                               |
|  Decisions       [47]                |
|  Ask                         [pill]  |
|  Studio                              |
|  Simulate                            |
|  Growth & P&L    (Owner only)        |
|  Policy Engine   (Owner/Admin)       |
|  Console         (Admin only)        |
+-- OPERATIONS (collapsed, domain groups) --+
|  > Catalog & Listings  [M3/4/19]     |
|  > Orders & Fulfilment [M6/7/8/23]   |
|  > Inventory & FBF     [M5/21]       |
|  > Pricing & Ads       [M13/14/15/25]|
|  > Returns & Claims    [M9/10]       |
|  > Finance & Payouts   [M11/22/28]   |
|  > Account Health      [M12/30]      |
|  > Customers           [M24]         |
|  > Brand & Channels    [M26/27/29/31]|
|  > Settings            [M16/17/18/20]|
|  > Onboarding          [M1]          |
+-- ADMIN (Admin persona only) --------+
|  Architecture                        |
|  Signal                              |
+--------------------------------------+
```

Counts (e.g. `[47]` on Decisions) are live badges. They appear only when there is something actionable -- 0-count surfaces show no badge.

**Domain group expand behavior:** Clicking a domain group expands it in-place to show its module list. The expanded state persists per-session. On first load, all domain groups are collapsed; the AI surfaces section is always open.

**The "build once, link" principle (§5 note on M2):** The Home Dashboard is NOT a navigation item. Today serves as the AI-native home for Operator; Growth & P&L serves as the Owner home. M2's classic dashboard summary is folded into both those surfaces as a sub-component. There is no separate "Dashboard" link in the nav.

### 4.2 Mobile nav

On mobile (< 768px), the left sidebar collapses to a bottom tab bar with 5 items: Today / Decisions / Ask / [Domain selector] / Profile. "Domain selector" opens a modal sheet with all 9 domain groups. The Decision Terminal rail is hidden on mobile and accessible via a floating button.

### 4.3 The Ask copilot pill

Ask is not a nav item to "visit" -- it is a persistent floating pill at the bottom-right of every screen (64px diameter, `--color-accent-primary` fill, with an accessibility label "Ask Helm"). On tap, it expands to a full-width input bar (bottom-anchored on mobile, top of viewport on desktop). It does not navigate away from the current screen. Results surface inline, or route to the evidence drawer if the result is a decision.

The Ask pill is the only element that uses a non-hairline treatment (2px border + subtle glow on hover) to ensure discoverability across all 31 surfaces.

### 4.4 What the IA solves

- A seller visiting for the first time lands on Today -- they immediately see what needs them, not a list of 31 modules
- An ops user drilling into an order goes: Decisions (or Today) → card → drawer → Approve. They never need to navigate to Orders separately unless they want to browse
- An owner goes straight to Growth & P&L -- their financial view of the business is the home
- A platform admin goes to Console -- their operational view of sellers is the home
- The 31 modules are always reachable via the Operations section but are not in the way for the 90% of sessions that go through the AI surfaces

---

## 5. The two switchers -- persona "View as" and RBAC role

These are two distinct concepts in the spec (§4). The spec is correct to keep them separate. The design risk is that two switchers in the same header region create confusion. The solution is **location separation** and **distinct visual treatment**.

### 5.1 "View as" persona switcher (top-right, always visible)

The persona switcher lives in the global header, top-right, adjacent to the user avatar. It is a dropdown trigger showing the current persona name + seller name.

```
+-----------------------------------------------------------+
| Helm logo    [Today]      ...nav...    [View as: Operator -- Meera -- SellerA v]  [avatar] |
+-----------------------------------------------------------+
```

On open, the dropdown shows:

```
+--- View as ---------------------------------+
| PERSONA                                     |
|  [O] Operator (Meera -- day-to-day ops)     |  <- active
|  [O] Owner (Arjun -- principal)             |
|  [O] Platform Admin / KAM                  |
|                                             |
| SELLER (current persona)                   |
|  [.] SellerA -- Healthy -- Gold             |  <- active
|  [.] SellerB -- At-risk -- Silver           |
|  [.] SellerC -- Payout hold -- Bronze       |
+---------------------------------------------+
```

**Frame-change signal:** When the persona changes, the entire product frame changes visually:
- A thin full-width top accent bar changes color: Operator = `--color-accent-primary` (blue) / Owner = `--color-accent-secondary` (purple) / Admin = `--color-warning` (amber)
- A non-dismissible banner appears below the header for 4 seconds: "Viewing as Arjun (Owner) -- SellerA" then fades to a small persistent chip at the bottom-left corner of the screen
- The primary nav reorganizes (AI surfaces appropriate to that persona surface; irrelevant surfaces are hidden, not greyed -- greyed items suggest they should be navigable but aren't)

The persistent chip at the bottom-left is the ambient "you are viewing as X" signal. It is always visible, non-intrusive, and tappable to switch again.

### 5.2 Seller-org RBAC role switcher (within-account, in Settings)

The RBAC role is NOT in the global header -- it lives in Settings > Users & Roles (M17). The current user's role is shown in the avatar dropdown (bottom of sidebar): "[User name] -- Operations Manager".

The distinction is:
- "View as" is a demo/exploration tool -- it changes your persona entirely, like putting on a different hat
- RBAC role is your actual permission set within the seller account -- it restricts what you can see and do

RBAC enforcement shows up as:
- Disabled actions (not hidden): a Catalog Manager sees the Pricing module but cannot edit prices -- the edit actions are disabled with a tooltip: "Requires Owner or Operations Manager role"
- Greyed nav items: Pricing & Ads is greyed out for a Catalog Manager, not hidden. They can see it exists, understand its scope, request access
- An audit-log entry on every role-restricted action attempted

**Why disabled (not hidden)?** Hiding creates confusion when a user is told to "go check the pricing tab" by their manager and cannot find it. Disabled + tooltip explains and educates. This follows the recognition vs. recall principle.

### 5.3 Avoiding confusion between the two

The two switchers are designed to be unmistakable:

| Dimension | "View as" persona | RBAC role |
|---|---|---|
| Location | Top-right header, always visible | Avatar dropdown + Settings > Users |
| Visual treatment | Named dropdown with persona description | Inline text in avatar dropdown |
| Effect | Whole product frame + color accent changes | Specific actions disabled |
| Who uses it | Demo / exploration / KAM reviewing a seller | Real operational permission control |
| How to signal | Persistent bottom-left chip changes | Disabled state + tooltip on restricted actions |

---

## 6. The Decision Terminal rail -- HQ-TV on every persona

The spec calls this a "rail" visible on every persona (§4: "visible, explainable, governable, executable"). A full-width bottom bar or a fixed right panel are the two viable options. Recommendation: **collapsible right rail at 280px**, collapsed to 48px icon strip by default.

### 6.1 Rail layout

```
[Collapsed: 48px strip]
[>] [Terminal icon]
    [live indicator dot]

[Expanded: 280px right panel]
+--- Decision Terminal -------------------+
| [dot] LIVE   2 auto-executing           |
|                                         |
| AUTO-EXECUTING NOW                      |
| Repricing SKU-4421 → ₹1,499  [Pricing] |
| Filing SPF #4892          [Returns]     |
|                                         |
| NEEDS A HUMAN NOW (2)                   |
| [!] RTO risk -- ORD-78431  [Review >]  |
| [!] Escalated claim #7821  [Review >]  |
|                                         |
| RECENTLY VERIFIED                       |
| SPF #4889 accepted ₹2,340  [Ledger >] |
| Restock SKU-2291 executed  [Ledger >] |
|                                         |
| [KPIs]                                  |
| GMV (7d):     ₹4.2L  (+8%)            |
| Decisions:    287 auto  6 pending      |
| Accuracy:     91% (ledger)             |
+--[Collapse <]---------------------------+
```

**Key design decisions:**

- The rail expands/collapses via a persistent trigger -- never auto-expands (it would cover content)
- "Needs a human now" items have `--color-warning` left accent -- they drill directly into the evidence drawer on tap
- "Auto-executing now" items are animated (a subtle progress indicator) -- gives the operator the sense of live activity without alarming them
- "Recently verified" is the ledger feed -- predicted-vs-actual shown inline (e.g., "SPF #4889 accepted ₹2,340 -- predicted ₹2,200, actual ₹2,340 (+6.4%)")
- KPIs at the bottom are compact -- 3 rows, no charts -- the terminal is not a dashboard, it is a live operations feed

**Persona-specific terminal content:**
- Operator: shows agent activity, needs-human queue, fulfillment SLA alerts
- Owner: shows ₹ impact of recent decisions, cash-flow alert if triggered, P&L delta since last session
- Admin: shows agent health (green/yellow/red per agent), integration status, tenant-level alerts

**Rail on mobile:** The rail is not a persistent strip on mobile. It is accessible via a floating "Terminal" button (bottom-left) that opens a full-screen bottom sheet with the same content.

---

## 7. Uniform action grids -- applying the doctrine across all surfaces

The rule: any set of CTAs is `display: grid; grid-template-columns: repeat(N, 1fr)`. No exceptions. The common patterns:

| Surface | Actions | Grid spec |
|---|---|---|
| Evidence drawer footer | Deny / Override / Approve | `repeat(3, 1fr)` -- left to right in consequence order |
| Decision card quick actions | Review / 1-tap Approve | `repeat(2, 1fr)` |
| Order card actions | Print label / Manifest / Dispatch | `repeat(3, 1fr)` |
| Bulk action bar (selected rows) | Cancel / Print / Manifest | `repeat(3, 1fr)` |
| Filter chip row (primary filters) | [Filter 1] / [Filter 2] / [Filter 3] / [Filter 4] | `repeat(4, auto)` with equal min-width |
| Onboarding step footer | Back / Save draft / Continue | `repeat(3, 1fr)` |
| Confirm/cancel modal | Cancel / Confirm | `repeat(2, 1fr)` |
| Simulate result actions | Adjust assumptions / Save scenario / Route to Decisions | `repeat(3, 1fr)` |

**Button height:** 40px minimum on desktop (44px on mobile). No button shorter than 40px. This meets WCAG touch target requirements and aligns to the 8-pt grid (5 x 8 = 40).

**The destructive action convention:** Deny and Cancel are always the leftmost button in the grid, in `--color-error` text on `--color-bg-surface`. Approve/Confirm are rightmost in `--color-success`. Override is middle in `--color-warning`. This is consistent across all 31 surfaces.

---

## 8. Empty / loading / error states -- first-class, not afterthoughts

The spec says "every data view has real empty / loading / error states." This section defines the pattern so they are consistent.

### 8.1 Loading state (skeleton)

Skeleton screens, not spinners. Spinners force the user to stare at uncertainty. Skeleton screens let the user understand the structure before data arrives, reducing perceived wait time (per NN/g research on skeleton screens).

Every list surface has a skeleton that matches the group-summary + card structure:
- Group header skeleton: 240px wide gray block + 60px block (mimics count badge)
- Card skeleton: 2 lines (full width, then 60% width) with shimmer animation (`animation: shimmer 1.5s ease infinite`)
- Shimmer color: from `--color-border-subtle` to `--color-bg-elevated`

### 8.2 Empty state

Empty states are not blank pages. They explain why it is empty and suggest the next action.

| Surface | Empty reason | Empty state copy + action |
|---|---|---|
| Decisions | No decisions in queue | "All clear. No decisions need your attention right now. [View auto-executed decisions]" |
| Orders | No new orders | "No new orders. [View all orders]" |
| Claims | No open claims | "No open claims. [File a new claim]" |
| Catalog | No listings | "Add your first listing to start selling. [Add listing]" |
| Ads | No campaigns | "Run your first sponsored ad. [Create campaign]" |
| Today | No overnight activity | "Nothing overnight. Your metrics are on track." (no CTA needed -- good news) |

Empty state illustrations: none. Text + a single primary CTA is sufficient. Illustrations add load time and distract from the action. The exception is Onboarding (M1), which may use a simple progress illustration to communicate "you're almost there."

### 8.3 Error state

Errors have three components: what went wrong (plain language, no error codes), what the user can do, and whether it affects only this surface or the whole session.

```
+-- [surface-level error] -----------+
|  [!] Could not load decisions      |
|  Check your connection or refresh. |
|  [Retry]   [Load last cached]       |
+------------------------------------+
```

Global errors (auth failure, session expired) use a full-screen modal, not an inline banner. The user's data is never lost -- draft forms auto-save to localStorage on every change, so a session error recovers without losing work.

---

## 9. Mark-doubt-not-AI -- implementation details

The spec doctrine is "deterministic numbers, never ranges; confidence as %" and "measured vs projected -- never fake precision" (SPEC §1). The design system operationalizes this:

### 9.1 The three rendering tiers

**Tier A -- Measured fact:** The value came from a real transaction, real stock count, or verified document. Renders in `--color-text-primary`, no decoration, no badge. The user reads it as ground truth.

**Tier B -- Projected value (high confidence, >= 90%):** The value is a model output with high confidence. Renders in `--color-text-secondary` with a dashed-underline treatment (not an asterisk in isolation -- the underline is more discoverable). Tapping the value opens a "Why this number?" tooltip:

```
+-- Why this number? --------------------------------+
|  Projected from 30-day demand signal (measured)   |
|  Price elasticity model (trained, 94% historical  |
|  accuracy on this category)                       |
|  Inputs: price history, units sold, competitor    |
|  price (all measured)                             |
|  Confidence: 91%                                  |
+---------------------------------------------------+
```

**Tier C -- Uncertain / below-threshold (< 75%):** The value carries an amber dot (8px, `--color-warning`) to its left. The value text renders in `--color-text-primary` (still legible) but the dot signals "look closer before acting." Tapping the dot opens the same "Why this number?" tooltip with an honest note: "Confidence is 68% -- this recommendation is queued for review, not auto-execution."

### 9.2 The "M" and "P" labels in the evidence grid

In the evidence drawer's Section 2, each row is prefixed with a small label:
- "[M]" in `--color-text-tertiary` = measured
- "[P]" in `--color-text-secondary` = projected

These are 11px labels, 4px left of the value. They are unambiguous but not visually loud. A legend is shown once, at the bottom of Section 2: "[M] = measured from records · [P*] = projected by model". It is shown on first use per-seller session, then collapsed.

### 9.3 Auto-executed item treatment

Auto-executed items (confidence >= 97%) are the most common items in the system (287 of 312 overnight decisions, per the spec's seed data). They must not ring alarm bells. They render in `--color-neutral` with no uncertainty markers -- they settled cleanly. The View record drawer shows their evidence so the user can spot-check, but the list face renders them as "done."

---

## 10. ₹/number formatting -- shared primitive enforcement

Addressed in Section 1.2. Two additional callouts:

**Payout reconciliation (M11):** The per-order breakdown must tie to the paisa. Use `precision=2` on the `formatINR()` formatter for every row in the reconciliation table. Subtotals and totals must match -- a ₹0.01 rounding error in a reconciliation view destroys trust faster than any UX issue.

**The Ledger (predicted-vs-actual):** Render predicted and actual side-by-side with a delta:

```
| Predicted    | Actual       | Delta     |
| ₹2.1L GMV/wk | ₹2.3L GMV/wk | +₹0.2L (+9.5%) [success dot] |
```

Delta color: `--color-success` if actual >= predicted; `--color-error` if actual < predicted. This is the owner's ground truth -- make the direction immediately scannable.

---

## 11. Issues not covered in the spec -- design gaps to resolve before build

### Issue 1 -- Onboarding (M1) mobile-first requirement
**Severity:** Major
**Heuristic:** Mobile-first
**Observed:** The spec describes a multi-step onboarding flow (GSTIN, KYC upload, bank, e-signature, store profile, pickup address) with no device-context callout.
**Problem:** New sellers in India register on mobile, not desktop. A multi-step form with document upload designed desktop-first will fail on mobile -- document upload via camera, address input, and OTP flow all behave differently on mobile.
**Recommendation (P1):** Design M1 as a mobile-first flow with a desktop enhancement. The primary onboarding path is phone. Bottom-aligned primary CTA (Fitts's Law, thumb zone). Camera-to-upload for KYC docs. No multi-column layouts in the form steps.

### Issue 2 -- The Simulate surface has no failure/uncertainty frame
**Severity:** Major
**Heuristic:** Mark doubt, not AI
**Observed:** §4 describes Simulate as "pricing, sale-event, replenishment, and channel-expansion what-ifs with projected impact + assumptions + caveats (screening-grade)."
**Problem:** The word "screening-grade" is in the spec text, but there is no design prescription for how assumptions and uncertainty are surfaced in the Simulate output. Without a consistent pattern, builders will render simulation outputs as confident dashboards, creating false precision.
**Recommendation (P1):** Every Simulate output has a required "Assumptions" panel (collapsible, pre-expanded on first view) listing each input assumption tagged [M] or [P], and a "Confidence note" line at the top of the result: "Screening-grade estimate. Key uncertainty: returns rate (assumed 8% -- varies 4-14% in this category)." The Simulate result cannot be visually indistinguishable from a Ledger result (which is measured).

### Issue 3 -- "View as" switcher persistence and side-effects
**Severity:** Minor
**Heuristic:** Error prevention
**Observed:** The spec allows switching both persona and seller (§4, §8.9).
**Problem:** If a user switches to a different seller and takes a real action (filing a claim, approving a decision), the side-effect is against the wrong seller account. In a demo context this is inconvenient; in any future live context it would be catastrophic.
**Recommendation (P1):** The "View as" switcher always shows a banner: "Demo view. Actions in this persona do not affect real accounts." In the seeded build, all actions against any seeded seller succeed but write to the seed layer, not a real account. Approval and file actions show a confirmation: "This action will be recorded for [Seller name] in the demo environment. Proceed?"

### Issue 4 -- Bulk actions in Catalog and Orders -- confirmation pattern
**Severity:** Major
**Heuristic:** Error prevention before error recovery
**Observed:** §5 mentions bulk edit, bulk status changes, bulk SKU upload across M4 and M6.
**Problem:** Bulk actions on 50+ SKUs or 200+ orders without a confirmation step + scope summary will cause irreversible errors (bulk deactivation of active SKUs, bulk cancellation).
**Recommendation (P1):** Every bulk action requires a two-step confirmation: (1) a bottom sheet showing the scope ("You are about to deactivate 47 active SKUs across 3 categories. This will remove them from search.") with a typed confirmation ("Type DEACTIVATE to confirm") for irreversible actions; (2) a post-execution report ("47 of 47 SKUs deactivated. [Undo] available for 60 seconds."). The spec's guardrail for "bulk SKU deactivation" as a "never auto-act" item (§7) covers the agent; this covers the human.

### Issue 5 -- The Policy Engine / Workflow Composer has no IA specified
**Severity:** Major
**Heuristic:** Cognitive load
**Observed:** §3, §4 describe the Policy Engine as "thresholds, guardrails, custom workflows as configuration, promote-to-shadow." §4 assigns it to Owner/Admin.
**Problem:** This is a configuration surface with potentially dozens of policies, custom workflows, and shadow-mode runners. No IA is specified for how policies are organized, how promote-to-shadow workflows are distinguished from live ones, or how a new workflow is composed. Without a design spec, this will be built as a flat JSON editor.
**Recommendation (P1):** Policy Engine IA: (1) a list of policies grouped by domain (Pricing / Inventory / Claims / etc.), each showing active/shadow status, last-edited, and a one-line description; (2) a policy editor that is form-based (threshold sliders, rule conditions, action pickers) with a code-view toggle for advanced users; (3) promote-to-shadow shows a split-screen: "Live policy" | "Shadow policy" | "Predicted-vs-actual last 7d." This is a full sub-surface, not a settings panel.

---

## UX Designer verdict: CONDITIONAL PASS

The spec's doctrine is strong and design-coherent. The evidence drawer concept, the review-first pattern, the measured/projected distinction, and the confidence-gated routing are all correctly framed. The spec gives the builder everything needed to understand what to build. What it does not give is the design system that makes 31 modules and 11 AI surfaces consistent with each other -- that is the gap this review fills.

**Conditions for proceeding to scaffold:**
1. **P0-1 (design system):** Lock the token file (`tokens.css` or equivalent) with the palette, type scale, spacing, and formatter primitives defined in Section 1 of this review before any component is written.
2. **P0-2 (evidence drawer):** Build the `<EvidenceDrawer>` component in Step 1 (the shell + spine pass), before any domain module. All 11 agent domains compose this one component.
3. **P0-3 (list pattern):** Define the three-tier list pattern (Section 3 of this review) as a base component (e.g., `<GroupedList>`) in Step 1. Do not build the Decisions queue, Orders, or Catalog as flat lists.

---

## P0/P1 contributions

**P0-1 [Design system -- lock before scaffolding]:** No component should be written before `tokens.css` is committed with the full palette (dark-mode), type scale (Inter + JetBrains Mono), 8-pt spacing, semantic color table, and the `formatINR()` and `formatIST()` formatter contracts. Without this, 31 modules will drift. This is a prerequisite of Step 1.

**P0-2 [Evidence drawer as a single component built in Step 1]:** The `<EvidenceDrawer>` component (anatomy spec'd in Section 2 of this review) must be built in the shell+spine pass, accepting a `Decision` object and a `mode: 'review' | 'auto-executed' | 'ask-proposed'` prop. All domains compose this one component. Building it domain-by-domain produces 11 variants that gradually diverge.

**P0-3 [Three-tier list pattern as a base component in Step 1]:** The `<GroupedList>` pattern (Tier 0 surface bar + Tier 1 collapsible groups + Tier 2 card face + Tier 3 drawer) must be built as a base component before the Decisions queue, Orders, or Catalog. It is the container for all high-volume lists in the product.

**P1-1 [Simulate surface uncertainty frame]:** Every Simulate output must include an "Assumptions" panel (collapsible, pre-expanded on first view) and a "Confidence note" line. Add this to the Simulate component spec before the Pricing/Promotions domain is built (Step 4).

**P1-2 [Onboarding (M1) mobile-first pass]:** Before M1 is built (Step 7), spec the multi-step form as a mobile-first flow: bottom-aligned primary CTA, camera-to-upload, no multi-column form steps. Desktop is an enhancement.

**P1-3 [Policy Engine IA]:** Before the Policy Engine surface is built (Step 7), spec it as a full sub-surface with domain-grouped policy list, form-based policy editor with promote-to-shadow split view, and a code-view toggle. Not a flat settings panel.

**P1-4 [Bulk action confirmation pattern]:** Before M4 bulk SKU actions and M6 bulk order actions are built (Steps 2 and 3), define the two-step confirmation: scope summary + typed confirmation for irreversible actions + post-execution undo window.

**P1-5 [View as switcher -- action side-effect guard]:** Add a persistent "Demo view" banner and a confirmation step before any action taken under a switched persona/seller. Implement in Step 1 alongside the switcher.
