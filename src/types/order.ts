import type { Money } from './money';
import type { ShippingZone } from './domain';

export type FulfilmentType = 'FBF' | 'SELF_SHIP' | 'HYBRID';
export type PaymentMode = 'PREPAID' | 'COD';

// The guarded order lifecycle (BUILD-PLAN S9). Illegal transitions are never offered.
export type OrderState =
  | 'PENDING' | 'CONFIRMED' | 'PACKED' | 'READY_TO_SHIP' | 'HANDED_OVER' | 'HUB_SCAN'
  | 'SHIPPED' | 'OUT_FOR_DELIVERY' | 'DELIVERY_ATTEMPTED' | 'REATTEMPT_SCHEDULED' | 'DELIVERED'
  | 'CANCELLED_PRE_SHIP' | 'CANCELLED_POST_SHIP' | 'LOST_IN_TRANSIT'
  | 'RTO_INITIATED' | 'RTO_IN_TRANSIT' | 'RTO_RECEIVED'
  | 'RETURN_REQUESTED' | 'RETURN_APPROVED' | 'RETURN_IN_TRANSIT' | 'RETURN_RECEIVED'
  | 'REFUNDED' | 'REPLACED';

export type Order = {
  orderId: string;
  sellerId: string;
  sku: string;
  title: string;
  category: string;
  qty: number;
  sellingPricePaise: Money;
  state: OrderState;
  fulfilmentType: FulfilmentType;
  paymentMode: PaymentMode;
  buyerMasked: string; // "Rahul S."
  pincode: string;
  zone: ShippingZone;
  weightGrams: number;
  placedAt: string; // IST
  dispatchByAt: string; // cutoff
  awb?: string;
  payoutEligible: boolean;
  reliableAtpAtConfirm?: number; // ATP the engine saw at confirm; feeds IPOR preventability (cannot reconstruct retroactively)
  flyer?: Flyer;
  courierId?: string; // SCALE-assigned courier (set at dispatch)
  routingDecisionId?: string; // the governed routing Decision that assigned it
};

// Serialized flyer printed at pack, binding order <-> package <-> pickup <-> return.
// Carries the MEASURED L/B/H + weight from the pack station (not catalog) - pre-empts weight disputes.
export type Flyer = {
  serial: string;
  measuredWeightGrams: number;
  lxbxh: string;
  hubWeightGrams?: number; // courier hub scan
  weightDisputeFlagged?: boolean;
};
