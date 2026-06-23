import { Wallet } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { formatINR } from '../../lib/format';
import { PageHeader, Tag } from '../../components/primitives';

const CAMPAIGNS = [
  { name: 'Sponsored - Kurtas', type: 'Sponsored Products', impr: 42100, clicks: 1180, spendPaise: 1850000, salesPaise: 5735000, roas: '3.1x', acos: '32%', tone: 'pos' as const },
  { name: 'Display - Brand', type: 'Display', impr: 88300, clicks: 640, spendPaise: 2400000, salesPaise: 2160000, roas: '0.9x', acos: '111%', tone: 'neg' as const },
  { name: 'Sponsored - Home', type: 'Sponsored Products', impr: 19500, clicks: 520, spendPaise: 720000, salesPaise: 2520000, roas: '3.5x', acos: '29%', tone: 'pos' as const },
];

export function Ads() {
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const open = useStore((s) => s.openDecision);
  const budgetDec = world.decisions.find((d) => d.sellerId === sellerId && d.agentId === 'growth' && d.title.toLowerCase().includes('budget'));

  return (
    <div>
      <PageHeader title="M13 - Growth via Ads" sub="Campaigns, bids and budgets with attributed performance. The Growth agent flags wasteful spend and proposes budget shifts - small nudges auto-execute, budget moves route to review." right={<Tag tone="accent">Growth</Tag>} />

      <div className="mb-5 grid grid-cols-4 gap-3">
        <div className="rounded-[10px] border border-line bg-surface px-4 py-3">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-mute"><Wallet size={12} /> Ad wallet</div>
          <div className="mt-1 font-mono text-lg font-semibold text-text">{formatINR(1240000, { compact: true })}</div>
        </div>
        <div className="rounded-[10px] border border-line bg-surface px-4 py-3"><div className="text-[11px] uppercase tracking-wide text-mute">Spend (7d)</div><div className="mt-1 font-mono text-lg font-semibold text-text">{formatINR(4970000, { compact: true })}</div></div>
        <div className="rounded-[10px] border border-line bg-surface px-4 py-3"><div className="text-[11px] uppercase tracking-wide text-mute">Attributed sales</div><div className="mt-1 font-mono text-lg font-semibold text-pos">{formatINR(10415000, { compact: true })}</div></div>
        <div className="rounded-[10px] border border-line bg-surface px-4 py-3"><div className="text-[11px] uppercase tracking-wide text-mute">Blended ROAS</div><div className="mt-1 font-mono text-lg font-semibold text-auto">2.1x</div></div>
      </div>

      <div className="mb-3 overflow-hidden rounded-[10px] border border-line">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-2 text-[11px] uppercase tracking-wide text-mute">
            <tr><th className="px-3 py-2 font-medium">Campaign</th><th className="px-3 py-2 font-medium">Impr</th><th className="px-3 py-2 font-medium">Clicks</th><th className="px-3 py-2 font-medium">Spend</th><th className="px-3 py-2 font-medium">Sales</th><th className="px-3 py-2 font-medium">ROAS</th><th className="px-3 py-2 font-medium">ACoS</th></tr>
          </thead>
          <tbody className="bg-surface">
            {CAMPAIGNS.map((c) => (
              <tr key={c.name} className="border-t border-line">
                <td className="px-3 py-2 text-dim">{c.name}<div className="text-[11px] text-mute">{c.type}</div></td>
                <td className="px-3 py-2 font-mono text-xs text-mute">{c.impr.toLocaleString('en-IN')}</td>
                <td className="px-3 py-2 font-mono text-xs text-mute">{c.clicks.toLocaleString('en-IN')}</td>
                <td className="px-3 py-2 font-mono text-xs text-dim">{formatINR(c.spendPaise, { compact: true })}</td>
                <td className="px-3 py-2 font-mono text-xs text-dim">{formatINR(c.salesPaise, { compact: true })}</td>
                <td className="px-3 py-2 font-mono text-xs"><span className={c.tone === 'pos' ? 'text-auto' : 'text-escalate'}>{c.roas}</span></td>
                <td className="px-3 py-2 font-mono text-xs text-mute">{c.acos}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-[10px] border border-line bg-surface p-4">
        <div className="mb-3 text-sm font-medium text-text">Ads Optimization program</div>
        <div className="mb-3">
          <div className="mb-1 flex items-center justify-between text-xs"><span className="text-dim">Display - Brand: campaign health</span><span className="font-mono text-mute">you are here 40 -&gt; reach 75</span></div>
          <div className="relative h-2 w-full overflow-hidden rounded-full bg-surface-2">
            <div className="absolute left-0 top-0 h-full rounded-full bg-escalate" style={{ width: '40%' }} />
            <div className="absolute top-0 h-full w-0.5 bg-auto" style={{ left: '75%' }} />
          </div>
          <div className="mt-1 text-[11px] text-mute">Predictive: applying the fixes below moves health to ~75 (+18% attributed revenue).</div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-md border border-line bg-surface-2 px-3 py-2">
            <div className="mb-1 text-[10px] uppercase tracking-wide text-mute">Listing-level</div>
            <div className="flex flex-wrap gap-1.5"><Tag tone="review">low LQS</Tag><Tag tone="review">aggressive bid</Tag><Tag tone="mute">broad targeting</Tag></div>
          </div>
          <div className="rounded-md border border-line bg-surface-2 px-3 py-2">
            <div className="mb-1 text-[10px] uppercase tracking-wide text-mute">Campaign-level</div>
            <div className="flex flex-wrap gap-1.5"><Tag tone="neg">budget un-paced</Tag><Tag tone="review">short duration</Tag></div>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-[11px] text-mute">Social proof: 1,240 sellers applied this optimization - +18% revenue (median).</span>
          {budgetDec && <button onClick={() => open(budgetDec.decisionId)} className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90">Apply optimization -&gt; review</button>}
        </div>
      </div>
    </div>
  );
}
