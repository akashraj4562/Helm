import { describe, expect, it } from 'vitest';
import { HAPPY_PATH, nextStates } from './orderMachine';
import type { Order, OrderState } from '../types';

const mk = (state: OrderState): Order => ({
  orderId: 'x', sellerId: 's1', sku: 'SKU-0001', title: 't', category: 'home', qty: 1,
  sellingPricePaise: 100000, state, fulfilmentType: 'SELF_SHIP', paymentMode: 'PREPAID',
  buyerMasked: 'A', pincode: '560001', zone: 'LOCAL', weightGrams: 500, placedAt: '', dispatchByAt: '', payoutEligible: false,
});

describe('orderMachine', () => {
  it('the happy path is a fully legal chain', () => {
    for (let i = 0; i < HAPPY_PATH.length - 1; i++) {
      expect(nextStates(mk(HAPPY_PATH[i]!))).toContain(HAPPY_PATH[i + 1]!);
    }
  });

  it('illegal transitions are never offered', () => {
    expect(nextStates(mk('PENDING'))).not.toContain('DELIVERED');
    expect(nextStates(mk('PENDING'))).not.toContain('HANDED_OVER');
    expect(nextStates(mk('CONFIRMED'))).not.toContain('SHIPPED');
  });

  it('terminal states have no further actions', () => {
    expect(nextStates(mk('REFUNDED'))).toHaveLength(0);
    expect(nextStates(mk('RTO_RECEIVED'))).toHaveLength(0);
    expect(nextStates(mk('CANCELLED_PRE_SHIP'))).toHaveLength(0);
  });
});
