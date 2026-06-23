import type { Persona, RbacRole } from '../types';
import type { ModuleGroup } from './modules';
import { moduleById } from './modules';

// Persona/role-scoped access (PRODUCT-REVIEW P0-1). Persona = the whole-product lens + entity type;
// RBAC role = permission scope within a seller account. One function drives the sidebar, the home,
// the chrome, the rail, and the route guard - so each login sees only its job.

export type NavView = {
  home: string;
  aiNav: string[]; // allowed Intelligence-nav routes (order taken from AI_NAV)
  moduleGroups: ModuleGroup[]; // [] hides the operational surface entirely (brand)
  chrome: 'seller' | 'brand';
  showRail: boolean;
};

const OPS_AI = ['/today', '/decisions', '/studio', '/simulate', '/scale', '/selection', '/playground'];
const OWNER_AI = ['/growth', '/pnl', '/cash', '/wins', '/policy', '/simulate', '/selection', '/playground'];
const ADMIN_AI = ['/console', '/architecture', '/policy'];
const BRAND_AI = ['/adanalytics', '/brand/campaigns', '/brand/audiences', '/brand/store', '/brand/wallet', '/simulate'];

const ALL_GROUPS: ModuleGroup[] = [
  'Onboarding & Platform', 'Listing', 'Inventory', 'Fulfilment & Logistics', 'Returns & Claims',
  'Pricing, Promotions & Ads', 'Finance', 'Health & Compliance', 'Customer',
  'Brand, Intelligence & Channels', 'Settings, Users & Support',
];

export function navView(persona: Persona, role: RbacRole): NavView {
  if (persona === 'brand') return { home: '/adanalytics', aiNav: BRAND_AI, moduleGroups: [], chrome: 'brand', showRail: false };
  if (persona === 'admin') return { home: '/console', aiNav: ADMIN_AI, moduleGroups: ALL_GROUPS, chrome: 'seller', showRail: true };
  // seller personas (operator / owner) with the RBAC overlay
  if (role === 'catalog_manager') return { home: '/m/m03', aiNav: ['/today', '/studio', '/simulate'], moduleGroups: ['Listing'], chrome: 'seller', showRail: true };
  if (role === 'ads_manager') return { home: '/m/m13', aiNav: ['/today', '/simulate'], moduleGroups: ['Pricing, Promotions & Ads', 'Brand, Intelligence & Channels'], chrome: 'seller', showRail: true };
  const base = persona === 'owner' ? OWNER_AI : OPS_AI;
  if (role === 'ops_manager') return { home: persona === 'owner' ? '/growth' : '/today', aiNav: base.filter((k) => k !== '/policy'), moduleGroups: ALL_GROUPS.filter((g) => g !== 'Pricing, Promotions & Ads'), chrome: 'seller', showRail: true };
  // admin_owner - the full persona
  return { home: persona === 'owner' ? '/growth' : '/today', aiNav: base, moduleGroups: ALL_GROUPS, chrome: 'seller', showRail: true };
}

// Route guard: may this path be shown under this view? (home + allowed AI nav + allowed modules.)
export function pathAllowed(path: string, view: NavView): boolean {
  if (path === view.home || path === '/') return true;
  if (view.aiNav.includes(path)) return true;
  if (path.startsWith('/m/')) {
    if (path === '/m/m02') return false; // vestigial Home Dashboard - folded into Today/Growth
    const g = moduleById(path.slice(3))?.group;
    return !!g && view.moduleGroups.includes(g);
  }
  return false;
}

export const ROLE_LABEL: Record<RbacRole, string> = {
  admin_owner: 'Admin / Owner', ops_manager: 'Ops Manager', catalog_manager: 'Catalog Manager', ads_manager: 'Ads Manager',
};
