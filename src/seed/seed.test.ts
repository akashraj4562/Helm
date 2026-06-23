import { describe, expect, it } from 'vitest';
import { generateWorld } from './generate';
import { validateSeedConsistency } from './validate';
import { iporFor, todayCounts } from '../lib/selectors';
import { reliableAtpForSku } from '../lib/reliableAtp';
import { validateBrandWorld } from '../lib/brandSeed';

describe('seed', () => {
  it('generates an internally consistent world (no broken cross-links)', () => {
    expect(() => validateSeedConsistency(generateWorld())).not.toThrow();
  });

  it('the AdAnalytics brand world holds its invariants (org+ads=total, monotonic, external undefined)', () => {
    expect(() => validateBrandWorld()).not.toThrow();
  });

  it('s1 Today reconciles to 312 (287 auto / 19 one-tap / 6 need-you)', () => {
    const c = todayCounts(generateWorld().decisions, 's1');
    expect(c).toMatchObject({ total: 312, auto: 287, oneTap: 19, needYou: 6 });
  });

  it('is deterministic across runs', () => {
    expect(generateWorld().decisions.length).toBe(generateWorld().decisions.length);
  });

  it('v2: phantom ties out and IPOR is in range', () => {
    const w = generateWorld();
    w.skus.forEach((s) => {
      const a = reliableAtpForSku(s);
      expect(a.phantom).toBe(a.raw - a.reliable);
      expect(a.reliable).toBeLessThanOrEqual(a.raw);
    });
    const ip = iporFor(w.orders, 's1').iporPct;
    expect(ip).toBeGreaterThan(0);
    expect(ip).toBeLessThanOrEqual(100);
  });
});
