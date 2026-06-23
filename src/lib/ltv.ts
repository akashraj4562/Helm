import type { Money } from '../types';

// Illustrative LTV constants for the cancellation true-cost (BUILD-PLAN-V2 S4). Not ML-derived.
export type BuyerType = 'first_time' | 'repeat';
export const LTV: Record<BuyerType, Money> = { first_time: 180000, repeat: 640000 }; // Rs 1,800 / Rs 6,400
export const PCHURN: Record<BuyerType, number> = { first_time: 0.34, repeat: 0.08 };
export const CS_HANDLING_PAISE: Money = 6000; // Rs 60
export const APOLOGY_PAISE: Money = 10000; // Rs 100
