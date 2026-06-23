import { useStore } from '../../store/useStore';
import { formatINR } from '../../lib/format';
import { PageHeader, Stat, Tag } from '../../components/primitives';

const HISTORY = [
  ['Ad wallet recharge', -150000], ['Settlement credit s1-C-JUN-1', 762900], ['Platform fee', -42000], ['Loan disbursal', 5000000],
] as const;

export function WalletFinancing() {
  const seller = useStore((s) => s.world.sellers.find((x) => x.sellerId === s.activeSellerId)!);

  return (
    <div>
      <PageHeader title="M28 - Seller Financing & Wallet" sub="Marketplace working-capital offers and a unified wallet for ad spend and platform fees. The Cash surface forecasts how a drawdown changes your position." right={<Tag tone="accent">Finance</Tag>} />

      <div className="mb-5 grid grid-cols-3 gap-3">
        <Stat label="Wallet balance" value={formatINR(1240000, { compact: true })} sub="ad spend + fees" />
        <Stat label="Security deposit" value={formatINR(2500000, { compact: true })} />
        <Stat label="Tier" value={seller.tier} accent="text-accent" />
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Working-capital offer</h2>
          <div className="rounded-[10px] border border-accent bg-surface p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-text">Pre-approved</span>
              <Tag tone="pos">eligible</Tag>
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold text-text">{formatINR(50000000, { compact: true })}</div>
            <div className="mt-1 text-xs text-mute">at 1.5% / month - repay from settlements over 6 months</div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-md border border-line bg-surface-2 px-3 py-2"><div className="text-mute">EMI</div><div className="font-mono text-dim">{formatINR(8750000 / 6, { compact: true })}/mo</div></div>
              <div className="rounded-md border border-line bg-surface-2 px-3 py-2"><div className="text-mute">Eligibility</div><div className="text-dim">GMV + health</div></div>
            </div>
            <button className="mt-3 w-full rounded-[10px] bg-accent py-2 text-sm font-medium text-white hover:opacity-90">Apply - simulate impact in Cash</button>
          </div>
        </div>

        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Wallet history</h2>
          <div className="overflow-hidden rounded-[10px] border border-line">
            {HISTORY.map(([label, amt], i) => (
              <div key={i} className="flex items-center justify-between border-b border-line bg-surface px-4 py-2.5 last:border-0">
                <span className="text-sm text-dim">{label}</span>
                <span className={`font-mono text-sm ${amt > 0 ? 'text-pos' : 'text-neg'}`}>{formatINR(amt, { signed: true })}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
