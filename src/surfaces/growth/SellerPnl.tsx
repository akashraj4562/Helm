import { useStore } from '../../store/useStore';
import { computeLandedMargin } from '../../lib/landedMargin';
import { formatINR } from '../../lib/format';
import { PageHeader, Stat, Tag } from '../../components/primitives';

// Seller P&L (BUILD-PLAN-V2 S11 F) - rolls up from the one landed-margin engine, so it reconciles
// to the same orders shown everywhere. Revenue -> variable cost -> contribution -> fixed -> EBIT -> PAT.
export function SellerPnl() {
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const delivered = world.orders.filter((o) => o.sellerId === sellerId && o.state === 'DELIVERED');

  let revenue = 0;
  let net = 0;
  delivered.forEach((o) => {
    const m = computeLandedMargin({ category: o.category, sellingPricePaise: o.sellingPricePaise, qty: o.qty, weightGrams: o.weightGrams, zone: o.zone, returnPropensity: 0.1 });
    revenue += m.revenuePaise;
    net += m.netPaise;
  });
  const marketplaceCost = revenue - net; // fees + shipping + GST + TCS/TDS + returns-risk + working-capital
  const cogs = Math.round(revenue * 0.55); // product cost (illustrative, not in the marketplace engine)
  const variableCost = marketplaceCost + cogs;
  const contribution = revenue - variableCost;
  const fixedCost = Math.round(revenue * 0.08); // warehouse, staff, software
  const ebit = contribution - fixedCost;
  const tax = Math.round(Math.max(0, ebit) * 0.25);
  const pat = ebit - tax;
  const n = Math.max(1, delivered.length);

  const rows: [string, number, boolean?][] = [
    ['Revenue (GMV delivered)', revenue],
    ['  Cost of goods sold', -cogs],
    ['  Marketplace cost (fees, shipping, GST, TCS/TDS, returns, WC)', -marketplaceCost],
    ['Contribution margin', contribution, true],
    ['  Fixed cost (warehouse, staff, software)', -fixedCost],
    ['EBIT', ebit, true],
    ['  Tax (25%)', -tax],
    ['Profit after tax (PAT)', pat, true],
  ];

  return (
    <div>
      <PageHeader title="Seller P&L" sub="A real monthly P&L, rolled up from the same landed-margin engine that prices every decision - so the number on this statement reconciles to your orders." right={<Tag tone="accent">Owner</Tag>} />

      <div className="mb-6 grid grid-cols-4 gap-3">
        <Stat label="Revenue" value={formatINR(revenue, { compact: true })} sub={`${delivered.length} delivered`} />
        <Stat label="Contribution margin" value={`${Math.round((contribution / Math.max(1, revenue)) * 100)}%`} sub={formatINR(contribution, { compact: true })} accent="text-auto" />
        <Stat label="PAT" value={formatINR(pat, { compact: true })} accent={pat >= 0 ? 'text-pos' : 'text-neg'} />
        <Stat label="Per-order contribution" value={formatINR(Math.round(contribution / n), { compact: true })} sub={`AOV ${formatINR(Math.round(revenue / n), { compact: true })}`} />
      </div>

      <h2 className="mb-2 text-sm font-semibold text-text">Profit & loss (this period)</h2>
      <div className="overflow-hidden rounded-[10px] border border-line">
        {rows.map(([label, value, bold], i) => (
          <div key={i} className={`flex items-center justify-between border-b border-line px-4 py-2.5 last:border-0 ${bold ? 'bg-surface-2' : 'bg-surface'}`}>
            <span className={`text-sm ${bold ? 'font-semibold text-text' : label.startsWith('  ') ? 'text-mute' : 'text-dim'}`}>{label.trim()}</span>
            <span className={`font-mono text-sm ${bold ? 'font-semibold text-text' : value < 0 ? 'text-neg' : 'text-dim'}`}>{formatINR(value)}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 text-[11px] text-mute">Marketplace cost and contribution come straight from `computeLandedMargin` - the same engine as the Decisions drawer, payouts and Growth & P&L. COGS and fixed cost are illustrative seller inputs.</div>
    </div>
  );
}
