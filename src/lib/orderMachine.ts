import type { Order, OrderState } from '../types';

// The guarded order lifecycle (BUILD-PLAN S9). Only these transitions are legal; the UI never
// offers an illegal move. HANDED_OVER is the anchor: stock hard-decrements and the courier-scan
// weight is recorded there (not at "shipped").
export const TRANSITIONS: Record<OrderState, OrderState[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED_PRE_SHIP'],
  CONFIRMED: ['PACKED', 'CANCELLED_PRE_SHIP'],
  PACKED: ['READY_TO_SHIP', 'CANCELLED_PRE_SHIP'],
  READY_TO_SHIP: ['HANDED_OVER', 'CANCELLED_PRE_SHIP'],
  HANDED_OVER: ['HUB_SCAN'],
  HUB_SCAN: ['SHIPPED', 'LOST_IN_TRANSIT'],
  SHIPPED: ['OUT_FOR_DELIVERY', 'LOST_IN_TRANSIT'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'DELIVERY_ATTEMPTED'],
  DELIVERY_ATTEMPTED: ['REATTEMPT_SCHEDULED', 'RTO_INITIATED'],
  REATTEMPT_SCHEDULED: ['OUT_FOR_DELIVERY'],
  DELIVERED: ['RETURN_REQUESTED'],
  RTO_INITIATED: ['RTO_IN_TRANSIT'],
  RTO_IN_TRANSIT: ['RTO_RECEIVED'],
  RTO_RECEIVED: [],
  LOST_IN_TRANSIT: [],
  CANCELLED_PRE_SHIP: [],
  CANCELLED_POST_SHIP: [],
  RETURN_REQUESTED: ['RETURN_APPROVED'],
  RETURN_APPROVED: ['RETURN_IN_TRANSIT'],
  RETURN_IN_TRANSIT: ['RETURN_RECEIVED'],
  RETURN_RECEIVED: ['REFUNDED', 'REPLACED'],
  REFUNDED: [],
  REPLACED: [],
};

export function nextStates(o: Order): OrderState[] {
  return TRANSITIONS[o.state] ?? [];
}

// Verb shown on the action button that moves an order INTO this state.
export const ACTION_LABEL: Record<OrderState, string> = {
  PENDING: 'Reset to new',
  CONFIRMED: 'Confirm',
  PACKED: 'Pack (invoice + label)',
  READY_TO_SHIP: 'Mark ready to ship',
  HANDED_OVER: 'Hand over to courier',
  HUB_SCAN: 'Record hub scan (weigh)',
  SHIPPED: 'Mark shipped (manifest)',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERY_ATTEMPTED: 'Record failed attempt',
  REATTEMPT_SCHEDULED: 'Schedule reattempt',
  DELIVERED: 'Mark delivered',
  CANCELLED_PRE_SHIP: 'Cancel',
  CANCELLED_POST_SHIP: 'Cancel (post-ship)',
  LOST_IN_TRANSIT: 'Mark lost in transit',
  RTO_INITIATED: 'Initiate RTO',
  RTO_IN_TRANSIT: 'RTO in transit',
  RTO_RECEIVED: 'RTO received',
  RETURN_REQUESTED: 'Request return',
  RETURN_APPROVED: 'Approve return',
  RETURN_IN_TRANSIT: 'Return in transit',
  RETURN_RECEIVED: 'Receive return',
  REFUNDED: 'Refund',
  REPLACED: 'Replace',
};

// Human-readable state for display.
export const STATE_LABEL: Record<OrderState, string> = {
  PENDING: 'New', CONFIRMED: 'Confirmed', PACKED: 'Packed', READY_TO_SHIP: 'Ready to ship',
  HANDED_OVER: 'Handed over', HUB_SCAN: 'Hub scan', SHIPPED: 'Shipped', OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERY_ATTEMPTED: 'Delivery attempted', REATTEMPT_SCHEDULED: 'Reattempt scheduled', DELIVERED: 'Delivered',
  CANCELLED_PRE_SHIP: 'Cancelled', CANCELLED_POST_SHIP: 'Cancelled', LOST_IN_TRANSIT: 'Lost in transit',
  RTO_INITIATED: 'RTO initiated', RTO_IN_TRANSIT: 'RTO in transit', RTO_RECEIVED: 'RTO received',
  RETURN_REQUESTED: 'Return requested', RETURN_APPROVED: 'Return approved', RETURN_IN_TRANSIT: 'Return in transit',
  RETURN_RECEIVED: 'Return received', REFUNDED: 'Refunded', REPLACED: 'Replaced',
};

// Side effect shown when an action moves the order INTO this state.
export const SIDE_EFFECT: Partial<Record<OrderState, string>> = {
  CONFIRMED: 'Reserves inventory',
  PACKED: 'Generates invoice + label, prompts the VMS packing video',
  HANDED_OVER: 'Hard-decrements stock, records courier-scan weight, issues the AWB',
  HUB_SCAN: 'Courier hub weighs the package; a discrepancy vs the flyer auto-files a dispute',
  SHIPPED: 'Creates the manifest',
  DELIVERED: 'Order becomes payout-eligible',
  DELIVERY_ATTEMPTED: 'Raises an NDR',
  RTO_RECEIVED: 'Opens the RTO payout path',
  RETURN_RECEIVED: 'QC then restock + payout reversal',
};

// The happy-path spine, for the lifecycle progress indicator.
export const HAPPY_PATH: OrderState[] = [
  'PENDING', 'CONFIRMED', 'PACKED', 'READY_TO_SHIP', 'HANDED_OVER', 'HUB_SCAN', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED',
];

// Tabs for the order dashboard, with the states each groups.
export const ORDER_TABS: { key: string; label: string; states: OrderState[] }[] = [
  { key: 'new', label: 'New', states: ['PENDING'] },
  { key: 'pack', label: 'To pack', states: ['CONFIRMED', 'PACKED'] },
  { key: 'ship', label: 'To ship', states: ['READY_TO_SHIP', 'HANDED_OVER', 'HUB_SCAN'] },
  { key: 'transit', label: 'In transit', states: ['SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERY_ATTEMPTED', 'REATTEMPT_SCHEDULED'] },
  { key: 'delivered', label: 'Delivered', states: ['DELIVERED'] },
  { key: 'exceptions', label: 'Exceptions', states: ['RTO_INITIATED', 'RTO_IN_TRANSIT', 'RTO_RECEIVED', 'LOST_IN_TRANSIT', 'CANCELLED_PRE_SHIP', 'RETURN_REQUESTED', 'RETURN_RECEIVED', 'REFUNDED'] },
];

export const DISPATCH_STATES: OrderState[] = ['PENDING', 'CONFIRMED', 'PACKED', 'READY_TO_SHIP'];

// Deterministic hours-to-cutoff for a dispatch-state order, so SLA pressure is realistic and stable
// (a mix of breached / imminent / comfortable) without depending on the seeded placement date.
export function hoursToCutoff(orderId: string): number {
  let h = 0;
  for (const c of orderId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return Math.round((((h % 250) / 10) - 3) * 10) / 10; // -3.0 .. +21.9
}

export function cutoffTone(hours: number): 'breach' | 'imminent' | 'ok' {
  if (hours < 0) return 'breach';
  if (hours < 2) return 'imminent';
  return 'ok';
}
