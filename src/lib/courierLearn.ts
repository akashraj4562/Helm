import { RESTORE_PERIODS, T_DOWN, T_UP, courier } from './courierRegistry';
import { mulberry32 } from './util';

// The Learn loop (REVIEW-SCALE D / AI-Engineer 1): a deterministic rolling-window reducer over
// courier delivery outcomes. Auto-DOWNGRADE when the latest window's failure rate exceeds T_DOWN;
// auto-RESTORE when the last RESTORE_PERIODS windows are all below T_UP (hysteresis, T_UP < T_DOWN).
// This is Helm's "Learn" self-correction applied to couriers - the same pattern as source downgrade.

export type LearnAction = 'downgrade' | 'restore' | 'hold';
export type LearnVerdict = { courierId: string; action: LearnAction; latestRate: number; windowRates: number[] };

// A deterministic seeded rolling window of per-period failure rates for a courier (4 weekly periods).
// delcon spikes in the latest period (the seeded fresh breach that penalised it today).
export function windowRates(courierId: string): number[] {
  const rng = mulberry32(courierId.split('').reduce((a, c) => a + c.charCodeAt(0), 0));
  const base = courier(courierId).base.rtoRate;
  const periods = [0, 1, 2, 3].map(() => Math.round((base * 0.7 + rng() * 0.06) * 1000) / 1000);
  if (courierId === 'delcon') periods[3] = 0.23; // the fresh breach above T_DOWN
  return periods;
}

export function evaluateLearning(courierId: string): LearnVerdict {
  const rates = windowRates(courierId);
  const latest = rates[rates.length - 1]!;
  let action: LearnAction = 'hold';
  if (latest > T_DOWN) action = 'downgrade';
  else if (rates.slice(-RESTORE_PERIODS).every((r) => r < T_UP)) action = 'restore';
  return { courierId, action, latestRate: latest, windowRates: rates };
}

// The seeded deviation alert (§7.6): which courier the loop reweighted today and the consequence.
export function deviationAlert(): { courierId: string; name: string; latestRate: number; thresholdPct: number } {
  const v = evaluateLearning('delcon');
  return { courierId: 'delcon', name: courier('delcon').name, latestRate: v.latestRate, thresholdPct: Math.round(T_DOWN * 100) };
}
