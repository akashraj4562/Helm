import type { Money } from './money';

export type SellerTier = 'Bronze' | 'Silver' | 'Gold' | 'Platinum';
export type HealthStatus = 'healthy' | 'at_risk' | 'suspended';
export type SellerStatus = 'onboarding' | 'active' | 'at_risk' | 'suspended';
export type ShippingZone = 'LOCAL' | 'ZONAL' | 'NATIONAL';

// Persona "View as" (whole-product view) vs RBAC role (permission scope within an account).
export type Persona = 'operator' | 'owner' | 'admin' | 'brand';
export type RbacRole = 'admin_owner' | 'ops_manager' | 'catalog_manager' | 'ads_manager';

export type SellerType = '1P' | '3P' | 'D2C'; // first-party (inventory-owned) / third-party / D2C-merchant (enablement)
export type Seller = {
  sellerId: string;
  name: string;
  legalName: string;
  gstin: string;
  tier: SellerTier;
  health: HealthStatus;
  healthScore: number; // 0..100
  city: string;
  state: string;
  status: SellerStatus;
  payoutOnHold: boolean;
  sellerType: SellerType;
  tenantId: string;
};

// A MaaS tenant: the platform run white-label by another marketplace, with its own policy/economics.
export type Tenant = { id: string; name: string; whiteLabel: boolean; commissionModel: 'standard' | 'zero_commission' };

export type Category = { id: string; name: string; commissionPct: number };

export type SkuStatus =
  | 'draft' | 'qc_pending' | 'active' | 'inactive' | 'blocked' | 'suppressed' | 'archived';

export type Sku = {
  sku: string;
  sellerId: string;
  title: string;
  category: string;
  mrpPaise: Money;
  pricePaise: Money;
  floorPaise: Money;
  stock: number;
  reserved: number;
  qualityScore: number; // 0..100
  status: SkuStatus;
  buyBoxWon: boolean;
  weightGrams: number;
  zone: ShippingZone;
  returnPropensity: number; // 0..1, projected
  sources?: AtpSource[]; // per-source ATP inputs for the Inventory Truth engine
  sensitivity?: import('./courier').Sensitivity; // SCALE SKU-sensitivity (default 'standard')
};

// Per-source stock inputs to the Reliable ATP engine (BUILD-PLAN-V2 S2).
export type AtpSource = {
  source: string; // key into the source-reliability register
  rawAtp: number;
  qcHold: number;
  damagedBlocked: number;
  reserved: number;
  scarcityReserve: number;
};
