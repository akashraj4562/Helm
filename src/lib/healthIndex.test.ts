import { describe, it, expect } from 'vitest';
import type { Seller } from '../types';
import { chiDragOnShi, healthIndexLabel, shiFor } from './healthIndex';

const seller = (over: Partial<Seller> = {}): Seller => ({
  sellerId: 's1', name: 'X', legalName: 'X', gstin: 'G', tier: 'Gold', health: 'healthy', healthScore: 80,
  city: 'Bengaluru', state: 'KA', status: 'active', payoutOnHold: false, sellerType: '3P', tenantId: 'helm', ...over,
});

describe('SHI is MHI - one function, two labels (REVIEW-SCALE H)', () => {
  it('labels by seller type only', () => {
    expect(healthIndexLabel('3P')).toBe('SHI');
    expect(healthIndexLabel('1P')).toBe('SHI');
    expect(healthIndexLabel('D2C')).toBe('MHI');
  });
  it('the construction is identical regardless of the label', () => {
    expect(shiFor(seller({ sellerType: '3P' }), 95)).toBe(shiFor(seller({ sellerType: 'D2C' }), 95));
  });
  it('SHI stays in a sane range', () => {
    const v = shiFor(seller(), 95);
    expect(v).toBeGreaterThan(0);
    expect(v).toBeLessThanOrEqual(100);
  });
});

describe('CHI drag bridges to SHI without folding in', () => {
  it('is zero when courier health is strong, positive when weak', () => {
    expect(chiDragOnShi(90)).toBe(0);
    expect(chiDragOnShi(60)).toBeGreaterThan(0);
  });
});
