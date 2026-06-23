import type { AgentId } from '../types';

export type ModuleGroup =
  | 'Onboarding & Platform' | 'Listing' | 'Inventory' | 'Fulfilment & Logistics'
  | 'Returns & Claims' | 'Pricing, Promotions & Ads' | 'Finance' | 'Health & Compliance'
  | 'Customer' | 'Brand, Intelligence & Channels' | 'Settings, Users & Support';

export type ModuleDataKind = 'orders' | 'skus' | 'returns' | 'claims' | 'settlements' | 'decisions' | 'generic';

export type ModuleDef = {
  id: string; code: string; title: string;
  group: ModuleGroup; agent?: AgentId; data: ModuleDataKind; blurb: string;
};

// All 31 modules. Module numbers preserved for traceability (SPEC section 5).
export const MODULES: ModuleDef[] = [
  { id: 'm01', code: 'M1', title: 'Onboarding & Registration', group: 'Onboarding & Platform', agent: 'compliance', data: 'generic', blurb: 'Resumable KYC/GST/bank onboarding with a Go-live gate.' },
  { id: 'm20', code: 'M20', title: 'Auth, Security & Integrations', group: 'Onboarding & Platform', data: 'generic', blurb: 'Login/2FA, audit log, KYC/payment/courier/e-invoice integrations.' },
  { id: 'm03', code: 'M3', title: 'Catalog Management', group: 'Listing', agent: 'listing', data: 'skus', blurb: 'Add-a-listing flow, lifecycle, quality score.' },
  { id: 'm04', code: 'M4', title: 'Listing of SKUs (single + bulk)', group: 'Listing', agent: 'listing', data: 'skus', blurb: 'Single + bulk SKU create/edit, variants, validation.' },
  { id: 'm19', code: 'M19', title: 'AI Cataloging & Creative Studio', group: 'Listing', agent: 'listing', data: 'skus', blurb: 'Snap-to-list, dims-from-photo, beautification, attribute fill.' },
  { id: 'm05', code: 'M5', title: 'Inventory Management', group: 'Inventory', agent: 'inventory', data: 'skus', blurb: 'Stock per SKU/FC, reorder alerts, aging.' },
  { id: 'm21', code: 'M21', title: 'Fulfilment-by-Marketplace (FBF)', group: 'Inventory', agent: 'inventory', data: 'skus', blurb: 'FC allocation, inbound ASN, storage fees, reimbursement.' },
  { id: 'm06', code: 'M6', title: 'Order Management & Fulfilment', group: 'Fulfilment & Logistics', agent: 'fulfilment', data: 'orders', blurb: 'Guarded order lifecycle, invoice/label, manifest, tracking.' },
  { id: 'm07', code: 'M7', title: 'Picking by Cutoff & Priority', group: 'Fulfilment & Logistics', agent: 'fulfilment', data: 'orders', blurb: 'Cutoff countdowns, priority pick queue, pick/pack lists.' },
  { id: 'm08', code: 'M8', title: 'Delivery Speed - SDD/NDD', group: 'Fulfilment & Logistics', agent: 'fulfilment', data: 'orders', blurb: 'Same/next-day opt-in, pincode eligibility, delivery promise.' },
  { id: 'm23', code: 'M23', title: 'Shipping Disputes, NDR & RTO', group: 'Fulfilment & Logistics', agent: 'logistics', data: 'orders', blurb: 'Weight-discrepancy, NDR reattempt, RTO, packing-video VMS.' },
  { id: 'm09', code: 'M9', title: 'Returns Management', group: 'Returns & Claims', agent: 'returns', data: 'returns', blurb: 'Return stages, QC resalable/damaged/wrong-item/empty-box.' },
  { id: 'm10', code: 'M10', title: 'Claims (SPF) & Disputes', group: 'Returns & Claims', agent: 'returns', data: 'claims', blurb: 'SPF claims with evidence, claim window, Claim ID, appeals.' },
  { id: 'm15', code: 'M15', title: 'Pricing', group: 'Pricing, Promotions & Ads', agent: 'pricing', data: 'skus', blurb: 'MRP/selling price, Buy-Box indicator, smart-pricing rules.' },
  { id: 'm25', code: 'M25', title: 'Repricing & Buy-Box Engine', group: 'Pricing, Promotions & Ads', agent: 'pricing', data: 'skus', blurb: 'Rules-based repricing, competitor tracking, Buy-Box diagnostics.' },
  { id: 'm14', code: 'M14', title: 'Promotions, Deals & Events', group: 'Pricing, Promotions & Ads', agent: 'growth', data: 'decisions', blurb: 'Coupons, flash sales, marketplace event participation.' },
  { id: 'm13', code: 'M13', title: 'Growth via Ads', group: 'Pricing, Promotions & Ads', agent: 'growth', data: 'decisions', blurb: 'Campaigns, bid/budget, ROAS/ACoS, ad wallet.' },
  { id: 'm11', code: 'M11', title: 'Payments & Payouts', group: 'Finance', agent: 'finance', data: 'settlements', blurb: 'Settlement cycles, per-order payout that reconciles, UTRs.' },
  { id: 'm22', code: 'M22', title: 'Tax & GST Compliance', group: 'Finance', agent: 'finance', data: 'settlements', blurb: 'GSTR-1/3B, TCS/TDS recon, e-invoicing IRN/QR, e-way bills.' },
  { id: 'm28', code: 'M28', title: 'Seller Financing & Wallet', group: 'Finance', agent: 'finance', data: 'generic', blurb: 'Working-capital loans, unified ad/fee wallet, deposits.' },
  { id: 'm12', code: 'M12', title: 'Performance & Account Health', group: 'Health & Compliance', agent: 'health', data: 'generic', blurb: 'Scorecard vs thresholds, tier, consequences, reinstatement.' },
  { id: 'm30', code: 'M30', title: 'Policy & Compliance Center', group: 'Health & Compliance', agent: 'compliance', data: 'generic', blurb: 'BIS/FSSAI/EPR docs, violations, agreement re-acceptance.' },
  { id: 'm24', code: 'M24', title: 'Ratings, Reviews & Q&A', group: 'Customer', agent: 'voc', data: 'generic', blurb: 'Review feed, respond, fake-review flagging, product Q&A.' },
  { id: 'm26', code: 'M26', title: 'Brand Suite', group: 'Brand, Intelligence & Channels', agent: 'listing', data: 'generic', blurb: 'Brand registry, IP takedown, storefront, A+ content, analytics.' },
  { id: 'm27', code: 'M27', title: 'Business Intelligence & Insights', group: 'Brand, Intelligence & Channels', data: 'generic', blurb: 'Demand forecasting, benchmarking, search terms, funnels.' },
  { id: 'm31', code: 'M31', title: 'Multi-Channel Syndication', group: 'Brand, Intelligence & Channels', agent: 'growth', data: 'generic', blurb: 'Syndicate catalog to value/quick-commerce/international.' },
  { id: 'm29', code: 'M29', title: 'Developer API & Integrations', group: 'Brand, Intelligence & Channels', data: 'generic', blurb: 'API keys, webhooks with a delivery log, connector marketplace.' },
  { id: 'm16', code: 'M16', title: 'Settings & Operations Calendar', group: 'Settings, Users & Support', agent: 'fulfilment', data: 'generic', blurb: 'Holiday marking, working hours, operating-day override.' },
  { id: 'm17', code: 'M17', title: 'Users & Roles', group: 'Settings, Users & Support', data: 'generic', blurb: 'RBAC: Admin/Ops/Catalog/Ads scopes across every surface.' },
  { id: 'm18', code: 'M18', title: 'Support, KAM & Escalations', group: 'Settings, Users & Support', data: 'generic', blurb: 'KAM card, ticketing, escalation matrix, knowledge base.' },
  { id: 'm02', code: 'M2', title: 'Home Dashboard', group: 'Settings, Users & Support', data: 'generic', blurb: 'Folded into Today (Operator) and Growth & P&L (Owner).' },
];

export const MODULE_GROUPS: ModuleGroup[] = [
  'Listing', 'Inventory', 'Fulfilment & Logistics', 'Returns & Claims',
  'Pricing, Promotions & Ads', 'Finance', 'Health & Compliance', 'Customer',
  'Brand, Intelligence & Channels', 'Settings, Users & Support', 'Onboarding & Platform',
];

export function moduleById(id: string): ModuleDef | undefined {
  return MODULES.find((m) => m.id === id);
}
