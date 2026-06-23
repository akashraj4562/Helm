import { mulberry32 } from './util';

// The Cutoff Wall: a live, slot-wise view of dispatch throughput for "today" (BUILD-PLAN-V2 / M7).
// Per slot: orders in, processed so far, pending, and the buyer-cancellation rate (a leading
// promise-integrity signal). Deterministic per seller; a mid-day snapshot so some slots are done,
// one is live, and the rest are upcoming.
export type SlotStatus = 'done' | 'live' | 'upcoming';
export type CutoffSlot = {
  id: string; window: string; cutoff: string; speed: string;
  ordersIn: number; processed: number; pending: number; cancelled: number;
  cancelRatePct: number; status: SlotStatus; countdown?: string; elevated: boolean;
};
export type CutoffBoard = {
  asOf: string;
  slots: CutoffSlot[];
  maxIn: number;
  totals: { ordersIn: number; processed: number; pending: number; cancelled: number; cancelRatePct: number };
  liveSlot?: CutoffSlot;
};

const WALL_NOW = 14.33; // 14:20 IST - a live mid-day snapshot
const DEFS = [
  { id: 'sl1', window: '08:00-10:00', cutoff: '10:00', speed: 'Same-Day', start: 8, end: 10, base: 42, cr: 0.03 },
  { id: 'sl2', window: '10:00-12:00', cutoff: '12:00', speed: 'Next-Day', start: 10, end: 12, base: 68, cr: 0.025 },
  { id: 'sl3', window: '12:00-14:00', cutoff: '14:00', speed: 'Standard', start: 12, end: 14, base: 81, cr: 0.09 },
  { id: 'sl4', window: '14:00-16:00', cutoff: '16:00', speed: 'Standard', start: 14, end: 16, base: 74, cr: 0.035 },
  { id: 'sl5', window: '16:00-18:00', cutoff: '18:00', speed: 'Standard', start: 16, end: 18, base: 55, cr: 0.04 },
  { id: 'sl6', window: '18:00-20:00', cutoff: '20:00', speed: 'Next-Day', start: 18, end: 20, base: 38, cr: 0.05 },
];

function fmtCountdown(hoursLeft: number): string {
  const h = Math.floor(hoursLeft);
  const m = Math.round((hoursLeft - h) * 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function cutoffBoard(sellerId: string): CutoffBoard {
  const seed = [...sellerId].reduce((a, c) => a * 31 + c.charCodeAt(0), 7);
  const rng = mulberry32(seed);
  const scale = sellerId === 's1' ? 1.0 : sellerId === 's2' ? 0.7 : 0.5;

  const slots: CutoffSlot[] = DEFS.map((d) => {
    const ordersIn = Math.max(4, Math.round(d.base * scale * (0.9 + rng() * 0.2)));
    const cancelled = Math.round(ordersIn * d.cr);
    let status: SlotStatus;
    let processed: number;
    let countdown: string | undefined;
    if (d.end <= WALL_NOW) {
      status = 'done';
      processed = ordersIn - cancelled;
    } else if (d.start <= WALL_NOW && WALL_NOW < d.end) {
      status = 'live';
      const prog = (WALL_NOW - d.start) / (d.end - d.start);
      processed = Math.round((ordersIn - cancelled) * prog * 0.85);
      countdown = fmtCountdown(d.end - WALL_NOW);
    } else {
      status = 'upcoming';
      processed = 0; // a slot that has not opened cannot have dispatched orders
    }
    const pending = Math.max(0, ordersIn - processed - cancelled);
    return {
      id: d.id, window: d.window, cutoff: d.cutoff, speed: d.speed,
      ordersIn, processed, pending, cancelled,
      cancelRatePct: Math.round((cancelled / ordersIn) * 1000) / 10,
      status, countdown, elevated: d.cr >= 0.07,
    };
  });

  const totals = slots.reduce(
    (a, s) => ({ ordersIn: a.ordersIn + s.ordersIn, processed: a.processed + s.processed, pending: a.pending + s.pending, cancelled: a.cancelled + s.cancelled }),
    { ordersIn: 0, processed: 0, pending: 0, cancelled: 0 },
  );
  return {
    asOf: '14:20 IST',
    slots,
    maxIn: Math.max(...slots.map((s) => s.ordersIn)),
    totals: { ...totals, cancelRatePct: Math.round((totals.cancelled / totals.ordersIn) * 1000) / 10 },
    liveSlot: slots.find((s) => s.status === 'live'),
  };
}
