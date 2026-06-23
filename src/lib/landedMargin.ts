import type { LandedMargin, MarginLine, Money, Provenance, ShippingZone } from '../types';
import { DEMO_NOW } from './util';
import {
  COLLECTION_PCT, COST_OF_CAPITAL, GST_ON_FEES_PCT, TCS_PCT, TDS_PCT,
  fixedFeePaise, getCategoryCommissionPct, shippingPaise,
} from './rateCard';
import { APOLOGY_PAISE, CS_HANDLING_PAISE, LTV, PCHURN, type BuyerType } from './ltv';

export type LandedMarginInput = {
  category: string;
  sellingPricePaise: Money; // per unit
  qty: number;
  weightGrams: number;
  zone: ShippingZone;
  returnPropensity: number; // 0..1
  weightProvenance?: Provenance; // set when dims came from Vision (projected)
  adSpendPaise?: Money;
  storagePaise?: Money;
  daysToPayout?: number;
};

const measured = (source: string): Provenance => ({ basis: 'measured', source, asOf: DEMO_NOW });
const derived = (source: string): Provenance => ({ basis: 'derived', source, asOf: DEMO_NOW });
const projected = (source: string, confidence: number): Provenance => ({
  basis: 'projected', confidence, source, asOf: DEMO_NOW,
});

// THE spine. One pure deterministic function; every surface that touches money calls it.
// All values are integer paise, so the breakdown ties out to the paisa.
export function computeLandedMargin(input: LandedMarginInput): LandedMargin {
  const revenue = input.sellingPricePaise * input.qty;
  const commission = Math.round((revenue * getCategoryCommissionPct(input.category)) / 100);
  const collection = Math.round((revenue * COLLECTION_PCT) / 100);
  const fixed = fixedFeePaise(input.sellingPricePaise) * input.qty;
  const shipping = shippingPaise(input.weightGrams, input.zone) * input.qty;
  const feeSum = commission + collection + fixed + shipping;
  const gstOnFees = Math.round((feeSum * GST_ON_FEES_PCT) / 100);
  const tcs = Math.round((revenue * TCS_PCT) / 100);
  const tds = Math.round((revenue * TDS_PCT) / 100);
  const returnRisk = Math.round(input.returnPropensity * shipping * 2); // fwd + reverse leg
  const ads = input.adSpendPaise ?? 0;
  const storage = input.storagePaise ?? 0;
  const wcc = Math.round((revenue * (input.daysToPayout ?? 7) * COST_OF_CAPITAL) / 365);

  const lines: MarginLine[] = [
    { label: 'Selling price', valuePaise: revenue, provenance: measured('order') },
    { label: 'Commission', valuePaise: -commission, provenance: measured('rate-card') },
    { label: 'Collection fee', valuePaise: -collection, provenance: measured('rate-card') },
    { label: 'Fixed fee', valuePaise: -fixed, provenance: measured('rate-card') },
    {
      label: 'Shipping (dim-wt x zone)', valuePaise: -shipping,
      provenance: input.weightProvenance ?? measured('weighbridge'),
    },
    { label: 'GST on fees (18%)', valuePaise: -gstOnFees, provenance: derived('gst') },
    { label: 'TCS (1%)', valuePaise: -tcs, provenance: measured('tax') },
    { label: 'TDS (1%)', valuePaise: -tds, provenance: measured('tax') },
    {
      label: 'Returns-risk cost', valuePaise: -returnRisk,
      provenance: projected('forecasting', Math.max(0.6, 1 - input.returnPropensity)),
    },
  ];
  if (ads > 0) lines.push({ label: 'Ad spend', valuePaise: -ads, provenance: measured('ads') });
  if (storage > 0) lines.push({ label: 'Storage', valuePaise: -storage, provenance: measured('fbf') });
  lines.push({ label: 'Working-capital cost', valuePaise: -wcc, provenance: derived('cash') });

  const net = lines.reduce((sum, l) => sum + l.valuePaise, 0);
  return { revenuePaise: revenue, lines, netPaise: net, marginPct: revenue === 0 ? 0 : net / revenue };
}

// The economic-only lines a marketplace settlement does NOT deduct (they are real costs to the
// seller, but not money the marketplace withholds). Separating them lets a payout (what hits the
// bank) and the landed margin (the economic truth) both derive from this one engine.
const ECONOMIC_ONLY = new Set(['Returns-risk cost', 'Ad spend', 'Storage', 'Working-capital cost']);

// Net payout = revenue minus only the marketplace deductions. Ties out exactly to gross - fees.
export function marketplaceNetPaise(m: LandedMargin): Money {
  return m.lines.filter((l) => !ECONOMIC_ONLY.has(l.label)).reduce((s, l) => s + l.valuePaise, 0);
}
export function marketplaceFeesPaise(m: LandedMargin): Money {
  return m.revenuePaise - marketplaceNetPaise(m);
}

// The lines that appear on a settlement payout (marketplace deductions only). Used by M11 so the
// per-order breakdown reconciles gross - fees = net to the paisa, from the same engine.
export function marketplaceLines(m: LandedMargin): MarginLine[] {
  return m.lines.filter((l) => !ECONOMIC_ONLY.has(l.label));
}

export type CancelLine = { label: string; valuePaise: Money; provenance: Provenance };

// The LTV-loaded true cost of a cancellation/oversell (BUILD-PLAN-V2 S4). Reuses the one margin
// engine for lost contribution, so a kept promise nets above a booked-then-cancelled order by this.
export function cancellationTrueCost(input: LandedMarginInput, buyerType: BuyerType): { lines: CancelLine[]; totalPaise: Money } {
  const m = computeLandedMargin(input);
  const lostContribution = Math.max(0, m.netPaise);
  const ltvErosion = Math.round(PCHURN[buyerType] * LTV[buyerType]);
  const lines: CancelLine[] = [
    { label: 'Lost contribution', valuePaise: -lostContribution, provenance: projected('engine', 0.9) },
    { label: 'CS handling', valuePaise: -CS_HANDLING_PAISE, provenance: measured('cs') },
    { label: 'Apology credit', valuePaise: -APOLOGY_PAISE, provenance: measured('cs') },
    { label: `LTV erosion (${buyerType.replace('_', '-')})`, valuePaise: -ltvErosion, provenance: projected('ltv', 1 - PCHURN[buyerType]) },
  ];
  return { lines, totalPaise: lines.reduce((s, l) => s + l.valuePaise, 0) };
}
