# Gate-2 Review - Helm Seller Portal Build Spec

**Reviewers:** product-manager - ai-engineer - tech-lead - uiux-designer - data-analyst - business-consultant - supply-chain-specialist
**Review date:** 2026-06-22
**Spec status going in:** In Review (`docs/SPEC-HELM.md`)
**Spec status coming out:** CONDITIONAL APPROVAL -> APPROVED TO BUILD once the P0 contracts are folded in (done in `docs/BUILD-PLAN.md`)

Full per-reviewer sections in `docs/reviews/sections/`. This is the consolidation.

---

## 1. Headline

The panel converged. The spec's **doctrine and product instincts are right** (review-first, landed-margin on every call, deterministic numbers, confidence-gated routing, the ledger), and the build is **feasible in one app** (Tech Lead: GREEN). But the spec describes the doctrine without specifying the **load-bearing contracts** that make the doctrine real and identical across 11 agents and 31 modules. Four reviewers independently flagged the same root cause: there is no canonical **Decision object**, no single **landed-margin engine**, and no rule for how **confidence** is produced. These are cheap to define now and very expensive to retrofit after scaffolding. Resolve them, and this is a strong build.

---

## 2. Consolidated verdict

| Reviewer | Verdict | Top 2 concerns |
|---|---|---|
| **PM** | CONDITIONAL PASS | (1) No North-Star metric named; (2) no depth-tiering rule + no golden-path demo narrative |
| **AI Engineer** | CONDITIONAL PASS | (1) Decision-object contract absent; (2) confidence must be a deterministic rule-ensemble, not LLM self-scoring |
| **Tech Lead** | GREEN (conditional) | (1) Build the S1-S7 spine before any of the 31 modules; (2) landed-margin must be one pure function or numbers diverge |
| **UX Designer** | CONDITIONAL PASS | (1) No design system - palette/spacing drift across 31 modules is the #1 risk; (2) EvidenceDrawer + GroupedList must be shared Step-1 components |
| **Data Analyst** | CONDITIONAL PASS | (1) Canonical margin formula scattered across 3 sections; (2) >=85% ledger precision is empty without a formula + honest noise model |
| **Business Consultant** | CONDITIONAL PASS | (1) "Cash" surface underspecified - it is the working-capital wedge; (2) no rate-card defaults + KAM/Platform-Admin are conflated |
| **Supply Chain** | CONDITIONAL PASS | (1) `HANDED_OVER` + `DELIVERY_ATTEMPTED` states missing (NDR/weight-dispute have no source); (2) stock-decrement timing wrong; `fulfilment_type` not first-class |

---

## 3. P0 findings (resolve before scaffolding - load-bearing)

Each P0 is resolved in `docs/BUILD-PLAN.md` at the cited section.

**P0-1 - The spine contracts are undefined.** (AI, Tech, Data, PM all flag.) Before a line of app code:
- **Decision object** - one canonical type every agent emits and the router/drawer/ledger consume. (BUILD-PLAN S2)
- **Landed-Margin engine** - ONE pure deterministic function, money in **paise integers**, single source of truth; the canonical formula written once; no surface recomputes fees inline. (BUILD-PLAN S3)
- **ProvenanceTag** - `{ value, basis: measured | projected | derived, confidence?, source, asOf }` on every numeric input. Load-bearing for "never fake precision." (BUILD-PLAN S3)
- **Confidence derivation** - deterministic weakest-link rule (min of input provenance confidences, modulated by per-agent signal quality), NOT an LLM self-score. Maps to the 97/90/75 gates and calibrates against the ledger. (BUILD-PLAN S4)
- **SenseEvent** - one event type the shared router can inspect generically (else the router needs per-agent parsing and the uniformity claim breaks). (BUILD-PLAN S2)
- **`routeDecision()` + `applyGuardrails()`** - the ONLY write path to `decision.status`. An architectural rule from day one. (BUILD-PLAN S4)

**P0-2 - Seed integrity is not guaranteed.** (Tech, Data.) A `validateSeedConsistency()` runs at startup and throws if cross-links break (an order's payout must reconcile to its landed-margin; Today's `287 + 19 + 6 = 312`; M11 settlement balances to zero; order -> settlement -> ledger -> Owner P&L all tie out). The seed is built as a typed dependency graph, not hand-set numbers. (BUILD-PLAN S6, S8)

**P0-3 - No depth-tiering rule (anti-stall).** (PM, Tech.) "Nothing dead-stubbed" is honored as: every one of the 31 modules is navigable + seeded + evidenced, but only **7 hero flows run the full agent loop end-to-end** (Tier 1). Tier 2 = full drawer, simpler write-back. Tier 3 = seeded evidence surfaces. Build all 31 to navigable before deepening any. (BUILD-PLAN S5)

**P0-4 - No design system.** (UX.) Lock `tokens.css` (palette with semantic tokens for routing tiers / measured-vs-projected / confidence; type scale; 8-pt spacing; `formatINR()` + `formatIST()` primitives) before any component. Build `<EvidenceDrawer>` (the signature interaction) and `<GroupedList>` (progressive disclosure) as shared components in the spine pass. (BUILD-PLAN S7)

**P0-5 - No proof-of-value anchor.** (PM.) Name the North-Star ("**seller landed margin per Rs of GMV, trending up**") and the golden-path 5-scene demo narrative; the seed must support that exact path on first run. (BUILD-PLAN S1, S5)

**P0-6 - Order lifecycle is operationally incomplete.** (Supply Chain.) Add `HANDED_OVER` and `DELIVERY_ATTEMPTED` states; **reserve stock at CONFIRMED, hard-decrement at HANDED_OVER** (not "shipping"); make `fulfilment_type: FBF | SELF_SHIP | HYBRID` a first-class order field with divergent side effects at each transition. (BUILD-PLAN S9)

**P0-7 - The Cash surface (the wedge) is underspecified.** (Business.) Give Owner's "Cash" the specificity "Today" has: 30-day rolling cash-flow projection with labelled payout dates + FBF outlays + pending return reversals; "capital available to deploy now" as one number; a sale-event what-if ("if I join, my capital position in 14 days is Rs X"). This is the ArisInfra working-capital edge and the strongest portfolio claim. (BUILD-PLAN S5, S10)

---

## 4. P1 findings (resolve before building the relevant domain)

| # | Finding | Owner | Domain |
|---|---|---|---|
| P1-1 | M22 (Tax), M26 (Brand), M27 (BI) each drift to reporting - give each a one-line AI elevation that ends in a routable decision | PM | Step 7 |
| P1-2 | Vision dims/weight carry per-field confidence and a "AI-estimated - verify before disputing" label (honest about the demo/production gap) | AI, Business | Step 2 |
| P1-3 | VMS packing-video belongs in the M6 packing workflow (preventive), not only M23; it gates SPF eligibility in M10 | Supply Chain | Step 3 |
| P1-4 | Split Console into a KAM sub-view (seller-success: who needs intervention) and a Platform-Admin sub-view (calibration, Signal) | Business | Step 7 |
| P1-5 | Simulate needs a prescribed uncertainty frame (assumptions + caveats visible; no false-precision dashboards) | UX | Step 4 |
| P1-6 | Illustrative rate card by category (commission ranges, zone bands) as editable config; TCS (1%) and TDS shown as two distinct rows in M11 | Business, Data | Step 4/5 |
| P1-7 | Return QC adds wrong-item and empty-box (fraud/abuse) branches, not just resalable/damaged | Supply Chain | Step 5 |
| P1-8 | Wire named cross-links: cutoff breach -> M12 late-dispatch-rate; operating calendar -> M12 48h breach prediction; NDR -> queue via `DELIVERY_ATTEMPTED`; weight-discrepancy -> M11 dispute via `HANDED_OVER` | Supply Chain | Step 3/6 |
| P1-9 | Add a light "today vs Helm" contrast cue on hero flows so the execution-layer wedge is legible | Business | Step 2+ |
| P1-10 | Ledger precision = mean absolute percentage error over closed decisions (30-day window, per decision type); seed actuals with a declared noise model (pricing ~12%, RRC ~20%, shipping ~8% std dev) | Data | spine |
| P1-11 | Memory: overrides visibly teach (a later similar decision reflects the prior override); promote-to-shadow shows predicted-vs-actual before go-live | AI | Step 4/7 |

---

## 5. Recommended status

**CONDITIONAL APPROVAL -> APPROVED TO BUILD.**

The seven P0 clusters are resolved in `docs/BUILD-PLAN.md` (contracts defined, decisions taken). With the spine contracts locked and the depth-tiering rule in force, the build proceeds against the resolved plan, starting with the spine (S1-S7) before any of the 31 modules. P1 findings are folded in at the step that owns them; none block scaffolding.

**Rationale:** the spec frames the product correctly (execution layer, not system of record), the doctrine is internally consistent, and the scope is large but tractable with depth-tiering. The P0 conditions protect the two highest-cost failure modes: (1) numbers that diverge across screens (which would visibly break the "tie out to the paisa" doctrine), and (2) 11 agents freelancing incompatible decision shapes (which would make the demo expose itself as stitched together). Both are eliminated by locking the spine first.
