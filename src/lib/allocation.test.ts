import { describe, expect, it } from 'vitest';
import { planAllocation } from './allocation';
import type { AtpSource, Order } from '../types';

const order: Order = {
  orderId: 'OD-X', sellerId: 's1', sku: 'SKU-1', title: 't', category: 'home', qty: 3,
  sellingPricePaise: 200000, state: 'CONFIRMED', fulfilmentType: 'HYBRID', paymentMode: 'PREPAID',
  buyerMasked: 'A', pincode: '560001', zone: 'NATIONAL', weightGrams: 600, placedAt: '', dispatchByAt: '', payoutEligible: false,
};

describe('planAllocation', () => {
  it('the cheapest-freight source loses when its phantom breaks the promise', () => {
    const sources: AtpSource[] = [
      { source: 'threepl_b', rawAtp: 4, qcHold: 2, damagedBlocked: 0, reserved: 0, scarcityReserve: 0 }, // cheapest freight, but reliable ~0
      { source: 'own_wh', rawAtp: 50, qcHold: 0, damagedBlocked: 0, reserved: 0, scarcityReserve: 0 }, // reliable
    ];
    const plan = planAllocation(order, sources, 'first_time');
    expect(plan.recommended?.source).toBe('own_wh');
    expect(plan.verdict).toBe('allocate');
    expect(plan.blockedByPhantom).toBe(true);
  });

  it('blocks when no source can hold the promise', () => {
    const sources: AtpSource[] = [{ source: 'threepl_b', rawAtp: 2, qcHold: 1, damagedBlocked: 0, reserved: 0, scarcityReserve: 0 }];
    const plan = planAllocation({ ...order, qty: 5 }, sources, 'repeat');
    expect(plan.verdict).toBe('block');
  });
});
