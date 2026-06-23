import type { Money } from './money';

export type ClaimType = 'damaged' | 'short' | 'lost_in_transit' | 'non_order';
export type ClaimStatus = 'under_review' | 'accepted' | 'rejected';
export type Claim = {
  claimId: string;
  sellerId: string;
  orderId: string;
  sku: string;
  type: ClaimType;
  amountPaise: Money;
  status: ClaimStatus;
  hasPackingVideo: boolean;
  filedAt: string;
  reason?: string;
};

export type ReturnStage =
  | 'requested' | 'approved' | 'in_transit' | 'received' | 'refunded' | 'replaced' | 'rejected';
export type ReturnQc = 'resalable' | 'damaged' | 'wrong_item' | 'empty_box' | 'pending';
export type RobdResult = 'clean' | 'mismatch' | 'fraud' | 'pending'; // Return Open Box Delivery verdict
export type SellerReturn = {
  returnId: string;
  sellerId: string;
  orderId: string;
  sku: string;
  stage: ReturnStage;
  qc: ReturnQc;
  reason: string;
  amountPaise: Money;
  at: string;
  robd: RobdResult;
};

export type SettlementStatus = 'pending' | 'processed' | 'paid' | 'on_hold';
export type Settlement = {
  cycleId: string;
  sellerId: string;
  status: SettlementStatus;
  grossPaise: Money;
  feesPaise: Money;
  netPaise: Money;
  orderCount: number;
  utr?: string;
  periodStart: string;
  periodEnd: string;
  holdReason?: string;
};

export type NotificationChannel = 'email' | 'sms' | 'whatsapp' | 'push';
export type Notification = {
  id: string;
  sellerId: string;
  channel: NotificationChannel;
  title: string;
  body: string;
  at: string;
  status: 'sent' | 'delivered' | 'failed';
};
