import type { Decision } from '../types';
import { todayCounts } from './selectors';

// The metric tree (PRODUCT-REVIEW P0-2). ONE North-Star, then per-sub-system primaries, then
// diagnostics. The NSM is the Perfect-Order family every marketplace seller portal lives by
// (Amazon ODR / Account Health, eBay Seller Standards, Flipkart scorecard) - here IPOR - made
// leading by predict-and-prevent. SHI/MHI, CHI, landed-margin, etc. are NOT North-Stars.

export const NSM = {
  key: 'IPOR',
  name: 'Inventory Perfect-Order Rate',
  short: 'IPOR',
  tagline: 'fulfilled-as-promised / accepted',
  why: 'the one North-Star - a falling IPOR predicts suspension, badge/Buy-Box loss, payout holds and buyer churn',
};

// L1 primary metrics, one per sub-system ("is this part working?").
export const PRIMARIES = {
  promise: 'IPOR',
  seller_success: 'SHI / MHI',
  logistics: 'CHI',
  ads: 'Funnel-gap closure',
  finance: 'Reconciliation accuracy',
  engine: 'Trusted Automation Rate',
} as const;

// Trusted Automation Rate - the L1 that says "is the AI engine itself working": the share of
// decisions the system carries without unplanned human escalation (auto-executed + 1-tap).
export function trustedAutomationRate(decisions: Decision[], sellerId: string): number {
  const c = todayCounts(decisions, sellerId);
  return c.total ? Math.round(((c.auto + c.oneTap) / c.total) * 100) : 0;
}
