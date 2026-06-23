import { describe, expect, it } from 'vitest';
import { computeLandedMargin } from './landedMargin';

// The spine's contract: the breakdown must tie out to the paisa, and money stays integer.
describe('computeLandedMargin', () => {
  it('net equals the exact sum of all lines (ties out to the paisa)', () => {
    const m = computeLandedMargin({
      category: 'fashion', sellingPricePaise: 149900, qty: 1,
      weightGrams: 400, zone: 'ZONAL', returnPropensity: 0.18, daysToPayout: 7,
    });
    const sum = m.lines.reduce((s, l) => s + l.valuePaise, 0);
    expect(m.netPaise).toBe(sum);
    expect(Number.isInteger(m.netPaise)).toBe(true);
    m.lines.forEach((l) => expect(Number.isInteger(l.valuePaise)).toBe(true));
  });

  it('revenue scales with quantity and margin stays a fraction of revenue', () => {
    const m = computeLandedMargin({
      category: 'electronics', sellingPricePaise: 1299900, qty: 3,
      weightGrams: 1200, zone: 'NATIONAL', returnPropensity: 0.05,
    });
    expect(m.revenuePaise).toBe(1299900 * 3);
    expect(m.marginPct).toBeCloseTo(m.netPaise / m.revenuePaise, 10);
  });

  it('a high-return-propensity SKU nets less than a low-return one, all else equal', () => {
    const base = {
      category: 'fashion', sellingPricePaise: 99900, qty: 1,
      weightGrams: 500, zone: 'LOCAL' as const,
    };
    const lowReturn = computeLandedMargin({ ...base, returnPropensity: 0.05 });
    const highReturn = computeLandedMargin({ ...base, returnPropensity: 0.4 });
    expect(highReturn.netPaise).toBeLessThan(lowReturn.netPaise);
  });
});
