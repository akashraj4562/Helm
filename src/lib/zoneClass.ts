import type { AddressType, ZoneClass } from '../types';

// Derived, not stored (REVIEW-SCALE I / Tech-Lead P0-2). zoneClass is computed from the dest pincode
// so it can never drift from the order. Metro = the six big-metro pincode prefixes; the rest split
// deterministically into tier2-direct / tier2-relay / tier3.
const METRO_PREFIXES = new Set(['11', '40', '56', '60', '70', '50']); // Delhi, Mumbai, Bengaluru, Chennai, Kolkata, Hyderabad

export function zoneClassFor(pincode: string): ZoneClass {
  if (METRO_PREFIXES.has(pincode.slice(0, 2))) return 'metro';
  const h = [...pincode].reduce((a, c) => a + c.charCodeAt(0), 0);
  const m = h % 3;
  return m === 0 ? 'tier2_direct' : m === 1 ? 'tier2_relay' : 'tier3';
}

export function addressTypeFor(pincode: string): AddressType {
  const h = [...pincode].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return (['residential', 'office', 'gated', 'remote'] as AddressType[])[h % 4]!;
}

export function zoneClassLabel(z: ZoneClass): string {
  return z === 'metro' ? 'Metro' : z === 'tier2_direct' ? 'Tier-2 direct' : z === 'tier2_relay' ? 'Tier-2 relay' : 'Tier-3';
}
