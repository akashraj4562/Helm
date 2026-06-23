import { create } from 'zustand';
import type { Claim, Decision, DecisionStatus, OrderState, Persona, RbacRole } from '../types';
import { generateWorld, type World } from '../seed/generate';
import { DEMO_NOW } from '../lib/util';
import { precisionPct } from '../lib/ledger';
import { nextStates } from '../lib/orderMachine';
import { ACTIVE_BRAND_ID } from '../lib/brandSeed';

type ResolveAction = Extract<DecisionStatus, 'APPROVED' | 'DENIED' | 'OVERRIDDEN'>;

export function personaLabel(p: Persona): string {
  return p === 'operator' ? 'Meera (Operator)' : p === 'owner' ? 'Arjun (Owner)' : p === 'brand' ? 'Brand Manager' : 'Platform Admin';
}

// Deterministic "actual" jitter so an approved decision's ledger entry is never suspiciously exact.
function noiseFor(id: string): number {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return ((h % 21) - 10) / 100; // -0.10 .. +0.10
}

type State = {
  world: World;
  viewAs: Persona;
  activeSellerId: string;
  activeBrandId: string;
  rbacRole: RbacRole;
  openDecisionId: string | null;

  setViewAs: (p: Persona) => void;
  setActiveSeller: (id: string) => void;
  setActiveBrand: (id: string) => void;
  setRbacRole: (r: RbacRole) => void;
  openDecision: (id: string) => void;
  closeDrawer: () => void;
  resolveDecision: (id: string, action: ResolveAction) => void;
  addDecision: (d: Decision) => void;
  advanceOrder: (orderId: string, toState: OrderState) => void;
  addClaim: (c: Claim) => void;
  restockSku: (skuId: string, units: number) => void;
};

export const useStore = create<State>((set) => ({
  world: generateWorld(),
  viewAs: 'operator',
  activeSellerId: 's1',
  activeBrandId: ACTIVE_BRAND_ID,
  rbacRole: 'admin_owner',
  openDecisionId: null,

  setViewAs: (p) => set({ viewAs: p }),
  setActiveSeller: (id) => set({ activeSellerId: id }),
  setActiveBrand: (id) => set({ activeBrandId: id }),
  setRbacRole: (r) => set({ rbacRole: r }),
  openDecision: (id) => set({ openDecisionId: id }),
  closeDrawer: () => set({ openDecisionId: null }),
  // A surface proposes a new decision; it lands in the queue. The caller opens the drawer if needed
  // (review-routed proposals open; auto-executed ones land silently in the feed).
  addDecision: (d) => set((s) => ({ world: { ...s.world, decisions: [d, ...s.world.decisions] } })),
  addClaim: (c) => set((s) => ({ world: { ...s.world, claims: [c, ...s.world.claims] } })),
  restockSku: (skuId, units) => set((s) => ({ world: { ...s.world, skus: s.world.skus.map((sk) => (sk.sku === skuId ? { ...sk, stock: sk.stock + units } : sk)) } })),

  // The only path that advances an order. Rejects illegal transitions; applies the S9 side effects.
  advanceOrder: (orderId, toState) =>
    set((s) => {
      const order = s.world.orders.find((o) => o.orderId === orderId);
      if (!order || !nextStates(order).includes(toState)) return {};
      const orders = s.world.orders.map((o) => {
        if (o.orderId !== orderId) return o;
        let flyer = o.flyer;
        if (toState === 'PACKED' && !flyer) flyer = { serial: `FLY-${Math.floor(100000 + Math.random() * 899999)}`, measuredWeightGrams: o.weightGrams, lxbxh: '24x18x6 cm' };
        if (toState === 'HUB_SCAN' && flyer) {
          const hub = flyer.measuredWeightGrams + (Math.random() > 0.7 ? 120 : 10);
          flyer = { ...flyer, hubWeightGrams: hub, weightDisputeFlagged: Math.abs(hub - flyer.measuredWeightGrams) > 50 };
        }
        return {
          ...o,
          state: toState,
          flyer,
          awb: toState === 'HANDED_OVER' && !o.awb ? `AWB${Math.floor(100000 + Math.random() * 899999)}` : o.awb,
          payoutEligible: toState === 'DELIVERED' ? true : o.payoutEligible,
        };
      });
      let skus = s.world.skus;
      if (toState === 'CONFIRMED' || toState === 'HANDED_OVER') {
        skus = s.world.skus.map((sk) => {
          if (sk.sku !== order.sku) return sk;
          if (toState === 'CONFIRMED') return { ...sk, reserved: sk.reserved + order.qty }; // reserve
          return { ...sk, stock: Math.max(0, sk.stock - order.qty), reserved: Math.max(0, sk.reserved - order.qty) }; // hard-decrement
        });
      }
      return { world: { ...s.world, orders, skus } };
    }),

  // The single resolve path: a human acts -> status changes -> write-back -> a ledger entry appears.
  resolveDecision: (id, action) =>
    set((s) => {
      const target = s.world.decisions.find((d) => d.decisionId === id);
      if (!target) return {};
      const decisions = s.world.decisions.map((d) =>
        d.decisionId !== id
          ? d
          : {
              ...d,
              status: action,
              writeBackStatus: action === 'DENIED' ? ('na' as const) : ('written' as const),
              resolvedAt: DEMO_NOW,
              resolvedBy: personaLabel(s.viewAs),
            },
      );
      let ledger = s.world.ledger;
      if (action !== 'DENIED' && target.deltaPaise !== 0) {
        const predicted = target.deltaPaise;
        const actual = Math.round(predicted * (1 + noiseFor(id)));
        ledger = [
          {
            ledgerEntryId: `LG-${id}`, decisionId: id, agentId: target.agentId, sellerId: target.sellerId,
            metric: 'Verified outcome', predictedPaise: predicted, actualPaise: actual,
            precisionPct: precisionPct(predicted, actual), closedAt: DEMO_NOW,
          },
          ...ledger,
        ];
      }
      return { world: { ...s.world, decisions, ledger }, openDecisionId: null };
    }),
}));
