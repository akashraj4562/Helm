import { describe, it, expect } from 'vitest';
import type { Brand, BrandMetrics } from '../types';
import { benchmark, cohortFor } from './cohorts';
import { brandFunnel, brandedSearchIndex, funnelMonotonic, sovPct, stage } from './adFunnel';

const brand = (id: string, rank: number, over: Partial<Brand> = {}): Brand => ({
  id, name: id, categoryId: 'beauty', categoryLabel: 'Baby Care', aspTier: 'Med', gmvRank: rank,
  sellerIds: ['s1'], visibility: 'on_platform', ...over,
});
const cat = Array.from({ length: 12 }, (_, i) => brand(`b${i + 1}`, i + 1));

describe('cohortFor (P0-4)', () => {
  it('leaders are the top 3 by GMV', () => {
    expect(cohortFor(cat, 'b8').leaders.map((b) => b.id)).toEqual(['b1', 'b2', 'b3']);
  });
  it('a mid brand gets up to 6 above + 3 below, non-inclusive of itself', () => {
    const c = cohortFor(cat, 'b8');
    expect(c.competitors.map((b) => b.id)).toEqual(['b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b9', 'b10', 'b11']);
    expect(c.competitors.find((b) => b.id === 'b8')).toBeUndefined();
  });
  it('a top-3 brand is itself a leader and never its own competitor', () => {
    const c = cohortFor(cat, 'b2');
    expect(c.leaders.map((b) => b.id)).toContain('b2');
    expect(c.competitors.every((b) => b.id !== 'b2')).toBe(true);
  });
  it('a near-bottom brand has fewer than 3 below', () => {
    const c = cohortFor(cat, 'b11');
    expect(c.competitors.filter((b) => Number(b.id.slice(1)) > 11)).toHaveLength(1);
  });
  it('benchmark is the unweighted mean', () => {
    expect(benchmark([brand('x', 1), brand('y', 2)], (b) => b.gmvRank)).toBe(1.5);
  });
});

const metrics = (over: Partial<BrandMetrics> = {}): BrandMetrics => ({
  brandId: 'b', impressions: 1000, adsImpressions: 300, organicSearchImpr: 400, paidSearchImpr: 100,
  searchQueries: 220, brandFilters: 80, awarenessU: 800, adsAwarenessU: 240,
  ppv: 500, adsPpv: 150, engagedPpv: 200, considerationU: 300, adsConsiderationU: 90,
  grossUnits: 120, revenuePaise: 1200000, purchaseU: 100, adsPurchaseU: 30, ...over,
});

describe('funnel (P0-3 / P0-5)', () => {
  it('organic + ads = total at every stage', () => {
    const f = brandFunnel(metrics());
    for (const s of [f.awareness, f.consideration, f.purchase!]) expect(s.organicU + s.adsU).toBe(s.totalU);
  });
  it('is monotonic: purchase <= consideration <= awareness', () => {
    expect(funnelMonotonic(brandFunnel(metrics()))).toBe(true);
    expect(funnelMonotonic(brandFunnel(metrics({ considerationU: 900 })))).toBe(false);
  });
  it('an external advertiser purchase is undefined, not zero, and still passes monotonic', () => {
    const f = brandFunnel(metrics({ purchaseU: undefined, grossUnits: undefined }));
    expect(f.purchase).toBeUndefined();
    expect(funnelMonotonic(f)).toBe(true);
  });
  it('stage clamps ads to total', () => {
    expect(stage(100, 130)).toEqual({ totalU: 100, adsU: 100, organicU: 0 });
  });
  it('sovPct uses an independent denominator and is 0 on empty scope', () => {
    expect(sovPct(250, 1000)).toBe(25);
    expect(sovPct(5, 0)).toBe(0);
  });
  it('Branded Search Index is an absolute count (queries + filters)', () => {
    expect(brandedSearchIndex(metrics())).toBe(300);
  });
});
