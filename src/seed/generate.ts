import type {
  AgentId, Claim, Decision, DecisionOption, Evidence, GuardrailFlag, LedgerEntry, Money,
  AtpSource, Notification, Order, OrderState, SellerReturn, Seller, Settlement, Sku, SenseEvent, ShippingZone, Tenant,
} from '../types';
import { CATEGORIES } from './../lib/rateCard';
import { computeLandedMargin, marketplaceFeesPaise, marketplaceNetPaise } from '../lib/landedMargin';
import { reliableAtpForSku } from '../lib/reliableAtp';
import { initialStatus, routeTier } from '../lib/routeDecision';
import { precisionPct } from '../lib/ledger';
import { DEMO_NOW, daysBefore, minutesBefore, mulberry32, pad, pick, randInt } from '../lib/util';

export type World = {
  tenants: Tenant[];
  sellers: Seller[];
  skus: Sku[];
  orders: Order[];
  returns: SellerReturn[];
  claims: Claim[];
  settlements: Settlement[];
  notifications: Notification[];
  events: SenseEvent[];
  decisions: Decision[];
  ledger: LedgerEntry[];
};

const TITLES: Record<string, string[]> = {
  electronics: ['Wireless Earbuds Pro', '65W GaN Charger', 'Smart LED Bulb', '1080p Webcam', 'Bluetooth Speaker'],
  fashion: ['Cotton Kurta Set', 'Slim-Fit Jeans', 'Floral Maxi Dress', 'Linen Casual Shirt', 'Embroidered Saree'],
  beauty: ['Vitamin C Serum', 'Matte Lipstick', 'Argan Hair Oil', 'Sunscreen SPF50', 'Charcoal Face Wash'],
  home: ['Non-stick Tawa', 'Steel Lunchbox', 'Cotton Bedsheet Set', 'Ceramic Dinner Set', 'Storage Organizer'],
  sports: ['Yoga Mat 6mm', 'Adjustable Dumbbell', 'Running Shoes', 'Skipping Rope', 'Protein Shaker'],
  toys: ['Building Blocks 100pc', 'Remote Control Car', 'Soft Teddy 40cm', 'Puzzle Play Mat', 'Activity Kit'],
  books: ['Hindi Novel Set', 'Kids Story Pack', 'Competitive Exam Guide', 'Sketchbook A4', 'Notebook Pack'],
  grocery: ['Cold-Pressed Oil 1L', 'Masala Combo Box', 'Premium Dry Fruits', 'Filter Coffee 500g', 'Forest Honey 500g'],
};
const PRICE: Record<string, [number, number]> = {
  electronics: [80000, 2500000], fashion: [40000, 250000], beauty: [25000, 120000], home: [30000, 180000],
  sports: [35000, 200000], toys: [30000, 150000], books: [10000, 60000], grocery: [20000, 90000],
};
const WEIGHT: Record<string, [number, number]> = {
  electronics: [300, 2000], fashion: [200, 800], beauty: [100, 500], home: [400, 3000],
  sports: [300, 2500], toys: [200, 1500], books: [200, 1200], grocery: [300, 2000],
};
const RET: Record<string, [number, number]> = {
  electronics: [3, 8], fashion: [18, 35], beauty: [8, 18], home: [6, 14],
  sports: [7, 15], toys: [6, 13], books: [4, 10], grocery: [5, 12],
};
const BUYERS = ['Rahul S.', 'Priya M.', 'Aisha K.', 'Vikram R.', 'Neha T.', 'Arjun P.', 'Sneha D.', 'Karan V.', 'Divya N.', 'Rohit G.'];
const PINS: { pin: string; zone: ShippingZone }[] = [
  { pin: '560001', zone: 'LOCAL' }, { pin: '110024', zone: 'NATIONAL' }, { pin: '400053', zone: 'ZONAL' },
  { pin: '600028', zone: 'NATIONAL' }, { pin: '500032', zone: 'ZONAL' }, { pin: '700019', zone: 'NATIONAL' },
  { pin: '395007', zone: 'ZONAL' }, { pin: '380015', zone: 'ZONAL' },
];

export function generateWorld(seed = 7): World {
  const rng = mulberry32(seed);
  const catIds = CATEGORIES.map((c) => c.id);

  const tenants: Tenant[] = [
    { id: 'helm', name: 'Helm Marketplace', whiteLabel: false, commissionModel: 'standard' },
    { id: 'quickbazaar', name: 'QuickBazaar (MaaS)', whiteLabel: true, commissionModel: 'zero_commission' },
  ];
  const sellers: Seller[] = [
    { sellerId: 's1', name: 'Kanha Lifestyle', legalName: 'Kanha Lifestyle Pvt Ltd', gstin: '29ABCDE1234F1Z5', tier: 'Gold', health: 'healthy', healthScore: 92, city: 'Bengaluru', state: 'Karnataka', status: 'active', payoutOnHold: false, sellerType: '3P', tenantId: 'helm' },
    { sellerId: 's2', name: 'Surat Silk Co', legalName: 'Surat Silk Company', gstin: '24PQRST5678G1Z2', tier: 'Silver', health: 'at_risk', healthScore: 71, city: 'Surat', state: 'Gujarat', status: 'at_risk', payoutOnHold: false, sellerType: '3P', tenantId: 'helm' },
    { sellerId: 's3', name: 'Volt Electronics', legalName: 'Volt Electronics LLP', gstin: '07LMNOP9012H1Z9', tier: 'Bronze', health: 'at_risk', healthScore: 63, city: 'New Delhi', state: 'Delhi', status: 'active', payoutOnHold: true, sellerType: '3P', tenantId: 'helm' },
    { sellerId: 's4', name: 'Adarsh Home (1P)', legalName: 'Aarsh Home Pvt Ltd', gstin: '27WXYZA3456K1Z1', tier: 'Gold', health: 'healthy', healthScore: 90, city: 'Mumbai', state: 'Maharashtra', status: 'active', payoutOnHold: false, sellerType: '1P', tenantId: 'quickbazaar' },
  ];

  // --- SKUs ---
  const skus: Sku[] = [];
  let skuN = 0;
  for (const seller of sellers) {
    for (let i = 0; i < 12; i++) {
      const category = pick(rng, catIds);
      const [plo, phi] = PRICE[category]!;
      const price = Math.round((plo + rng() * (phi - plo)) / 100) * 100;
      const [wlo, whi] = WEIGHT[category]!;
      const [rlo, rhi] = RET[category]!;
      skuN++;
      const status = i === 3 ? 'qc_pending' : i === 7 ? 'blocked' : i === 9 ? 'inactive' : 'active';
      const stock = randInt(rng, 0, 400);
      const reserved = randInt(rng, 0, 18);
      // ~1 in 4 SKUs carries visible phantom (a stale/3PL source + returns-pre-QC + damaged).
      const sources: AtpSource[] = i % 4 === 1
        ? [
            { source: 'own_wh', rawAtp: Math.round(stock * 0.6), qcHold: randInt(rng, 2, 10), damagedBlocked: randInt(rng, 0, 4), reserved, scarcityReserve: 0 },
            { source: pick(rng, ['channel_stale', 'threepl_b']), rawAtp: Math.round(stock * 0.4), qcHold: randInt(rng, 4, 14), damagedBlocked: randInt(rng, 2, 8), reserved: 0, scarcityReserve: 0 },
          ]
        : [{ source: pick(rng, ['own_wh', 'fbf']), rawAtp: stock, qcHold: randInt(rng, 0, 4), damagedBlocked: 0, reserved, scarcityReserve: rng() > 0.5 ? 1 : 0 }];
      skus.push({
        sku: pad('SKU', skuN), sellerId: seller.sellerId,
        title: pick(rng, TITLES[category]!), category,
        mrpPaise: Math.round(price * 1.25), pricePaise: price, floorPaise: Math.round(price * 0.88),
        stock, reserved,
        qualityScore: status === 'blocked' ? randInt(rng, 35, 55) : randInt(rng, 62, 98),
        status, buyBoxWon: rng() > 0.3, weightGrams: randInt(rng, wlo, whi),
        zone: pick(rng, ['LOCAL', 'ZONAL', 'NATIONAL'] as ShippingZone[]),
        returnPropensity: randInt(rng, rlo, rhi) / 100,
        sources,
        // SCALE SKU-sensitivity (deterministic from category/index - no rng, so the seed is unshifted).
        sensitivity: category === 'electronics' ? 'high_value' : (category === 'home' || category === 'toys') && i % 3 === 0 ? 'fragile' : 'standard',
      });
    }
  }
  const skusOf = (sid: string) => skus.filter((s) => s.sellerId === sid);

  // --- Orders ---
  const STATES: { s: OrderState; w: number }[] = [
    { s: 'DELIVERED', w: 44 }, { s: 'OUT_FOR_DELIVERY', w: 6 }, { s: 'SHIPPED', w: 8 },
    { s: 'HANDED_OVER', w: 4 }, { s: 'PACKED', w: 5 }, { s: 'CONFIRMED', w: 7 }, { s: 'PENDING', w: 5 },
    { s: 'DELIVERY_ATTEMPTED', w: 4 }, { s: 'RTO_INITIATED', w: 3 }, { s: 'RETURN_REQUESTED', w: 4 },
    { s: 'RETURN_RECEIVED', w: 3 }, { s: 'CANCELLED_PRE_SHIP', w: 4 }, { s: 'REFUNDED', w: 3 },
  ];
  const stateBag: OrderState[] = STATES.flatMap((x) => Array<OrderState>(x.w).fill(x.s));
  const orders: Order[] = [];
  for (let i = 0; i < 150; i++) {
    const seller = pick(rng, sellers);
    const sku = pick(rng, skusOf(seller.sellerId));
    const state = pick(rng, stateBag);
    const place = randInt(rng, 0, 60 * 24 * 60); // minutes within 60 days
    const placedAt = minutesBefore(DEMO_NOW, place);
    const where = pick(rng, PINS);
    const shipped = !['PENDING', 'CONFIRMED', 'PACKED', 'READY_TO_SHIP', 'CANCELLED_PRE_SHIP'].includes(state);
    const measuredW = sku.weightGrams + randInt(rng, -20, 20);
    const hubW = measuredW + (rng() > 0.82 ? randInt(rng, 60, 220) : randInt(rng, -15, 15));
    const lxbxh = `${randInt(rng, 12, 40)}x${randInt(rng, 8, 28)}x${randInt(rng, 3, 14)} cm`;
    const flyer = shipped
      ? { serial: `FLY-${randInt(rng, 100000, 999999)}`, measuredWeightGrams: measuredW, lxbxh, hubWeightGrams: hubW, weightDisputeFlagged: Math.abs(hubW - measuredW) > 50 }
      : ['PACKED', 'READY_TO_SHIP'].includes(state)
        ? { serial: `FLY-${randInt(rng, 100000, 999999)}`, measuredWeightGrams: measuredW, lxbxh }
        : undefined;
    orders.push({
      orderId: pad('OD', i + 1), sellerId: seller.sellerId, sku: sku.sku, title: sku.title,
      category: sku.category, qty: randInt(rng, 1, 3), sellingPricePaise: sku.pricePaise, state,
      fulfilmentType: pick(rng, ['FBF', 'SELF_SHIP', 'HYBRID']),
      paymentMode: rng() > 0.45 ? 'PREPAID' : 'COD',
      buyerMasked: pick(rng, BUYERS), pincode: where.pin, zone: where.zone, weightGrams: sku.weightGrams,
      placedAt, dispatchByAt: minutesBefore(placedAt, -randInt(rng, 18, 36) * 60),
      awb: shipped ? `AWB${randInt(rng, 100000, 999999)}` : undefined,
      payoutEligible: state === 'DELIVERED',
      reliableAtpAtConfirm: reliableAtpForSku(sku).reliable,
      flyer,
    });
  }

  // --- Returns + Claims from the relevant orders ---
  const returns: SellerReturn[] = [];
  const claims: Claim[] = [];
  orders.filter((o) => o.state.startsWith('RETURN') || o.state === 'REFUNDED').forEach((o, i) => {
    const qc = pick(rng, ['resalable', 'damaged', 'wrong_item', 'empty_box'] as const);
    returns.push({
      returnId: pad('RT', i + 1), sellerId: o.sellerId, orderId: o.orderId, sku: o.sku,
      stage: o.state === 'REFUNDED' ? 'refunded' : 'received', qc,
      reason: pick(rng, ['Size issue', 'Damaged in transit', 'Not as described', 'Changed mind']),
      amountPaise: o.sellingPricePaise * o.qty, at: minutesBefore(DEMO_NOW, randInt(rng, 60, 20000)),
      robd: qc === 'empty_box' ? 'fraud' : qc === 'wrong_item' ? 'mismatch' : 'clean',
    });
    if (qc === 'damaged' && i % 2 === 0) {
      claims.push({
        claimId: pad('CLM', claims.length + 1), sellerId: o.sellerId, orderId: o.orderId, sku: o.sku,
        type: 'damaged', amountPaise: o.sellingPricePaise * o.qty,
        status: pick(rng, ['under_review', 'accepted', 'rejected'] as const),
        hasPackingVideo: rng() > 0.4, filedAt: minutesBefore(DEMO_NOW, randInt(rng, 120, 15000)),
      });
    }
  });
  // guarantee s3 has an open claim
  claims.push({
    claimId: pad('CLM', claims.length + 1), sellerId: 's3', orderId: 'OD-014', sku: skusOf('s3')[0]!.sku,
    type: 'damaged', amountPaise: 320000, status: 'under_review', hasPackingVideo: true,
    filedAt: minutesBefore(DEMO_NOW, 600),
  });

  // --- Settlements (derived from the SAME engine; gross - fees = net to the paisa) ---
  const settlements: Settlement[] = [];
  for (const seller of sellers) {
    const delivered = orders.filter((o) => o.sellerId === seller.sellerId && o.state === 'DELIVERED');
    const cycles = [
      { id: 'C-MAY-2', status: 'paid' as const, start: 16, end: 31 },
      { id: 'C-JUN-1', status: seller.payoutOnHold ? ('on_hold' as const) : ('processed' as const), start: 1, end: 15 },
    ];
    cycles.forEach((cy, idx) => {
      const slice = delivered.filter((_, i) => i % 2 === idx);
      let gross = 0, fees = 0, net = 0;
      slice.forEach((o) => {
        const m = computeLandedMargin({ category: o.category, sellingPricePaise: o.sellingPricePaise, qty: o.qty, weightGrams: o.weightGrams, zone: o.zone, returnPropensity: 0.1 });
        gross += m.revenuePaise; fees += marketplaceFeesPaise(m); net += marketplaceNetPaise(m);
      });
      settlements.push({
        cycleId: `${seller.sellerId}-${cy.id}`, sellerId: seller.sellerId, status: cy.status,
        grossPaise: gross, feesPaise: fees, netPaise: net, orderCount: slice.length,
        utr: cy.status === 'paid' ? `UTR${randInt(rng, 10000000, 99999999)}` : undefined,
        periodStart: daysBefore(DEMO_NOW, cy.end), periodEnd: daysBefore(DEMO_NOW, cy.start),
        holdReason: cy.status === 'on_hold' ? 'Account health below threshold - payout held pending review' : undefined,
      });
    });
  }

  // --- Notifications ---
  const notifications: Notification[] = Array.from({ length: 10 }).map((_, i) => ({
    id: pad('NTF', i + 1), sellerId: pick(rng, sellers).sellerId,
    channel: pick(rng, ['email', 'sms', 'whatsapp', 'push'] as const),
    title: pick(rng, ['Settlement processed', 'New order received', 'Claim status update', 'Cutoff reminder', 'Account health alert']),
    body: 'Tap to view details in Helm.', at: minutesBefore(DEMO_NOW, randInt(rng, 5, 4000)),
    status: pick(rng, ['sent', 'delivered', 'delivered', 'failed'] as const),
  }));

  // --- Decisions ---
  const decisions: Decision[] = [];
  const ledger: LedgerEntry[] = [];

  // s1 hero set: 6 need-you (REVIEW/ESCALATE) + 2 rich one-tap (Buy-Box 91%, cutoff 93%).
  const heroes = heroDecisions(skusOf('s1'), orders.filter((o) => o.sellerId === 's1'));
  decisions.push(...heroes);

  // Bulk "overnight" so Today reconciles to 312: 287 auto + (17 bulk + 2 hero) one-tap + 6 need-you.
  decisions.push(...bulkToday(rng, 's1', skusOf('s1'), 287, 17));
  decisions.push(...reviewExtras(skusOf('s2'), 2)); // s2 has 2 need-you
  decisions.push(...bulkToday(rng, 's2', skusOf('s2'), 128, 10)); // 128+10+2 = 140
  decisions.push(...reviewExtras(skusOf('s3'), 4)); // s3 has 4 need-you (it is at-risk)
  decisions.push(...bulkToday(rng, 's3', skusOf('s3'), 80, 6)); // 80+6+4 = 90
  decisions.push(...reviewExtras(skusOf('s4'), 2)); // s4 (1P / MaaS tenant)
  decisions.push(...bulkToday(rng, 's4', skusOf('s4'), 40, 4));

  // Historical closed decisions -> ledger (predicted vs actual with a noise model).
  const NOISE: Partial<Record<AgentId, number>> = { pricing: 0.12, returns: 0.2, logistics: 0.08 };
  for (let i = 0; i < 38; i++) {
    const sku = pick(rng, skusOf('s1'));
    const agentId = pick(rng, ['pricing', 'returns', 'logistics', 'inventory', 'growth'] as AgentId[]);
    const predicted: Money = randInt(rng, 6000, 24000) * 100; // ₹6k-₹24k recovered/protected
    const sigma = NOISE[agentId] ?? 0.1;
    const actual = Math.round(predicted * (1 + (rng() * 2 - 1) * sigma));
    const closedAt = daysBefore(DEMO_NOW, randInt(rng, 2, 30));
    const d = mkDecision(rng, {
      sellerId: 's1', agentId, sku, title: `${capitalize(agentId)} action on ${sku.title}`,
      rationale: 'Closed decision; outcome recorded in the ledger.', confidence: 0.9 + rng() * 0.08,
      deltaPaise: predicted, status: 'APPROVED', createdAt: closedAt, evidence: [], guardrails: [],
    });
    const entry: LedgerEntry = {
      ledgerEntryId: pad('LG', i + 1), decisionId: d.decisionId, agentId, sellerId: 's1',
      metric: agentId === 'pricing' ? 'GMV uplift' : agentId === 'returns' ? 'Recovered claim' : 'Cost protected',
      predictedPaise: predicted, actualPaise: actual, precisionPct: precisionPct(predicted, actual), closedAt,
    };
    d.ledgerEntryId = entry.ledgerEntryId;
    d.resolvedAt = closedAt; d.resolvedBy = 'Meera (Operator)';
    decisions.push(d); ledger.push(entry);
  }

  // --- s5: a D2C-merchant (enablement-layer scope). Built in an ISOLATED block with its own rng and
  // appended AFTER every existing loop, so s1-s4's seeded world - and the sacred 312 - are byte-for-byte
  // unchanged. s5 gets its own self-consistent Today partition (30 auto + 3 one-tap + 2 need-you),
  // orders, and settlements, validated like every seller. This is what makes the MHI label real.
  const rng5 = mulberry32(5);
  const s5: Seller = { sellerId: 's5', name: 'Bloom Direct (D2C)', legalName: 'Bloom Direct Commerce Pvt Ltd', gstin: '27BLOOM5678D1Z7', tier: 'Silver', health: 'healthy', healthScore: 83, city: 'Pune', state: 'Maharashtra', status: 'active', payoutOnHold: false, sellerType: 'D2C', tenantId: 'helm' };
  const s5skus: Sku[] = [];
  for (let i = 0; i < 10; i++) {
    const category = pick(rng5, catIds);
    const [plo, phi] = PRICE[category]!;
    const price = Math.round((plo + rng5() * (phi - plo)) / 100) * 100;
    const [wlo, whi] = WEIGHT[category]!;
    const [rlo, rhi] = RET[category]!;
    skuN++;
    const status: Sku['status'] = i === 5 ? 'qc_pending' : 'active';
    const stock = randInt(rng5, 10, 300);
    const reserved = randInt(rng5, 0, 12);
    const sources: AtpSource[] = i % 4 === 1
      ? [
          { source: 'own_wh', rawAtp: Math.round(stock * 0.6), qcHold: randInt(rng5, 2, 10), damagedBlocked: randInt(rng5, 0, 4), reserved, scarcityReserve: 0 },
          { source: 'channel_stale', rawAtp: Math.round(stock * 0.4), qcHold: randInt(rng5, 4, 14), damagedBlocked: randInt(rng5, 2, 8), reserved: 0, scarcityReserve: 0 },
        ]
      : [{ source: 'own_wh', rawAtp: stock, qcHold: randInt(rng5, 0, 4), damagedBlocked: 0, reserved, scarcityReserve: rng5() > 0.5 ? 1 : 0 }];
    s5skus.push({
      sku: pad('SKU', skuN), sellerId: 's5', title: pick(rng5, TITLES[category]!), category,
      mrpPaise: Math.round(price * 1.25), pricePaise: price, floorPaise: Math.round(price * 0.88),
      stock, reserved, qualityScore: randInt(rng5, 64, 96), status, buyBoxWon: rng5() > 0.3,
      weightGrams: randInt(rng5, wlo, whi), zone: pick(rng5, ['LOCAL', 'ZONAL', 'NATIONAL'] as ShippingZone[]),
      returnPropensity: randInt(rng5, rlo, rhi) / 100, sources,
      sensitivity: category === 'electronics' ? 'high_value' : (category === 'home' || category === 'toys' || category === 'beauty') && i % 3 === 0 ? 'fragile' : 'standard',
    });
  }
  skus.push(...s5skus);
  const s5active = s5skus.filter((s) => s.status === 'active');
  for (let i = 0; i < 14; i++) {
    const sku = pick(rng5, s5active);
    const state = pick(rng5, stateBag);
    const placedAt = minutesBefore(DEMO_NOW, randInt(rng5, 0, 60 * 24 * 60));
    const where = pick(rng5, PINS);
    const shipped = !['PENDING', 'CONFIRMED', 'PACKED', 'READY_TO_SHIP', 'CANCELLED_PRE_SHIP'].includes(state);
    const measuredW = sku.weightGrams + randInt(rng5, -20, 20);
    const hubW = measuredW + (rng5() > 0.82 ? randInt(rng5, 60, 220) : randInt(rng5, -15, 15));
    const lxbxh = `${randInt(rng5, 12, 40)}x${randInt(rng5, 8, 28)}x${randInt(rng5, 3, 14)} cm`;
    const flyer = shipped
      ? { serial: `FLY-${randInt(rng5, 100000, 999999)}`, measuredWeightGrams: measuredW, lxbxh, hubWeightGrams: hubW, weightDisputeFlagged: Math.abs(hubW - measuredW) > 50 }
      : ['PACKED', 'READY_TO_SHIP'].includes(state) ? { serial: `FLY-${randInt(rng5, 100000, 999999)}`, measuredWeightGrams: measuredW, lxbxh } : undefined;
    orders.push({
      orderId: pad('OD', 150 + i + 1), sellerId: 's5', sku: sku.sku, title: sku.title, category: sku.category,
      qty: randInt(rng5, 1, 3), sellingPricePaise: sku.pricePaise, state, fulfilmentType: pick(rng5, ['SELF_SHIP', 'HYBRID']),
      paymentMode: rng5() > 0.45 ? 'PREPAID' : 'COD', buyerMasked: pick(rng5, BUYERS), pincode: where.pin, zone: where.zone,
      weightGrams: sku.weightGrams, placedAt, dispatchByAt: minutesBefore(placedAt, -randInt(rng5, 18, 36) * 60),
      awb: shipped ? `AWB${randInt(rng5, 100000, 999999)}` : undefined, payoutEligible: state === 'DELIVERED',
      reliableAtpAtConfirm: reliableAtpForSku(sku).reliable, flyer,
    });
  }
  const s5delivered = orders.filter((o) => o.sellerId === 's5' && o.state === 'DELIVERED');
  [{ id: 'C-MAY-2', status: 'paid' as const, start: 16, end: 31 }, { id: 'C-JUN-1', status: 'processed' as const, start: 1, end: 15 }].forEach((cy, idx) => {
    const slice = s5delivered.filter((_, i) => i % 2 === idx);
    let gross = 0, fees = 0, net = 0;
    slice.forEach((o) => { const m = computeLandedMargin({ category: o.category, sellingPricePaise: o.sellingPricePaise, qty: o.qty, weightGrams: o.weightGrams, zone: o.zone, returnPropensity: 0.1 }); gross += m.revenuePaise; fees += marketplaceFeesPaise(m); net += marketplaceNetPaise(m); });
    settlements.push({ cycleId: `s5-${cy.id}`, sellerId: 's5', status: cy.status, grossPaise: gross, feesPaise: fees, netPaise: net, orderCount: slice.length, utr: cy.status === 'paid' ? `UTR${randInt(rng5, 10000000, 99999999)}` : undefined, periodStart: daysBefore(DEMO_NOW, cy.end), periodEnd: daysBefore(DEMO_NOW, cy.start) });
  });
  decisions.push(...bulkToday(rng5, 's5', s5skus, 30, 3));
  decisions.push(...reviewExtras(s5skus, 2));
  sellers.push(s5);

  // --- A few representative Sense events for the Architecture / Terminal feed ---
  const events: SenseEvent[] = decisions
    .filter((d) => d.sellerId === 's1')
    .slice(0, 14)
    .map((d, i) => ({ id: pad('EV', i + 1), sellerId: 's1', kind: d.agentId, summary: d.title, at: d.createdAt }));

  return { tenants, sellers, skus, orders, returns, claims, settlements, notifications, events, decisions, ledger };
}

// ---------- decision builders ----------

type Mk = {
  sellerId: string; agentId: AgentId; sku?: Sku; orderId?: string;
  title: string; rationale: string; confidence: number; deltaPaise: Money;
  evidence: Evidence[]; guardrails: GuardrailFlag[];
  reversible?: boolean; lowValue?: boolean; status?: Decision['status'];
  createdAt?: string; options?: DecisionOption[]; clusterId?: string; writeBackTarget?: string;
};

let DEC_N = 0;
function mkDecision(rng: () => number, m: Mk): Decision {
  DEC_N++;
  const reversible = m.reversible ?? true;
  const lowValue = m.lowValue ?? Math.abs(m.deltaPaise) < 200000;
  const lm = m.sku
    ? computeLandedMargin({ category: m.sku.category, sellingPricePaise: m.sku.pricePaise, qty: 1, weightGrams: m.sku.weightGrams, zone: m.sku.zone, returnPropensity: m.sku.returnPropensity })
    : computeLandedMargin({ category: 'home', sellingPricePaise: 50000, qty: 1, weightGrams: 500, zone: 'ZONAL', returnPropensity: 0.1 });
  const recId = 'opt-a';
  const options: DecisionOption[] = m.options ?? [
    { optionId: recId, label: m.title, confidence: m.confidence, landedMargin: lm, deltaPaise: m.deltaPaise, reversible, lowValue, recommended: true },
  ];
  const rec = options.find((o) => o.recommended) ?? options[0]!;
  const tier = m.status === 'APPROVED' ? 'REVIEW' : routeTier(rec, m.guardrails);
  const status = m.status ?? initialStatus(tier);
  const agentDomain: Record<AgentId, string> = {
    listing: 'Catalog', pricing: 'Pricing', inventory: 'Inventory', fulfilment: 'Fulfilment',
    returns: 'Returns & Claims', finance: 'Finance', logistics: 'Logistics / NDR-RTO', growth: 'Growth / Ads',
    health: 'Account Health', compliance: 'Compliance', voc: 'Voice-of-Customer',
  };
  void rng;
  return {
    decisionId: pad('DC', DEC_N), sellerId: m.sellerId, agentId: m.agentId, domainLabel: agentDomain[m.agentId],
    title: m.title, rationale: m.rationale, triggeredBy: pad('EV', DEC_N), createdAt: m.createdAt ?? minutesBefore(DEMO_NOW, randInt(mulberry32(DEC_N), 5, 600)),
    options, recommendedOptionId: rec.optionId, confidence: rec.confidence, deltaPaise: rec.deltaPaise,
    evidence: m.evidence, policyRefs: m.guardrails.length ? ['POL-CAP-01'] : [], guardrails: m.guardrails,
    reversibility: rec.reversible === false ? 'one_way' : 'reversible',
    routingTier: tier, status, writeBackTarget: m.writeBackTarget ?? agentDomain[m.agentId],
    writeBackStatus: status === 'AUTO_EXECUTED' || status === 'APPROVED' ? 'written' : 'pending',
    clusterId: m.clusterId, sku: m.sku?.sku, orderId: m.orderId,
  };
}

function ev(label: string, value: string, basis: 'measured' | 'projected' | 'derived', confidence?: number): Evidence {
  return { label, value, provenance: { basis, confidence, source: basis, asOf: DEMO_NOW } };
}

function pricingOptions(sku: Sku, prices: { label: string; price: Money; conf: number; rec?: boolean }[]): DecisionOption[] {
  const base = computeLandedMargin({ category: sku.category, sellingPricePaise: sku.pricePaise, qty: 1, weightGrams: sku.weightGrams, zone: sku.zone, returnPropensity: sku.returnPropensity });
  return prices.map((p, i) => {
    const lm = computeLandedMargin({ category: sku.category, sellingPricePaise: p.price, qty: 1, weightGrams: sku.weightGrams, zone: sku.zone, returnPropensity: sku.returnPropensity });
    return { optionId: `opt-${'abc'[i]}`, label: p.label, confidence: p.conf, landedMargin: lm, deltaPaise: lm.netPaise - base.netPaise, reversible: true, lowValue: true, recommended: p.rec };
  });
}

function heroDecisions(s1skus: Sku[], s1orders: Order[]): Decision[] {
  const rng = mulberry32(99);
  const active = s1skus.filter((s) => s.status === 'active');
  const skuP = active[0]!, skuRet = active[1]!, skuInv = active[2]!, skuLst = s1skus.find((s) => s.status === 'blocked') ?? active[3]!;
  const overnight = (h: number) => minutesBefore(DEMO_NOW, h * 60 + randInt(rng, 0, 50));

  const out: Decision[] = [];
  // 1. Buy-Box repricing (hero flow 1)
  out.push(mkDecision(rng, {
    sellerId: 's1', agentId: 'pricing', sku: skuP, writeBackTarget: 'Pricing',
    title: `Recover Buy-Box on ${skuP.title} at ${'₹' + (skuP.floorPaise / 100 + 100).toFixed(0)}`,
    rationale: 'Buy-Box lost 6h ago to a competitor. A price within band and above floor recovers it with positive landed margin.',
    confidence: 0.91, deltaPaise: 210000, createdAt: overnight(6),
    options: pricingOptions(skuP, [
      { label: `Reprice to ${'₹' + ((skuP.floorPaise + 10000) / 100).toFixed(0)} (recover Buy-Box)`, price: skuP.floorPaise + 10000, conf: 0.91, rec: true },
      { label: `Hold at ${'₹' + (skuP.pricePaise / 100).toFixed(0)}`, price: skuP.pricePaise, conf: 0.62 },
      { label: `Match floor ${'₹' + (skuP.floorPaise / 100).toFixed(0)}`, price: skuP.floorPaise, conf: 0.74 },
    ]),
    evidence: [ev('Competitor price', '₹1,499 (Buy-Box winner)', 'measured'), ev('Buy-Box lost', '6h ago', 'measured'), ev('Demand elasticity', '+18% units at -2.7%', 'projected', 0.83), ev('Floor', '₹1,399 (above)', 'measured')],
    guardrails: [],
  }));
  // 2. SPF claim, high value -> review (hero flow 3)
  out.push(mkDecision(rng, {
    sellerId: 's1', agentId: 'returns', sku: skuRet, orderId: s1orders[0]?.orderId, writeBackTarget: 'Claims',
    title: `File SPF claim on damaged return - ${'₹3,200'}`, rationale: 'Damaged-in-transit return with complete evidence and packing video. Above the auto-file cap, so it needs your nod.',
    confidence: 0.84, deltaPaise: 320000, lowValue: false, createdAt: overnight(4),
    evidence: [ev('Packing video', 'present (VMS)', 'measured'), ev('Damage photos', '4 attached', 'measured'), ev('Claim window', '5 of 10 days left', 'measured'), ev('Reimbursement', '₹3,200', 'projected', 0.84)],
    guardrails: ['above_cap'],
  }));
  // 3. Large reorder -> review (hero flow 5)
  out.push(mkDecision(rng, {
    sellerId: 's1', agentId: 'inventory', sku: skuInv, writeBackTarget: 'Inventory / FBF inbound',
    title: `Reorder 600 units of ${skuInv.title} (above cap)`, rationale: 'Fast-mover at 11 days cover. Reorder quantity exceeds the auto-restock cap, so it routes to you.',
    confidence: 0.88, deltaPaise: 0, lowValue: false, createdAt: overnight(7),
    evidence: [ev('Days of cover', '11 days', 'measured'), ev('Forecast (next 30d)', '540 units', 'projected', 0.88), ev('Reorder cap', '200 units (exceeded)', 'measured')],
    guardrails: ['above_cap'],
  }));
  // 4. Blocked listing reactivation -> policy judgment (hero flow 4 family)
  out.push(mkDecision(rng, {
    sellerId: 's1', agentId: 'listing', sku: skuLst, writeBackTarget: 'Catalog / Listings',
    title: `Reactivate blocked listing ${skuLst.title}`, rationale: 'Listing blocked for an image-spec violation. Self-heal can fix and resubmit, but reactivation needs a policy call.',
    confidence: 0.79, deltaPaise: 0, createdAt: overnight(8),
    evidence: [ev('Block reason', 'Image: white-bg fill < 85%', 'measured'), ev('Quality score', '48 / 100', 'measured'), ev('Auto-fix available', 'background + crop', 'derived')],
    guardrails: ['policy_violating'],
  }));
  // 5. Cutoff prioritisation (hero flow 2 family)
  out.push(mkDecision(rng, {
    sellerId: 's1', agentId: 'fulfilment', writeBackTarget: 'Orders / shipments',
    title: 'Prioritise 14 orders breaching cutoff in 90 min', rationale: '14 orders are at risk of missing the dispatch cutoff. Prioritising the pick queue clears them before breach.',
    confidence: 0.93, deltaPaise: 0, createdAt: overnight(2),
    evidence: [ev('At-risk orders', '14', 'measured'), ev('Cutoff', 'in 1h 30m', 'measured'), ev('Late-dispatch impact', '-0.4% if missed', 'projected', 0.9)],
    guardrails: [],
  }));
  // 6. Health breach pre-emption (hero flow 7)
  out.push(mkDecision(rng, {
    sellerId: 's1', agentId: 'health', writeBackTarget: 'Account Health',
    title: 'Late-dispatch will breach 4% in ~48h - apply corrective plan', rationale: 'Leading signals project a late-dispatch breach in about 48h. A corrective plan across fulfilment + inventory prevents it.',
    confidence: 0.8, deltaPaise: 0, createdAt: overnight(3),
    evidence: [ev('Late-dispatch (now)', '3.4%', 'measured'), ev('Threshold', '4.0%', 'measured'), ev('Projected breach', '~48h', 'projected', 0.8)],
    guardrails: ['person_impacting'],
  }));
  // 7. Finance short-pay dispute (review)
  out.push(mkDecision(rng, {
    sellerId: 's1', agentId: 'finance', sku: active[4] ?? skuP, writeBackTarget: 'Payouts / disputes',
    title: 'File weight-discrepancy dispute on settlement C-JUN-1 - ₹1,480 short', rationale: 'Courier-charged weight exceeds the scanned handover weight on 6 shipments. Evidence is complete; filing recovers the short-pay.',
    confidence: 0.86, deltaPaise: 148000, createdAt: overnight(5),
    evidence: [ev('Declared vs charged', '480g vs 740g', 'measured'), ev('Shipments affected', '6', 'measured'), ev('Recoverable', '₹1,480', 'projected', 0.86)],
    guardrails: [],
  }));
  // 8. Growth ad-budget shift (review)
  out.push(mkDecision(rng, {
    sellerId: 's1', agentId: 'growth', sku: active[5] ?? skuP, writeBackTarget: 'Ads',
    title: `Shift ₹2,500/day budget from Display to Sponsored on ${(active[5] ?? skuP).title}`, rationale: 'Sponsored is returning 3.1x ROAS vs Display at 0.9x. A budget shift improves attributed sales, but a budget move routes to review.',
    confidence: 0.82, deltaPaise: 250000, lowValue: false, createdAt: overnight(7),
    evidence: [ev('Sponsored ROAS', '3.1x', 'measured'), ev('Display ROAS', '0.9x', 'measured'), ev('Projected lift', '+₹2,500/wk attributed', 'projected', 0.82)],
    guardrails: [],
  }));
  return out;
}

const AUTO_TEMPLATES: { agent: AgentId; t: (s: Sku) => string }[] = [
  { agent: 'pricing', t: (s) => `Held Buy-Box on ${s.title} at ₹${(s.pricePaise / 100).toFixed(0)}` },
  { agent: 'listing', t: (s) => `Filled missing attribute on ${s.title}` },
  { agent: 'listing', t: (s) => `Standardised image to spec on ${s.title}` },
  { agent: 'voc', t: (s) => `Answered a templated Q&A on ${s.title}` },
  { agent: 'logistics', t: () => `Reattempted NDR with corrected address` },
  { agent: 'growth', t: () => `Paused a wasteful keyword` },
  { agent: 'inventory', t: (s) => `Restocked fast-mover ${s.title} (+12 units)` },
  { agent: 'finance', t: () => `Auto-matched a clean settlement line` },
];

function bulkToday(rng: () => number, sellerId: string, sellerSkus: Sku[], autoCount: number, oneTapCount: number): Decision[] {
  const out: Decision[] = [];
  const active = sellerSkus.filter((s) => s.status === 'active');
  const pool = active.length ? active : sellerSkus;
  for (let i = 0; i < autoCount; i++) {
    const tpl = pick(rng, AUTO_TEMPLATES); const sku = pick(rng, pool);
    out.push(mkDecision(rng, {
      sellerId, agentId: tpl.agent, sku, title: tpl.t(sku), rationale: 'Small, reversible, high-confidence - auto-executed.',
      confidence: 0.97 + rng() * 0.025, deltaPaise: randInt(rng, 50, 1500) * 100, reversible: true, lowValue: true,
      evidence: [ev('Action', 'auto-executed', 'measured')], guardrails: [], createdAt: minutesBefore(DEMO_NOW, randInt(rng, 30, 600)),
    }));
  }
  for (let i = 0; i < oneTapCount; i++) {
    const tpl = pick(rng, AUTO_TEMPLATES); const sku = pick(rng, pool);
    out.push(mkDecision(rng, {
      sellerId, agentId: tpl.agent, sku, title: tpl.t(sku), rationale: 'High confidence; grouped for a single tap.',
      confidence: 0.9 + rng() * 0.06, deltaPaise: randInt(rng, 200, 3000) * 100, reversible: true, lowValue: false,
      evidence: [ev('Action', 'ready for 1-tap', 'measured')], guardrails: [], clusterId: `CL-${(i % 4) + 1}`,
      createdAt: minutesBefore(DEMO_NOW, randInt(rng, 30, 600)),
    }));
  }
  return out;
}

function reviewExtras(sellerSkus: Sku[], n: number): Decision[] {
  const rng = mulberry32(sellerSkus.length + n);
  const out: Decision[] = [];
  const pool = sellerSkus.filter((s) => s.status === 'active');
  for (let i = 0; i < n; i++) {
    const sku = pool[i % pool.length]!;
    out.push(mkDecision(rng, {
      sellerId: sku.sellerId, agentId: pick(rng, ['pricing', 'returns', 'fulfilment', 'health'] as AgentId[]), sku,
      title: `Review needed on ${sku.title}`, rationale: 'Below auto threshold or above a cap; routed for review.',
      confidence: 0.78 + rng() * 0.08, deltaPaise: randInt(rng, 500, 4000) * 100, lowValue: false,
      evidence: [ev('Reason', 'routed to review', 'measured')], guardrails: i % 2 ? ['above_cap'] : [],
      createdAt: minutesBefore(DEMO_NOW, randInt(rng, 60, 540)),
    }));
  }
  return out;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
