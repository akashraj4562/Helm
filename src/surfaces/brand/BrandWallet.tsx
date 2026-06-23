import { CreditCard, Download } from 'lucide-react';
import { formatINR } from '../../lib/format';
import { PageHeader, Stat, Tag } from '../../components/primitives';

// Brand Wallet & Billing (PRODUCT-REVIEW P2) - the ad wallet (from M28) at brand scope; funds the
// campaigns launched from AdAnalytics / Campaign Manager.
const BALANCE = 60000000; // Rs 6L
const TXNS: [string, number, string][] = [
  ['Campaign spend - Consideration push', -18200000, '2d ago'],
  ['Campaign spend - Awareness South', -35600000, '4d ago'],
  ['Wallet recharge', 100000000, '8d ago'],
  ['Campaign spend - Sponsored', -9400000, '12d ago'],
];
const INVOICES: [string, string, number, string][] = [
  ['INV-BR-0042', 'Jun 2026', 63200000, 'paid'],
  ['INV-BR-0041', 'May 2026', 58900000, 'paid'],
  ['INV-BR-0040', 'Apr 2026', 47100000, 'paid'],
];

export function BrandWallet() {
  return (
    <div>
      <PageHeader title="Wallet & Billing" sub="The brand's ad wallet funds every campaign. Recharge, track spend, and download GST invoices - the same wallet the seller side uses (M28), at brand scope." right={<Tag tone="accent">Brand</Tag>} />

      <div className="mb-5 grid grid-cols-3 gap-3">
        <div className="rounded-[10px] border border-accent bg-surface p-4">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-wide text-mute"><CreditCard size={13} className="text-accent" /> Wallet balance</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-text">{formatINR(BALANCE, { compact: true })}</div>
          <button className="mt-2 rounded-md bg-accent px-3 py-1 text-xs font-medium text-white hover:opacity-90">Recharge</button>
        </div>
        <Stat label="Spend (30d)" value={formatINR(63200000, { compact: true })} sub="across 3 campaigns" />
        <Stat label="Runway" value="~28 days" sub="at current burn" accent="text-review" />
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div>
          <h3 className="mb-2 text-sm font-semibold text-text">Recent transactions</h3>
          <div className="overflow-hidden rounded-[10px] border border-line">
            {TXNS.map(([label, amt, when], i) => (
              <div key={i} className="flex items-center justify-between border-b border-line bg-surface px-4 py-2.5 text-sm last:border-0">
                <span className="text-dim">{label} <span className="ml-1 text-[11px] text-mute">{when}</span></span>
                <span className={`font-mono text-xs ${amt < 0 ? 'text-neg' : 'text-pos'}`}>{amt < 0 ? '-' : '+'}{formatINR(Math.abs(amt), { compact: true })}</span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-semibold text-text">Invoices (GST)</h3>
          <div className="overflow-hidden rounded-[10px] border border-line">
            {INVOICES.map(([id, period, amt, status]) => (
              <div key={id} className="flex items-center justify-between border-b border-line bg-surface px-4 py-2.5 text-sm last:border-0">
                <span className="text-dim"><span className="font-mono text-xs">{id}</span> <span className="ml-1 text-[11px] text-mute">{period}</span></span>
                <span className="flex items-center gap-3"><span className="font-mono text-xs text-dim">{formatINR(amt, { compact: true })}</span><Tag tone="pos">{status}</Tag><button className="text-mute hover:text-dim"><Download size={13} /></button></span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
