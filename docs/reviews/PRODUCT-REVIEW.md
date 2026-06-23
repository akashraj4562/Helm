# Helm — Neutral Product Review

*An external, neutral evaluation of the full product as built. Grounded in the actual codebase
(2026-06-23). Goal: what's missing, what doesn't make sense, what's redundant, and whether a
first-time user can operate it without a manual.*

> **Status: all P0 remediation IMPLEMENTED (2026-06-23).** P0-1 access/nav (`src/lib/access.ts`
> `navFor(persona,role)` → scoped sidebar + role-aware homes + route guard + brand chrome + persona-keyed
> rail). P0-2 single NSM (`src/lib/metrics.ts` — IPOR is the one North-Star; SHI/MHI, CHI, Trusted
> Automation Rate demoted to L1 primaries; the conflicting "north star: landed margin" claim removed).
> P0-3 a real ask-bar/search input (`AskPanel.tsx`). **P1 IMPLEMENTED** — `src/lib/glossary.ts` +
> `components/Term.tsx` (inline hover tooltips on the acronym wall + a searchable Glossary panel via the
> top-bar `?`), and a per-persona **first-run** orientation strip on each home. **P2 IMPLEMENTED** — the Brand persona now
> has real surfaces (`surfaces/brand/CampaignManager.tsx`, `Audiences.tsx`, `Brandstore.tsx`,
> `BrandWallet.tsx`, wired into the brand nav + allow-list), and M15 Pricing / M25 Repricing are
> differentiated (manual vs automated, cross-linked). **All P0/P1/P2 from this review are done;** only
> persona-keyed rail *content* (a minor) is intentionally left.

---

## Verdict

Helm is a **deep, internally-consistent, doctrine-driven build** — the decision loop, the landed-margin
spine, Reliable ATP, SCALE, and AdAnalytics are real, tested, and honest about measured-vs-projected. As
an *artifact* it is far above a typical portfolio piece.

But evaluated as a **product a stranger must operate**, three structural problems stand out:

1. **The access model is cosmetic.** Persona and RBAC role change almost nothing — the same 14 AI surfaces
   + 31 modules are shown to everyone, and the role selector gates nothing. The user's instinct ("the home
   and the rails should change per login") is correct and currently unmet.
2. **There are three "NSMs."** IPOR, SHI≡MHI, and CHI are presented as co-equal headline metrics across
   five surfaces. That is a category error — an NSM is *one* leading metric. The other two are primary
   (sub-system) metrics.
3. **The product is not self-evident.** "Ask Helm" implies a copilot you can type to — there is no input.
   There is no global search, no first-run guidance, and a dense layer of unexplained acronyms (IPOR, ATP,
   phantom, ROBD, SPF, SOV, CHI, NDR, FBF). Today you *can* navigate it; you cannot yet *learn* it.

None of these are deep — they're the "last 15%" that turns a demo into a product. Prioritized fixes in §8.

---

## What's genuinely strong (so the critique is calibrated)

- The **one shared decision contract** + review-first drawer + confidence gates is consistently applied —
  a routing decision, a pricing decision, and a brand-campaign decision all behave identically.
- **Numbers tie out** (integer paise, landed-margin reconciliation, the tested `312` invariant, the
  brand-funnel invariants). This is rare and credible.
- **Honesty primitives** are real: measured-vs-projected tags, the external-advertiser "modelled" funnel,
  "no raw probability shown" on SLA risk. These resist the usual demo dishonesty.
- **Depth-tiering** is sensible: every surface seeded + navigable, hero flows full-loop.

---

## P0 — Structural

### P0-1 · Access & navigation are not persona/role-aware
**Evidence.** `viewAs` is used only to redirect to a per-persona *home* on switch; it does **not** filter
the sidebar. `rbacRole` is read in exactly two places — the top-bar selector and a label in `Users.tsx` —
so it **gates nothing**. Every persona sees Today, Decisions, Studio, …, Console, Architecture, AND all 31
operational modules. The "enforce role scope across every surface" claim in the spec is **not implemented**.

**Why it doesn't make sense.**
- A **Brand/Advertiser** lands on AdAnalytics but the chrome is still a *seller's*: the top bar shows
  "Kanha Lifestyle · Gold · 3P", a **Seller** dropdown, an **RBAC role** dropdown, and the 300px **Decision
  Terminal rail full of seller decisions** — none of which belong to a brand. The brand can also click into
  Inventory, Returns, FBF, etc., which are meaningless for them.
- An **Ads Manager** (role) has the same access as the Admin/Owner. The user explicitly wants this role to
  land on its workspace (Ads / AdAnalytics) and see only what it can touch.
- **Entity switching is split-brained:** you switch *sellers* in the top bar but *brands* inside the
  AdAnalytics surface. Two different mechanisms for "which entity am I looking at."

**Clarification the user should make (it doesn't make sense as stated):** "Ads Manager" is a *seller-org
RBAC role* (manages **this seller's** campaigns → M13 Ads / Campaign Manager), while "Brand/Advertiser" is a
*persona* (a brand growing demand across the marketplace → AdAnalytics). "Ads-Manager-lands-on-AdAnalytics"
conflates the two. Recommended model below treats them as orthogonal but both nav-scoping.

**Recommendation (see §9 for the full design).**
- A single **`navFor(persona, role)`** allow-list drives both the sidebar and route guards.
- Per-persona home is already half-done — extend it to be **role-aware** (Ads Manager → `/m/m13`; Catalog
  Manager → `/m/m03`; Ops Manager → `/today`).
- **Brand persona swaps the chrome:** brand name + brand selector replace the seller selector; the seller
  Decision Terminal rail is replaced by a brand "opportunities" rail or hidden.
- **RBAC actually gates:** non-permitted surfaces 404→home; write actions on out-of-scope surfaces render
  disabled with a "your role can't do this" reason.

### P0-2 · Three "NSMs" should be one leading NSM + a metric tree
**Evidence.** IPOR, SHI≡MHI, and CHI appear together on Today, Growth, Health, Console, and the Terminal
rail, each styled as a headline. None is *leading* — IPOR and CHI are quality outcomes; SHI is a
satisfaction composite. All three are **lagging**.

**Why it's wrong.** An NSM is the *single* leading number that predicts whether the product is winning.
Three headline metrics means no one knows which one to move, and a brand persona sees seller metrics that
don't apply to it at all.

**Recommendation — collapse to one NSM, demote the rest to a 3-tier tree:**

- **L0 · The NSM (one, leading): "Trusted Automation Rate" (TAR)** — the share of operational decisions the
  system carries to a *governed, ledger-verified* outcome without unplanned human escalation, holding
  ledger precision ≥ 85%. *Why this one:* it spans all three pillars (every pillar emits governed
  decisions), it directly measures the product's core promise (auto-handle the routine, surface only what
  matters), and it is **leading** — rising trust-in-automation precedes retention, expansion, and realized
  ₹. The precision floor stops it being gamed by auto-executing trivia.
  *(Runner-up if you prefer a value-anchored NSM: **ledger-verified ₹ protected/recovered per active
  seller per week** — more concrete, slightly more lagging. Pick one; don't run both as NSMs.)*
- **L1 · Primary metrics (one per sub-system — "is this part working?"):** Fulfilment/promise → **IPOR**;
  Logistics/SCALE → **CHI**; Seller success/retention → **SHI≡MHI**; AdAnalytics → **funnel-gap closure /
  realized campaign ROI**; Finance → **reconciliation accuracy / dispute recovery rate**.
- **L2 · Supporting/diagnostic:** phantom %, cutoff-breach rate, RTO%, SLA-breach rate, ledger precision,
  approval latency, auto-execute share.

**Surface rule:** the NSM (TAR) is the *only* metric that appears on every persona's home + the rail. Each
sub-system surface shows *its* L1 primary + relevant L2s. A brand persona's home shows the AdAnalytics L1,
never IPOR/SHI/CHI.

### P0-3 · The copilot is a stub that implies an interaction it can't do
**Evidence.** `AskPanel` has **no input field** — it's four hardcoded suggested asks. The app has **no
text inputs anywhere** (only selects + sliders). "Ask Helm" with a chat-like affordance invites typing that
silently isn't supported.
**Recommendation.** Either (a) give it a real (even if grounded/canned-NLU) input that parses to a route /
sim / decision, or (b) rename it honestly ("Quick actions") and drop the chat affordance. (a) is the
on-brand choice and is the single highest-leverage intuitiveness fix — a working ask-bar doubles as the
missing global search.

---

## P1 — Intuitiveness ("no manual needed")

- **Acronym density, zero inline help.** IPOR, ATP, phantom, ROBD, SPF, SOV, CHI, NDR, RTO, FBF, IPOR, MHI
  appear with no tooltips/definitions in-product (they're only in README/DOCTRINE — i.e., a manual). A
  first-time operator cannot decode the Terminal rail. **Fix:** a hoverable glossary token / `<Term>`
  primitive; define on first appearance per surface.
- **No global search.** A 31-module + 5-entity portal with no search is hard to operate. **Fix:** the
  ask-bar (P0-3) doubles as search across orders/SKUs/decisions/modules.
- **No first-run / "start here."** Nothing tells a new user what to do first. Today opens to "312 decisions"
  with no orientation. **Fix:** a dismissible first-run strip per persona ("You're the Operator — clear the
  6 calls that need you →"), and richer empty states that teach.
- **Always-on seller rail.** The 300px Decision Terminal is rendered for every persona including brand/admin,
  showing seller-scoped data that's irrelevant outside the operator/owner context. **Fix:** rail content (or
  presence) keys off persona.
- **The mental model isn't taught.** "Agents operate modules; you approve the calls that matter" is the
  whole thesis but a user must infer it. **Fix:** one-line scaffolding on Today + Architecture as the
  explainer, linked from a persistent "?".

---

## Items that don't make sense / are incoherent

- **Brand persona wearing seller chrome** (P0-1) — the single most jarring incoherence.
- **Split entity-switching** — sellers in the top bar, brands inside a surface.
- **Persona × role has undefined semantics** — what is "Operator persona + Ads Manager role"? The product
  never says; the combination is selectable and meaningless.
- **M2 "Home Dashboard" is a generic stub.** It's the only module without a custom surface (falls to
  `ModuleSurface`), and the spec says it's "folded into Today + Growth" — so the nav item + stub are
  vestigial. Either redirect `/m/m02 → /today` or drop it from the nav.
- **`ModuleSurface` fallback copy is now stale** ("Deepened in its build chunk") — everything is built;
  the only thing that reaches it is M2.
- **"No-input" product.** With zero text fields, you can't actually *do* the things the modules depict
  (search a catalog, edit a listing, write a claim note). Fine as a deterministic demo — but it caps how
  "operable" the portal can feel, and should be stated honestly rather than implied otherwise.

---

## Redundancies

- **M15 Pricing vs M25 Repricing** — heavily overlapping price-management surfaces. Consider merging into
  one "Pricing & Buy-Box" surface with a rules tab, or clearly differentiate (manual price vs automated
  rules) in the headers so a user knows which to use.
- **M2 Home Dashboard** — redundant with Today + Growth (above).
- **Brand "Campaign Manager / Audiences / Brandstore / Wallet" are referenced but not built.** The spec
  lists them as Brand-persona surfaces; only AdAnalytics exists. The Gap-to-Campaign hero "launches via
  Campaign Manager (M13)" as a write-back *string*, not a real brand surface. So the Brand persona is a
  one-surface persona — thinner than the spec implies. (Missing, not redundant — but it makes the
  brand-nav scoping in P0-1 nearly trivial, which is itself a tell.)
- **IPOR / SHI repeated** across Today, Growth, Health, Console, rail (folded into P0-2).

---

## First-use heuristic scorecard

| Heuristic | Verdict |
|---|---|
| Can a new user tell what to do first? | ✗ no orientation |
| Is the nav scoped to the user's job? | ✗ everyone sees everything |
| Are domain terms decodable in-product? | ✗ acronyms, no tooltips |
| Can you search / ask? | ✗ no input anywhere |
| Is the home right for who logged in? | ⚠ per-persona yes, per-role no |
| Are numbers trustworthy + consistent? | ✓ strong |
| Is the primary action obvious on each surface? | ✓ mostly (review-first CTA) |
| Does each surface explain itself? | ⚠ headers help; jargon hurts |

---

## §8 — Prioritized remediation

**P0 (make it coherent — ~1–2 chunks)**
1. `navFor(persona, role)` allow-list → sidebar + route guards; role-aware homes; RBAC actually gates.
2. Brand persona chrome (brand selector replaces seller selector; brand rail or none).
3. Collapse to **one NSM (TAR)** + the L1/L2 tree; rewrite the rail + each home to the tree.
4. Ask-bar with a real grounded input (doubles as global search) — or honest rename.

**P1 (make it teachable — ~1 chunk)**
5. `<Term>` glossary tooltips on first appearance; richer teaching empty states.
6. Per-persona first-run strip ("you are X — do Y first").
7. Persona-keyed Decision Terminal rail.

**P2 (tidy — ~½ chunk)**
8. Merge or differentiate M15/M25; redirect or drop M2; refresh the `ModuleSurface` fallback copy; build
   (or formally cut) the Brand persona's Campaign Manager / Audiences / Brandstore / Wallet.

---

## §9 — Proposed access & navigation model

**Two orthogonal axes, both nav-scoping:**
- **Persona** = whole-product lens + entity type: Operator/Owner (seller entity), Platform-Admin/KAM
  (platform), Brand/Advertiser (brand entity).
- **RBAC role** = permission scope *within* a seller account: Admin/Owner, Ops Manager, Catalog Manager,
  Ads Manager.

**`navFor(persona, role)` allow-lists (illustrative):**
- **Operator** → Today, Decisions, Studio, Simulate, Ask, Logistics/SCALE + the operational modules the
  role permits. Home: Today.
- **Owner** → Growth & P&L, Wins, Cash, Seller P&L, Simulate, Policy Engine. Home: Growth & P&L.
- **Platform-Admin/KAM** → Console, Policy library, Architecture. Home: Console. (Hide seller-operational
  modules; show cross-seller views.)
- **Brand/Advertiser** → AdAnalytics, Campaign Manager, Audiences, Brandstore, Wallet/Billing, Simulate,
  Ask. Home: AdAnalytics. Chrome: brand selector, brand rail. **No** seller modules.
- **RBAC overlay (within a seller persona):** Ops Manager hides Pricing + Stock edit; Catalog Manager →
  Listing/Studio only, home `/m/m03`; Ads Manager → Ads/Campaign + read-only analytics, home `/m/m13`.

**Enforcement:** one guard component reads `navFor` for both the sidebar render and a route wrapper
(redirect to home if not allowed); write-affordances check a `can(role, action)` helper.

*This is the change that most increases "operability" per unit effort — it makes the product legible by
showing each user only their job.*
