import { describe, expect, it } from 'vitest';
import { computeReliableAtp } from './reliableAtp';
import type { AtpSource } from '../types';

const base: AtpSource = { source: 'own_wh', rawAtp: 100, qcHold: 0, damagedBlocked: 0, reserved: 0, scarcityReserve: 0 };

describe('reliableAtp', () => {
  it('phantom = raw - reliable, integer (ties out)', () => {
    const r = computeReliableAtp({ ...base, source: 'fbf', qcHold: 10, damagedBlocked: 5, reserved: 8 });
    expect(r.phantom).toBe(r.rawAtp - r.reliableAtp);
    expect(Number.isInteger(r.reliableAtp)).toBe(true);
  });

  it('clamps reliable at zero', () => {
    const r = computeReliableAtp({ ...base, rawAtp: 5, qcHold: 50 });
    expect(r.reliableAtp).toBe(0);
    expect(r.phantom).toBe(5);
  });

  it('a downgraded source yields less reliable than a fresh feed, all else equal', () => {
    const fresh = computeReliableAtp({ ...base, source: 'own_wh' });
    const downgraded = computeReliableAtp({ ...base, source: 'threepl_b' });
    expect(downgraded.reliableAtp).toBeLessThan(fresh.reliableAtp);
  });

  it('a fresh own-warehouse feed with no holds is nearly all reliable', () => {
    const r = computeReliableAtp({ ...base });
    expect(r.reliableAtp).toBeGreaterThanOrEqual(98);
  });
});
