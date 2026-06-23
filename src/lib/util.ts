// Demo "now" - the whole seeded world is anchored to this instant (IST).
export const DEMO_NOW = '2026-06-22T21:30:00+05:30';

// Deterministic PRNG so the seeded world is identical on every reload (and in tests).
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

export function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)] as T;
}

export function randInt(rng: () => number, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function pad(prefix: string, n: number): string {
  return `${prefix}-${String(n).padStart(4, '0')}`;
}

// minutes before a base ISO instant, returned as an ISO string (display converts to IST).
export function minutesBefore(baseISO: string, minutes: number): string {
  return new Date(new Date(baseISO).getTime() - minutes * 60000).toISOString();
}

export function daysBefore(baseISO: string, days: number): string {
  return minutesBefore(baseISO, days * 24 * 60);
}
