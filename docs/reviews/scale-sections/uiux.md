# SCALE — Gate-2 UX Review
**Reviewer:** Senior UX Designer, Product Staff
**Date:** 2026-06-23
**Verdict:** CONDITIONAL PASS

---

## Overall Read

The spec is structurally sound and the engine-to-surface mapping is coherent. The core doctrine — review-first drawer, deterministic ₹ impact, confidence-gated routing, provenance tagging — carries over cleanly from Helm v1/v2. No surface proposes a wholesale visual restyle or introduces rogue patterns. The CONDITIONAL rating comes from three specific design gaps that would produce bolted-on feel if left unresolved before build, not from any systemic problem.

---

## Must-Fix Before Build

### 1. Courier Scorecards — flatten vs tier the layout (MAJOR)

The spec lists scorecard data as: score by zone / SKU / payment, 7/30-day trend, benchmark. That is nine-plus dimensions on a card face. If rendered flat (all visible simultaneously), the scorecard violates Miller's Law and reads as a stats table, not a decision surface.

**Required:** Tier the card face using the progressive-disclosure doctrine already in the product. Card face = one number (composite score, 0-100, color-coded on the `--auto`/`--review`/`--escalate` palette) + one delta arrow (7-day trend). Peek row = top-2 sub-factors worst-performing. Full expand = zone × payment × SKU matrix + benchmark comparison + SLA contract status. The collapsed header shows count + worst-sub-score in that group — at-risk couriers surface first. Without this structure a 6-courier roster at zone × payment × sensitivity granularity becomes ~54 rows rendered at once.

### 2. Routing Config Sliders (M16) — one-way-door affordance is missing from the spec's surface description (CRITICAL for doctrine compliance)

The spec correctly classifies `ban` and `whitelist-below-threshold` and `RTO-insurance` as one-way doors. The surface description ("sliders reversible; bans/whitelisting/RTO-insurance are one-way doors → review") makes this a runtime enforcement concern but says nothing about the visual affordance. In the existing EvidenceDrawer pattern, reversibility is shown on the Decision object, not on the config UI itself. On the config form a seller can reach the ban toggle without seeing a gate.

**Required:** On the M16 routing config form, each one-way-door control must have a visible gate state before it is ever tappable. Specifically: the ban/whitelist toggles and the RTO-insurance toggle should render as locked with a `RoutingBadge tier="REVIEW"` inline label + a confirmation trigger ("This change affects all orders on this lane — submit for review"), not as a plain toggle that fires silently. Use the same `border-review bg-review-bg` treatment already on the AllocationPanel's `Resolve allocation` CTA. The slider controls (cost/SLA/RTO weights) that are reversible can remain direct-edit. This is not optional — doctrine rule 1 is review-first; surfacing a one-way-door as an unguarded toggle violates it at the UI level even if the engine enforces it underneath.

### 3. SLA-Risk Monitor — queue rendering must not use a flat list (MAJOR)

The SLA-risk queue from `slaRiskQueue()` feeds both the Logistics/SCALE home surface and the Decision Terminal rail. The spec notes a queue sorted by severity (high/med/low + smart tags). If rendered as a flat list on the SCALE home, once the seed grows to 30+ at-risk orders this becomes unscrollable noise.

**Required:** On the SCALE home, render the risk queue as a grouped-summary list: `HIGH (n) — worst tag — top order` / `MED (n)` / `LOW (n)`. Each group is a collapsible block, high open by default. Card face = order ID + smart tag (the single most important signal: `delayed_in_transit`, `pickup_missed`, `address_issue`, `on_track`) + hours-to-breach. No more than 3 items visible per group before a "show all" control. The existing `GroupedList` primitive and the `SlaBadge` component from Orders.tsx are the right building blocks — reuse them, do not build new ones.

### 4. Override Heatmap — mark projection, not AI (MINOR → MAJOR risk if done wrong)

The routing decision-log includes an override heatmap. The spec is silent on how this heatmap encodes uncertainty. Given Helm's "mark-doubt-not-AI" doctrine, the risk is: if every heatmap cell gets a "predicted" badge, provenance becomes wallpaper. If no cell is tagged, merchants lose the ability to distinguish measured breach history from modeled breach probability.

**Required:** Apply the existing `ProvenanceTag` component from primitives.tsx inline on each heatmap cell. Cells derived from actual ledger outcomes: `[M]` (measured, muted). Cells that are projected forward from per-lane rates: `[P nn%]` (projected, purple). Keep the heatmap monochromatic on a single channel (saturation = override frequency) so the provenance tag is the only secondary signal on a cell — do not stack color + badge + icon on one cell. The heatmap itself should live inside the expand panel of the decision-log entry, not on the card face. Card face = route + recommended courier + confidence score + override count. Heatmap is one level deeper.

### 5. A-B Routing Sandbox (Simulate) — empty state and exit are unspecified (MINOR but build-blocking)

The spec says "routing A-B sandbox saved in Simulate" but gives no entry/exit flow, no empty state, and no definition of what "saved" means in the context of the existing Simulate surface. The existing Simulate (sale-event war room) has a specific entry CTA on the M14 Promotions surface. The A-B sandbox does not have an analogous entry defined.

**Required before build:** Define the sandbox flow: (a) entry — how does a merchant get to the sandbox? From the SCALE home via "Test a routing rule" CTA, or from M16 routing config via "Test before activating"? The latter is more discoverable and contextually correct. (b) Empty state — first-time, no experiment saved: show a single "New routing experiment" CTA centered, not a blank surface. (c) Exit — what happens when the experiment is saved? It should produce a Decision object (tier REVIEW, confidence from the A-B output) that goes through the drawer, not a silent save to state. The sandbox result is not auto-executable.

---

## Open Q4: Hero Flow — COD-RTO Reroute vs Auto-Reroute-to-Prevent-Breach

**Recommendation: COD-RTO reroute is the hero.**

The auto-reroute-to-prevent-breach auto-executes (≥97% confidence, reversible, low ₹) — which means in the drawer it becomes a "View record" rather than an Approve/Deny interaction. For a demo, a "View record" is a narration: "and it just did this." The COD-RTO reroute is a Review-tier Decision: the drawer is live, the merchant must act, the ₹ stakes are visible. This is the more demoable path because it shows the full review-first loop.

**How to render courier-score comparison + ₹ RTO-loss-saved inside the drawer:**

Use the existing DecisionOption pattern from AllocationPanel.tsx as the structural model, with two adaptations:

1. The evidence section should show a two-row comparison table (not two separate evidence bullets):

```
Courier          Score   Expected landed cost   RTO risk   ₹ RTO-loss if assigned
Bluedart  [97%]  0.91    ₹148 [M]               4.2% [M]   ₹2,140 saved [D]
Shadowfax [45%]  0.54    ₹112 [M]               18.7% [M]  — (cheaper, not safe)
```

The delta at the top of the drawer: `+₹2,140 RTO-loss avoided [D]` in `--pos` color, `ProvenanceTag` derived. This mirrors exactly how AllocationPanel shows cancel-risk-avoided on the recommended option.

2. Add one additional evidence row: `COD cash-blockage cost` as a distinct line with `[P nn%]` provenance, since that is a projection, not a measured rate. This maintains the "measured fact beside a prediction" discipline from the mark-doubt doctrine.

The auto-reroute-to-prevent-breach should still be seeded and viewable (as a View record on M6 order detail) — it demonstrates the autonomous tier of the decision engine, which is important context. But it is not the drawer demo.

---

## Open Q5: Discoverability — One New Surface vs Scatter

**Recommendation: One "Logistics / SCALE" surface in the main nav, with deliberate cross-linking from M6, M23, and M8. Do not scatter.**

Helm's nav already has 13 items. Scattering courier scorecards to M6, SLA-risk to the Terminal, exceptions to M23, and routing config to M16 without a home surface means a reviewer on a demo can never get the gestalt. Each piece is findable but the courier-allocation story is invisible — the user has to reconstruct it from four locations.

**The right structure:**

- Add one nav item: **Logistics** (or "SCALE" if the product is being demoed as a named feature). This is the SCALE home surface: courier scorecards (collapsed by default, at-risk first) + SLA-risk queue + exception/recovery panel + feedback-loop deviation alert. This is the operator's daily view.

- M6 Order detail: add a courier assignment row (courier name + score badge + rationale line + link "→ View Decision") in the existing order detail panel, below the lifecycle progress bar. No new panel — inline, 2 rows. The Decision opens the existing EvidenceDrawer.

- M23 NDR/RTO: add a `[P nn%] RTO probability` tag alongside the existing NDR auto-reattempt section. One line, reusing the existing ProvenanceTag primitive.

- M8 SDD/NDD: add a `Courier score for this lane: 0.91 [M]` inline note on the eligibility check. One line.

- Decision Terminal rail: add an SLA-risk count badge on the Logistics section header (matching the pattern of how the existing Terminal shows critical Decision counts). When clicked, it deep-links to the Logistics home filtered to high-risk.

This satisfies discoverability without a 14th independent nav item — the Terminal badge ensures the risk is always in peripheral vision regardless of which surface the operator is on.

**Why not scatter only?** The exception/recovery panel and the feedback-loop deviation alert have no natural home in the existing 13 modules without awkward placement. The routing A-B sandbox also needs a container. The Logistics home surface resolves all three and provides the narrative anchor for the demo.

**Nav bloat mitigation:** "Logistics" is already implied by M23/M8 — this is a rename + consolidation, not a net addition. If the nav is truly at capacity, Logistics can absorb M23 and M8 as sub-tabs, reducing the nav from 13 to 12 while gaining the SCALE home.

---

## Additional Observations (Not Must-Fix, But Flag Before Build)

**SLA-risk queue on the Decision Terminal rail:** The Terminal rail already carries Decision items. Adding a live risk queue risks two competing read orders (Decisions sorted by confidence tier vs. risk orders sorted by breach severity). Recommendation: keep the Terminal rail single-read-order (Decisions only) and use a count badge on the Logistics nav item as the SLA-risk entry point. If the risk queue must appear in the rail, render it as a collapsible section at the bottom of the rail, below all pending Decisions, so the primary Decision queue is never interrupted.

**Smart tags on the risk queue:** The four tags (`delayed_in_transit`, `pickup_missed`, `address_issue`, `on_track`) are the right cardinality (Hick's Law: 4 options before grouping). No change needed. But each tag should use the existing `Tag` primitive from primitives.tsx with the appropriate tone: `escalate` for `delayed_in_transit` and `pickup_missed`, `review` for `address_issue`, `mute` for `on_track`. Do not introduce a fifth color channel for smart tags.

**D2C merchant routing config vs marketplace seller routing config:** The spec adds `D2C` as a third sellerType. The M16 routing config surface serves both. Ensure the slider defaults and whitelist/ban controls are parameterized per sellerType — a D2C merchant's cost/SLA tradeoff differs from a marketplace seller's. The config form should show the seller type as a context badge (already supported by the View-as persona switcher pattern) so reviewers on a demo see the right defaults.

---

## Verdict Summary

**CONDITIONAL PASS.** The five issues above — progressive disclosure on scorecards, one-way-door visual gate on M16 bans/toggles, grouped rendering for the risk queue, provenance tagging on the override heatmap, and a defined entry/exit/empty-state for the A-B sandbox — must be specced before build starts. None requires re-architecting the surface structure or the decision flow. The host design system (tokens, primitives, drawer pattern, AllocationPanel as the evidence-comparison model) already provides all the building blocks. This is a spec completeness gap, not a design direction problem.

The COD-RTO reroute is the right hero. One consolidated Logistics nav surface with cross-links is the right nav answer.
