import type { Money, ShippingZone } from '../types';

// Illustrative Indian-marketplace economics (BUILD-PLAN S10).
// NOT any real marketplace's published rates - editable config.
export const COLLECTION_PCT = 2; // % of selling price
export const GST_ON_FEES_PCT = 18; // GST charged on marketplace fees
export const TCS_PCT = 1; // tax collected at source (GST regime)
export const TDS_PCT = 1; // tax deducted at source (Income Tax Act) - shown as a distinct row
export const COST_OF_CAPITAL = 0.18; // annual, for working-capital cost

export type CategoryDef = { id: string; name: string; commissionPct: number };

export const CATEGORIES: CategoryDef[] = [
  { id: 'electronics', name: 'Consumer Electronics', commissionPct: 3 },
  { id: 'fashion', name: 'Fashion (Apparel)', commissionPct: 15 },
  { id: 'beauty', name: 'Beauty & Personal Care', commissionPct: 13 },
  { id: 'home', name: 'Home & Kitchen', commissionPct: 11 },
  { id: 'sports', name: 'Sports & Fitness', commissionPct: 12 },
  { id: 'toys', name: 'Toys & Baby', commissionPct: 10 },
  { id: 'books', name: 'Books & Media', commissionPct: 4 },
  { id: 'grocery', name: 'Grocery & Gourmet', commissionPct: 6 },
];

export function getCategoryCommissionPct(categoryId: string): number {
  return CATEGORIES.find((c) => c.id === categoryId)?.commissionPct ?? 10;
}

export function categoryName(categoryId: string): string {
  return CATEGORIES.find((c) => c.id === categoryId)?.name ?? categoryId;
}

// Fixed marketplace fee, slab by selling-price band (paise).
export function fixedFeePaise(sellingPricePaise: Money): Money {
  if (sellingPricePaise < 30000) return 1000; // < ₹300  -> ₹10
  if (sellingPricePaise < 100000) return 2500; // < ₹1000 -> ₹25
  return 5000; // ₹50
}

// Shipping by weight slab x zone (paise). First 500 g at base, each extra 500 g at 60%.
const SHIP_BASE: Record<ShippingZone, number> = {
  LOCAL: 3500,
  ZONAL: 5500,
  NATIONAL: 8500,
};
export function shippingPaise(weightGrams: number, zone: ShippingZone): Money {
  const slabs = Math.max(1, Math.ceil(weightGrams / 500));
  const base = SHIP_BASE[zone];
  return base + (slabs - 1) * Math.round(base * 0.6);
}
