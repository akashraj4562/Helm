# Helm - AI-Native Seller Portal

An AI-native seller portal for a large Indian e-commerce marketplace (in the mould of Flipkart Seller Hub / Amazon Seller Central), **reframed from a system of record into an execution layer**. The 31 operational modules are the tools the agents operate and the evidence shown in review drawers; the AI decision layer turns reading-twelve-dashboards into approving-the-few-calls-that-matter.

Hypothetical portfolio build. Every flow works on seeded data on first run.

## Run

```bash
npm install
npm run dev        # -> http://127.0.0.1:5180   (NOT 5173; use 127.0.0.1, not localhost)
npm test           # vitest - landed-margin tie-out, seed consistency, order state machine
npm run typecheck  # tsc, strict
```

Port **5180** is fixed (`strictPort`) so it never collides with other local apps. Use `http://127.0.0.1:5180`.

## Two switchers (top bar)

- **View as** - switches the whole product view across **Operator (Meera)** / **Owner (Arjun)** / **Platform-Admin / KAM**, and switches between the three seeded sellers (different tier / health / claim states).
- **Role** - the seller-org RBAC scope (Admin/Owner, Ops Manager, Catalog Manager, Ads Manager).

## What's seeded vs real

- **Real code:** the Decision object + the single **landed-margin engine** (money in integer paise, ties out to the paisa), the **router + guardrails** (the only writer of routing/status), deterministic **confidence**, the **order state machine** (legal-only transitions + side effects), the **ledger**, and a **seed-consistency validator** that throws at startup if any cross-link breaks.
- **Seeded-as-real:** the agent recommendations, confidences, simulations, dims-from-photo, and write-backs. No live LLMs are required. The production direction (noted, not built) is an orchestrated agent swarm over real marketplace / ERP / bank / courier adapters.

## The golden path (about 5 minutes)

1. **Today** - "312 decisions overnight: 287 auto-executed, 19 in 4 patterns, 6 need you."
2. **Decisions** - open a need-you call -> evidence + landed-margin breakdown + ranked options -> **Approve** -> it writes back and lands a ledger entry.
3. **Growth & P&L** - recovered / protected value, reconciled to the ledger.
4. **Simulate** - opt only the SKUs that hold >= 12% landed margin into the sale.
5. **Decision Terminal** (right rail, every screen) - the live auto-executed -> platform/ERP feed.

## Hero flows (full agent loop, end to end)

Buy-Box repricing (M25) - order confirm+label+manifest (M6) - SPF claim auto-filing (M10) - snap-to-live listing (M19) - inventory reorder within cap (M5) - NDR reattempt (M23) - account-health 48h breach pre-emption (M12). Every other module is navigable and seeded; nothing is a dead stub.

## Structure

```
src/types/      Decision, Order, Money(=paise) ...        docs/SPEC-HELM.md   the build spec
src/lib/        landedMargin, routeDecision, confidence,   docs/BUILD-PLAN.md  P0 resolutions + sequence
                ledger, orderMachine, buildDecision        docs/DOCTRINE.md    one-page legible summary
src/seed/       generate (dependency graph) + validate     docs/reviews/       7-reviewer Gate-2 review
src/store/      Zustand world + actions
src/components/ EvidenceDrawer, GroupedList, shell, rail
src/surfaces/   the AI surfaces + the 31 module surfaces
```

See `docs/DOCTRINE.md` for the doctrine, the loop, the agent crew, and the business rules.
